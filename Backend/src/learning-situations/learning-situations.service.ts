/// <reference types="multer" />
import { randomUUID } from 'node:crypto';
import { ExtractCoursePlanUnitDto } from './dto/course-plan-import.dto';
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Modality, Prisma, SaStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AiAgentsService } from '../ai-agents/ai-agents.service';
import { GenerateSaDto } from './dto/generate-sa.dto';
import { UpdateSaDto } from './dto/update-sa.dto';
import { ReviewSaDto } from './dto/review-sa.dto';
import pdfParse from 'pdf-parse';
import * as mammoth from 'mammoth';

@Injectable()
export class LearningSituationsService {
  constructor(
    private prisma: PrismaService,
    private aiAgents: AiAgentsService,
  ) {}

  private readonly coursePlanSessions = new Map<
    string,
    {
      fileName: string;
      cleanText: string;
      userId?: string;
      createdAt: number;
    }
  >();

  private cleanupExpiredPlanSessions() {
    const ttlMs = 30 * 60 * 1000; // 30 minutos
    const now = Date.now();
    for (const [id, session] of this.coursePlanSessions.entries()) {
      if (now - session.createdAt > ttlMs) {
        this.coursePlanSessions.delete(id);
      }
    }
  }

  private normalizeComparisonKey(text: string): string {
    return (text || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/\s+/g, ' ')
      .trim();
  }

  private async extractCleanTextFromFile(file: Express.Multer.File): Promise<{
    originalName: string;
    cleanText: string;
  }> {
    if (!file || !file.buffer) {
      throw new BadRequestException(
        'Nenhum arquivo enviado. Selecione um arquivo .pdf, .docx ou .txt.',
      );
    }

    const originalName = Buffer.from(file.originalname, 'latin1').toString(
      'utf8',
    );
    const lowerName = originalName.toLowerCase();
    let extractedText = '';

    try {
      if (lowerName.endsWith('.pdf')) {
        const parsePdf = (pdfParse as any).default ?? pdfParse;
        const pdfData = await parsePdf(file.buffer);
        extractedText = pdfData?.text || '';
      } else if (lowerName.endsWith('.docx')) {
        const docxData = await mammoth.extractRawText({
          buffer: file.buffer,
        });
        extractedText = docxData?.value || '';
      } else if (lowerName.endsWith('.txt')) {
        extractedText = file.buffer.toString('utf-8');
      } else {
        throw new BadRequestException(
          'Formato não suportado. Envie um arquivo .pdf, .docx ou .txt.',
        );
      }
    } catch (error: any) {
      if (error instanceof BadRequestException) throw error;
      throw new BadRequestException(
        `Falha ao ler o arquivo "${originalName}": ${error?.message || 'arquivo corrompido ou protegido.'}`,
      );
    }

    const cleanText = extractedText
      .replace(/\r\n/g, '\n')
      .replace(/[ \t]+/g, ' ')
      .replace(/\n{3,}/g, '\n\n')
      .trim();

    if (cleanText.length < 30) {
      throw new BadRequestException(
        'Não foi possível extrair texto legível deste arquivo. Se for um PDF escaneado (imagem), converta com OCR antes de importar.',
      );
    }

    return { originalName, cleanText };
  }

  /**
   * Recorta o documento apenas se ultrapassar 220.000 caracteres, preservando
   * o cabeçalho do curso e as regiões onde a UC aparece (ementa/conteúdo formativo).
   */
  private buildFocusedTextForUnit(fullText: string, unitName: string): string {
    if (fullText.length <= 220000) {
      return fullText;
    }

    const normalizedFull = this.normalizeComparisonKey(fullText);
    const normalizedTarget = this.normalizeComparisonKey(unitName);
    const matches: number[] = [];

    if (normalizedTarget.length >= 4) {
      let idx = normalizedFull.indexOf(normalizedTarget);
      while (idx !== -1 && matches.length < 8) {
        matches.push(idx);
        idx = normalizedFull.indexOf(normalizedTarget, idx + normalizedTarget.length);
      }
    }

    const headerChunk = fullText.slice(0, 15000);
    if (matches.length === 0) {
      return fullText.slice(0, 220000);
    }

    // Prioriza ocorrências mais adiante no documento (onde ficam as ementas detalhadas)
    const relevantPositions = matches.slice(-3);
    const chunks = relevantPositions.map((pos) => {
      const start = Math.max(15000, pos - 4000);
      const end = Math.min(fullText.length, pos + 45000);
      return fullText.slice(start, end);
    });

    return `${headerChunk}\n\n[...TRECHOS DA UNIDADE CURRICULAR...]\n\n${chunks.join('\n\n[...]\n\n')}`.slice(
      0,
      220000,
    );
  }

  // =========================================================
  // IMPORTADOR DE PLANO DE CURSO COMPLETO — ETAPA 1 (MAPEAR)
  // =========================================================
  async analyzeCoursePlanFile(
    file: Express.Multer.File,
    userId?: string,
  ) {
    this.cleanupExpiredPlanSessions();

    const { originalName, cleanText } = await this.extractCleanTextFromFile(file);

    const textForIndex = cleanText.slice(0, 250000);
    const index = await this.aiAgents.extractCoursePlanIndex(
      `ARQUIVO: ${originalName}\n\n${textForIndex}`,
      userId,
    );

    if (!index.units || index.units.length === 0) {
      throw new BadRequestException(
        'Nenhuma Unidade Curricular foi identificada neste documento. Verifique se o arquivo contém a matriz curricular do Plano de Curso.',
      );
    }

    // Verifica quais UCs já existem no banco para evitar duplicidade
    const existingUnits = await this.prisma.curricularUnit.findMany({
      select: { courseName: true, unitName: true },
    });

    const existingSet = new Set(
      existingUnits.map(
        (u) =>
          `${this.normalizeComparisonKey(u.courseName)}::${this.normalizeComparisonKey(u.unitName)}`,
      ),
    );

    const courseKey = this.normalizeComparisonKey(index.courseName);
    const sessionId = randomUUID();

    this.coursePlanSessions.set(sessionId, {
      fileName: originalName,
      cleanText,
      userId,
      createdAt: Date.now(),
    });

    return {
      sessionId,
      sourceFileName: originalName,
      extractedChars: cleanText.length,
      courseName: index.courseName,
      totalCourseWorkloadHours: index.totalCourseWorkloadHours,
      units: index.units.map((u, idx) => ({
        order: u.order ?? idx + 1,
        moduleName: u.moduleName,
        unitName: u.unitName,
        totalWorkloadHours: Number(u.totalWorkloadHours) || 20,
        alreadyExists: existingSet.has(
          `${courseKey}::${this.normalizeComparisonKey(u.unitName)}`,
        ),
      })),
    };
  }

  // =========================================================
  // IMPORTADOR DE PLANO DE CURSO COMPLETO — ETAPA 2 (EXTRAIR UC)
  // =========================================================
  async extractUnitFromCoursePlanSession(
    dto: ExtractCoursePlanUnitDto,
    userId?: string,
  ) {
    this.cleanupExpiredPlanSessions();

    const session = this.coursePlanSessions.get(dto.sessionId);
    if (!session) {
      throw new BadRequestException(
        'Sessão do Plano de Curso expirada ou não encontrada. Envie o arquivo novamente.',
      );
    }

    if (session.userId && userId && session.userId !== userId) {
      throw new BadRequestException(
        'Esta sessão de importação pertence a outro usuário.',
      );
    }

    const focusedText = this.buildFocusedTextForUnit(
      session.cleanText,
      dto.unitName,
    );

    const payloadText = `FOCO OBRIGATÓRIO DE EXTRAÇÃO DE PLANO DE CURSO COMPLETO:
Localize a seção/ementa da Unidade Curricular abaixo no Plano de Curso e extraia INTEGRALMENTE os seus dados:
- Curso: ${dto.courseName}
- Módulo: ${dto.moduleName}
- Unidade Curricular alvo: ${dto.unitName}
- Carga Horária esperada: ${dto.totalWorkloadHours}h

INSTRUÇÕES CRÍTICAS:
1. Extraia EXCLUSIVAMENTE os dados da UC "${dto.unitName}". Não misture capacidades ou conhecimentos de outras UCs.
2. NÃO resuma o Conteúdo Formativo: liste todos os tópicos e subtópicos de "Conhecimentos" (knowledgeItems) presentes na ementa desta UC.
3. Preserve todas as Capacidades Básicas, Capacidades Técnicas e Capacidades Socioemocionais descritas para esta UC.

ARQUIVO: ${session.fileName}

${focusedText}`;

    const extracted = await this.aiAgents.extractCurricularUnit(
      payloadText,
      userId,
    );

    return {
      ...extracted,
      courseName: extracted.courseName?.trim() || dto.courseName,
      moduleName: extracted.moduleName?.trim() || dto.moduleName,
      unitName: dto.unitName,
      totalWorkloadHours:
        Number(extracted.totalWorkloadHours) > 0
          ? Number(extracted.totalWorkloadHours)
          : dto.totalWorkloadHours,
    };
  }

  async extractUnitFromText(rawPlanText: string) {
    return this.aiAgents.extractCurricularUnit(rawPlanText);
  }

  async extractUnitFromFile(
    file: Express.Multer.File,
    unitHint?: string,
  ) {
    if (!file || !file.buffer) {
      throw new BadRequestException(
        'Nenhum arquivo enviado. Selecione um arquivo .pdf, .docx ou .txt.',
      );
    }

    const originalName = Buffer.from(file.originalname, 'latin1').toString(
      'utf8',
    );
    const lowerName = originalName.toLowerCase();
    let extractedText = '';

    try {
      if (lowerName.endsWith('.pdf')) {
        const parsePdf = (pdfParse as any).default ?? pdfParse;
        const pdfData = await parsePdf(file.buffer);
        extractedText = pdfData?.text || '';
      } else if (lowerName.endsWith('.docx')) {
        const docxData = await mammoth.extractRawText({
          buffer: file.buffer,
        });
        extractedText = docxData?.value || '';
      } else if (lowerName.endsWith('.txt')) {
        extractedText = file.buffer.toString('utf-8');
      } else {
        throw new BadRequestException(
          'Formato não suportado. Envie um arquivo .pdf, .docx ou .txt.',
        );
      }
    } catch (error: any) {
      if (error instanceof BadRequestException) throw error;
      throw new BadRequestException(
        `Falha ao ler o arquivo "${originalName}": ${error?.message || 'arquivo corrompido ou protegido.'}`,
      );
    }

    // Normaliza quebras excessivas e espaços repetidos
    const cleanText = extractedText
      .replace(/\r\n/g, '\n')
      .replace(/[ \t]+/g, ' ')
      .replace(/\n{3,}/g, '\n\n')
      .trim();

    if (cleanText.length < 30) {
      throw new BadRequestException(
        'Não foi possível extrair texto legível deste arquivo. Se for um PDF escaneado (imagem), converta com OCR ou cole o texto manualmente.',
      );
    }

    // Limite de segurança para Planos de Curso muito extensos
    const truncatedText = cleanText.slice(0, 80000);

    const payloadText = unitHint?.trim()
      ? `FOCO OBRIGATÓRIO DE EXTRAÇÃO: O documento abaixo pode ser um Plano de Curso completo com várias Unidades Curriculares. Localize e extraia EXCLUSIVAMENTE os dados da Unidade Curricular "${unitHint.trim()}".\n\nARQUIVO: ${originalName}\n\n${truncatedText}`
      : `ARQUIVO: ${originalName}\n\n${truncatedText}`;

    const extracted = await this.aiAgents.extractCurricularUnit(payloadText);

    return {
      ...extracted,
      sourceFileName: originalName,
      extractedChars: cleanText.length,
    };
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
      userId: docenteId,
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