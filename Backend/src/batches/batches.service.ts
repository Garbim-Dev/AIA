import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { BatchStatus, LearningStrategy, Modality } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { LearningSituationsService } from '../learning-situations/learning-situations.service';
import { CreateBatchDto } from './dto/create-batch.dto';
import { AutoBatchUnitDto } from './dto/auto-batch-unit.dto';

@Injectable()
export class BatchesService {
  private readonly logger = new Logger(BatchesService.name);
  private readonly activeWorkers = new Set<string>();

  constructor(
    private prisma: PrismaService,
    private learningSituationsService: LearningSituationsService,
  ) {}

  async createBatch(dto: CreateBatchDto, userId: string) {
    const batch = await this.prisma.generationBatch.create({
      data: {
        title: dto.title,
        status: BatchStatus.PENDENTE,
        totalItems: dto.items.length,
        completedItems: 0,
        failedItems: 0,
        createdById: userId,
        items: {
          create: dto.items.map((item) => ({
            unitId: item.unitId,
            requestedStrategy: item.requestedStrategy,
            requestedWorkload: item.requestedWorkload,
            modality: item.modality ?? Modality.PRESENCIAL,
            classProfile: item.classProfile,
            executionPeriod: item.executionPeriod,
            status: BatchStatus.PENDENTE,
          })),
        },
      },
      include: { items: true },
    });

    this.triggerWorker(batch.id, userId);
    return batch;
  }

  /**
   * Aciona o Agente 2 (Roteador) para fatiar a UC inteira em SAs coerentes com a CH
   * e já cria + dispara o lote automaticamente.
   */
  async createAutoBatchFromUnit(
    unitId: string,
    dto: AutoBatchUnitDto,
    userId: string,
  ) {
    const unit = await this.prisma.curricularUnit.findUnique({
      where: { id: unitId },
    });
    if (!unit) {
      throw new NotFoundException('Unidade Curricular não encontrada.');
    }

    const plan =
      await this.learningSituationsService.recommendPlanForUnit(unitId);

    const batchDto: CreateBatchDto = {
      title:
        dto.title ||
        `Plano Completo - ${unit.unitName} (${unit.totalWorkloadHours}h)`,
      items: plan.recommendations.map((rec) => ({
        unitId: unit.id,
        requestedStrategy: rec.strategy as LearningStrategy,
        requestedWorkload: rec.recommendedWorkloadHours,
        modality: dto.modality ?? Modality.PRESENCIAL,
        classProfile: dto.classProfile,
        executionPeriod:
          dto.executionPeriod ||
          `Etapa ${rec.order} (${rec.horizon === 'CURTO_PRAZO_AULAS' ? 'Aulas Diárias' : 'Desenvolvimento Estendido'})`,
      })),
    };

    const batch = await this.createBatch(batchDto, userId);
    return {
      routingPlan: plan,
      batch,
    };
  }

  findAll() {
    return this.prisma.generationBatch.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        createdBy: { select: { id: true, name: true, role: true } },
        _count: { select: { items: true } },
      },
    });
  }

  async findOne(id: string) {
    const batch = await this.prisma.generationBatch.findUnique({
      where: { id },
      include: {
        createdBy: { select: { id: true, name: true, email: true } },
        items: {
          orderBy: { createdAt: 'asc' },
          include: {
            unit: {
              select: { id: true, courseName: true, unitName: true },
            },
            learningSituation: {
              select: {
                id: true,
                title: true,
                strategy: true,
                workloadHours: true,
                status: true,
                msepAuditReport: true,
              },
            },
          },
        },
      },
    });

    if (!batch) {
      throw new NotFoundException('Lote de geração não encontrado.');
    }
    return batch;
  }

  async retryFailedItems(batchId: string, userId: string) {
    await this.findOne(batchId);

    await this.prisma.batchItem.updateMany({
      where: { batchId, status: BatchStatus.ERRO },
      data: { status: BatchStatus.PENDENTE, errorMessage: null },
    });

    this.triggerWorker(batchId, userId);
    return this.findOne(batchId);
  }

  private triggerWorker(batchId: string, userId: string) {
    if (this.activeWorkers.has(batchId)) return;

    this.activeWorkers.add(batchId);
    void this.processBatchQueue(batchId, userId).finally(() => {
      this.activeWorkers.delete(batchId);
    });
  }

  private async processBatchQueue(batchId: string, userId: string) {
    this.logger.log(`🚀 Iniciando worker do lote ${batchId}`);

    await this.prisma.generationBatch.update({
      where: { id: batchId },
      data: { status: BatchStatus.PROCESSANDO },
    });

    const pendingItems = await this.prisma.batchItem.findMany({
      where: { batchId, status: BatchStatus.PENDENTE },
      orderBy: { createdAt: 'asc' },
    });

    for (const item of pendingItems) {
      try {
        await this.prisma.batchItem.update({
          where: { id: item.id },
          data: { status: BatchStatus.PROCESSANDO, errorMessage: null },
        });

        const sa = await this.learningSituationsService.generateAndSave(
          {
            unitId: item.unitId,
            strategy: item.requestedStrategy,
            workloadHours: item.requestedWorkload,
            modality: item.modality,
            executionPeriod: item.executionPeriod ?? undefined,
            classProfile: item.classProfile ?? undefined,
          },
          userId,
        );

        await this.prisma.batchItem.update({
          where: { id: item.id },
          data: {
            status: BatchStatus.CONCLUIDO,
            learningSituationId: sa.id,
          },
        });
      } catch (error: any) {
        this.logger.error(
          `❌ Item ${item.id} falhou no lote ${batchId}: ${error?.message || error}`,
        );
        await this.prisma.batchItem.update({
          where: { id: item.id },
          data: {
            status: BatchStatus.ERRO,
            errorMessage: String(error?.message || error).slice(0, 1000),
          },
        });
      }

      // Recalcula contadores reais no banco após cada item
      await this.refreshBatchCounters(batchId);

      // Pausa breve para suavizar taxa de chamadas na API do Gemini
      await new Promise((resolve) => setTimeout(resolve, 1500));
    }

    const finalCounts = await this.refreshBatchCounters(batchId);
    let finalStatus: BatchStatus = BatchStatus.CONCLUIDO;

    if (finalCounts.failed > 0 && finalCounts.completed > 0) {
      finalStatus = BatchStatus.CONCLUIDO_COM_ERROS;
    } else if (finalCounts.failed > 0 && finalCounts.completed === 0) {
      finalStatus = BatchStatus.ERRO;
    }

    await this.prisma.generationBatch.update({
      where: { id: batchId },
      data: { status: finalStatus },
    });

    this.logger.log(
      `✅ Lote ${batchId} finalizado -> Status: ${finalStatus} (${finalCounts.completed}/${finalCounts.total} concluídos, ${finalCounts.failed} falhas)`,
    );
  }

  private async refreshBatchCounters(batchId: string) {
    const items = await this.prisma.batchItem.findMany({
      where: { batchId },
      select: { status: true },
    });

    const total = items.length;
    const completed = items.filter(
      (i) => i.status === BatchStatus.CONCLUIDO,
    ).length;
    const failed = items.filter((i) => i.status === BatchStatus.ERRO).length;

    await this.prisma.generationBatch.update({
      where: { id: batchId },
      data: {
        totalItems: total,
        completedItems: completed,
        failedItems: failed,
      },
    });

    return { total, completed, failed };
  }
}