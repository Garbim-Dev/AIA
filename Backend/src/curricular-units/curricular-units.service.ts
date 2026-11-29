import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateCurricularUnitDto } from './dto/create-curricular-unit.dto';
import { UpdateCurricularUnitDto } from './dto/update-curricular-unit.dto';

@Injectable()
export class CurricularUnitsService {
  constructor(private prisma: PrismaService) {}

  create(dto: CreateCurricularUnitDto, userId: string) {
    return this.prisma.curricularUnit.create({
      data: {
        courseName: dto.courseName,
        moduleName: dto.moduleName,
        unitName: dto.unitName,
        totalWorkloadHours: dto.totalWorkloadHours,
        generalObjective: dto.generalObjective,
        basicCapabilities: dto.basicCapabilities ?? [],
        technicalCapabilities: dto.technicalCapabilities ?? [],
        socioemotionalCapabilities: dto.socioemotionalCapabilities ?? [],
        knowledgeItems: dto.knowledgeItems ?? [],
        rawPlanText: dto.rawPlanText,
        createdById: userId,
      },
    });
  }

  findAll(search?: string) {
    return this.prisma.curricularUnit.findMany({
      where: search
        ? {
            OR: [
              { courseName: { contains: search, mode: 'insensitive' } },
              { unitName: { contains: search, mode: 'insensitive' } },
              { moduleName: { contains: search, mode: 'insensitive' } },
            ],
          }
        : undefined,
      orderBy: { createdAt: 'desc' },
      include: {
        createdBy: {
          select: { id: true, name: true, role: true },
        },
        _count: {
          select: { learningSituations: true },
        },
      },
    });
  }

  async findOne(id: string) {
    const unit = await this.prisma.curricularUnit.findUnique({
      where: { id },
      include: {
        createdBy: { select: { id: true, name: true, role: true } },
        learningSituations: {
          select: {
            id: true,
            title: true,
            strategy: true,
            workloadHours: true,
            status: true,
            createdAt: true,
          },
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    if (!unit) {
      throw new NotFoundException('Unidade Curricular não encontrada.');
    }
    return unit;
  }

  async update(id: string, dto: UpdateCurricularUnitDto) {
    await this.findOne(id);
    return this.prisma.curricularUnit.update({
      where: { id },
      data: dto,
    });
  }

  async remove(id: string, force = false) {
    const unit = await this.prisma.curricularUnit.findUnique({
      where: { id },
    });

    if (!unit) {
      throw new NotFoundException('Unidade Curricular não encontrada.');
    }

    const [saCount, batchItemCount] = await Promise.all([
      this.prisma.learningSituation.count({ where: { unitId: id } }),
      this.prisma.batchItem.count({ where: { unitId: id } }),
    ]);

    if ((saCount > 0 || batchItemCount > 0) && !force) {
      throw new ConflictException(
        `Esta Unidade Curricular possui ${saCount} Situação(ões) de Aprendizagem e ${batchItemCount} item(ns) de lote vinculados.`,
      );
    }

    if (force) {
      await this.prisma.$transaction([
        this.prisma.batchItem.deleteMany({ where: { unitId: id } }),
        this.prisma.learningSituation.deleteMany({ where: { unitId: id } }),
        this.prisma.curricularUnit.delete({ where: { id } }),
      ]);
      return { deleted: true, forced: true };
    }

    await this.prisma.curricularUnit.delete({ where: { id } });
    return { deleted: true, forced: false };
  }
}