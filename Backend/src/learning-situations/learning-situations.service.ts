import { Injectable, NotFoundException } from '@nestjs/common';
import { Modality, Prisma, SaStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AiAgentsService } from '../ai-agents/ai-agents.service';
import { GenerateSaDto } from './dto/generate-sa.dto';
import { UpdateSaDto } from './dto/update-sa.dto';
import { ReviewSaDto } from './dto/review-sa.dto';

@Injectable()
export class LearningSituationsService {
  constructor(
    private prisma: PrismaService,
    private aiAgents: AiAgentsService,
  ) {}

  async extractUnitFromText(rawPlanText: string) {
    return this.aiAgents.extractCurricularUnit(rawPlanText);
  }

  async recommendPlanForUnit(unitId: string) {
    const unit = await this.prisma.curricularUnit.findUnique({
      where: { id: unitId },
    });
    if (!unit) {
      throw new NotFoundException('Unidade Curricular não encontrada.');
    }

    return this.aiAgents.recommendStrategyPlan({
      courseName: unit.courseName,
      moduleName: unit.moduleName,
      unitName: unit.unitName,
      unitTotalWorkloadHours: unit.totalWorkloadHours,
      generalObjective: unit.generalObjective,
      basicCapabilities: (unit.basicCapabilities as string[]) ?? [],
      technicalCapabilities: (unit.technicalCapabilities as string[]) ?? [],
      socioemotionalCapabilities:
        (unit.socioemotionalCapabilities as string[]) ?? [],
      knowledgeItems: (unit.knowledgeItems as string[]) ?? [],
    });
  }

  async generateAndSave(dto: GenerateSaDto, docenteId: string) {
    const unit = await this.prisma.curricularUnit.findUnique({
      where: { id: dto.unitId },
    });
    if (!unit) {
      throw new NotFoundException('Unidade Curricular não encontrada.');
    }

    const modality = dto.modality ?? Modality.PRESENCIAL;

    const { generated, audit } = await this.aiAgents.runFullGenerationPipeline({
      courseName: unit.courseName,
      moduleName: unit.moduleName,
      unitName: unit.unitName,
      unitTotalWorkloadHours: unit.totalWorkloadHours,
      generalObjective: unit.generalObjective,
      basicCapabilities: (unit.basicCapabilities as string[]) ?? [],
      technicalCapabilities: (unit.technicalCapabilities as string[]) ?? [],
      socioemotionalCapabilities:
        (unit.socioemotionalCapabilities as string[]) ?? [],
      knowledgeItems: (unit.knowledgeItems as string[]) ?? [],
      strategy: dto.strategy,
      workloadHours: dto.workloadHours,
      modality,
      executionPeriod: dto.executionPeriod,
      classProfile: dto.classProfile,
      customInstructions: dto.customInstructions,
      caseScenarioContext: dto.caseScenarioContext,
      evidenceType: dto.evidenceType,
      dilemmaComplexity: dto.dilemmaComplexity,
    });

    return this.prisma.learningSituation.create({
      data: {
        unitId: unit.id,
        docenteId,
        title: generated.title,
        strategy: dto.strategy,
        workloadHours: dto.workloadHours,
        executionPeriod: dto.executionPeriod,
        modality,
        contextualization: generated.contextualization,
        challenge: generated.challenge,
        expectedResults: generated.expectedResults,
        basicCapabilities: generated.basicCapabilities as Prisma.InputJsonValue,
        technicalCapabilities:
          generated.technicalCapabilities as Prisma.InputJsonValue,
        socioemotionalCapabilities:
          generated.socioemotionalCapabilities as Prisma.InputJsonValue,
        knowledgeItems: generated.knowledgeItems as Prisma.InputJsonValue,
        teachingStrategies: generated.teachingStrategies,
        eadStrategies: generated.eadStrategies,
        didacticResources: generated.didacticResources,
        pedagogicalEnvironments: generated.pedagogicalEnvironments,
        evaluationInstruments: generated.evaluationInstruments,
        bibliographicReferences: generated.bibliographicReferences,
        evaluationCriteriaMatrix:
          generated.evaluationCriteriaMatrix as unknown as Prisma.InputJsonValue,
        lessonPlanConsolidation:
          generated.lessonPlanConsolidation as unknown as Prisma.InputJsonValue,
        caseStudyDossier: generated.caseStudyDossier
          ? (generated.caseStudyDossier as unknown as Prisma.InputJsonValue)
          : undefined,
        msepAuditReport: audit as unknown as Prisma.InputJsonValue,
        status: SaStatus.RASCUNHO,
      },
      include: {
        unit: {
          select: { courseName: true, moduleName: true, unitName: true },
        },
        docente: { select: { id: true, name: true, email: true } },
      },
    });
  }

  async generateCaseStudyDossierForExisting(id: string) {
    const sa = await this.prisma.learningSituation.findUnique({
      where: { id },
      include: { unit: true },
    });

    if (!sa) {
      throw new NotFoundException('Situação de Aprendizagem não encontrada.');
    }

    const dossier = await this.aiAgents.generateCaseStudyDossier({
      unit: {
        courseName: sa.unit.courseName,
        moduleName: sa.unit.moduleName,
        unitName: sa.unit.unitName,
        technicalCapabilities: sa.unit.technicalCapabilities,
        basicCapabilities: sa.unit.basicCapabilities,
        socioemotionalCapabilities: sa.unit.socioemotionalCapabilities,
        knowledgeItems: sa.unit.knowledgeItems,
      },
      sa: {
        title: sa.title,
        workloadHours: sa.workloadHours,
        contextualization: sa.contextualization,
        challenge: sa.challenge,
        expectedResults: sa.expectedResults,
      },
    });

    return this.prisma.learningSituation.update({
      where: { id },
      data: {
        caseStudyDossier: dossier as unknown as Prisma.InputJsonValue,
      },
      include: {
        unit: true,
        docente: { select: { id: true, name: true, email: true } },
        validatedBy: { select: { id: true, name: true, email: true } },
      },
    });
  }

  findAll(filters?: { unitId?: string; status?: SaStatus; docenteId?: string }) {
    return this.prisma.learningSituation.findMany({
      where: {
        unitId: filters?.unitId || undefined,
        status: filters?.status || undefined,
        docenteId: filters?.docenteId || undefined,
      },
      orderBy: { createdAt: 'desc' },
      include: {
        unit: {
          select: {
            id: true,
            courseName: true,
            moduleName: true,
            unitName: true,
            totalWorkloadHours: true,
          },
        },
        docente: { select: { id: true, name: true } },
        validatedBy: { select: { id: true, name: true } },
      },
    });
  }

  async findOne(id: string) {
    const sa = await this.prisma.learningSituation.findUnique({
      where: { id },
      include: {
        unit: true,
        docente: { select: { id: true, name: true, email: true } },
        validatedBy: { select: { id: true, name: true, email: true } },
      },
    });
    if (!sa) {
      throw new NotFoundException('Situação de Aprendizagem não encontrada.');
    }
    return sa;
  }

  async update(id: string, dto: UpdateSaDto) {
    await this.findOne(id);
    return this.prisma.learningSituation.update({
      where: { id },
      data: {
        ...dto,
        basicCapabilities: dto.basicCapabilities as
          | Prisma.InputJsonValue
          | undefined,
        technicalCapabilities: dto.technicalCapabilities as
          | Prisma.InputJsonValue
          | undefined,
        socioemotionalCapabilities: dto.socioemotionalCapabilities as
          | Prisma.InputJsonValue
          | undefined,
        knowledgeItems: dto.knowledgeItems as Prisma.InputJsonValue | undefined,
        evaluationCriteriaMatrix: dto.evaluationCriteriaMatrix as
          | Prisma.InputJsonValue
          | undefined,
        lessonPlanConsolidation: dto.lessonPlanConsolidation as
          | Prisma.InputJsonValue
          | undefined,
        caseStudyDossier: dto.caseStudyDossier as
          | Prisma.InputJsonValue
          | undefined,
      },
    });
  }

  async submitForValidation(id: string) {
    await this.findOne(id);
    return this.prisma.learningSituation.update({
      where: { id },
      data: { status: SaStatus.EM_VALIDACAO },
    });
  }

  async reviewByCoordinator(
    id: string,
    dto: ReviewSaDto,
    coordinatorId: string,
  ) {
    await this.findOne(id);
    return this.prisma.learningSituation.update({
      where: { id },
      data: {
        status: dto.decision,
        coordinatorNotes: dto.coordinatorNotes,
        validatedById: coordinatorId,
      },
    });
  }

  async remove(id: string) {
    await this.findOne(id);
    return this.prisma.learningSituation.delete({ where: { id } });
  }
}