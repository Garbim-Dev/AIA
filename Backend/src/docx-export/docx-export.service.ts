import { Injectable, NotFoundException } from '@nestjs/common';
import {
  AlignmentType,
  BorderStyle,
  Document,
  Packer,
  PageBreak,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  VerticalAlign,
  WidthType,
} from 'docx';
import JSZip from 'jszip';
import { LearningStrategy } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class DocxExportService {
  constructor(private prisma: PrismaService) {}

  private sanitizeFilename(text: string): string {
    return (
      text
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-zA-Z0-9_-]+/g, '_')
        .replace(/^_+|_+$/g, '')
        .slice(0, 60) || 'Situacao_Aprendizagem'
    );
  }

  private getTableBorders() {
    const border = {
      style: BorderStyle.SINGLE,
      size: 6,
      color: '8A99AD',
    };
    return {
      top: border,
      bottom: border,
      left: border,
      right: border,
      insideHorizontal: border,
      insideVertical: border,
    };
  }

  private createTextParagraphs(
    text: string,
    options?: { bold?: boolean; color?: string; size?: number; align?: any },
  ): Paragraph[] {
    const lines = (text || '-').split('\n');
    return lines.map(
      (line) =>
        new Paragraph({
          alignment: options?.align ?? AlignmentType.LEFT,
          spacing: { before: 40, after: 40 },
          children: [
            new TextRun({
              text: line,
              bold: options?.bold ?? false,
              color: options?.color ?? '1E293B',
              size: options?.size ?? 20, // 10pt
              font: 'Calibri',
            }),
          ],
        }),
    );
  }

  private createBulletParagraphs(items: unknown): Paragraph[] {
    const list = Array.isArray(items)
      ? items.map((i) => String(i).trim()).filter(Boolean)
      : [];

    if (list.length === 0) {
      return this.createTextParagraphs('Não se aplica.');
    }

    return list.map(
      (item) =>
        new Paragraph({
          spacing: { before: 30, after: 30 },
          children: [
            new TextRun({
              text: `• ${item}`,
              size: 20,
              color: '1E293B',
              font: 'Calibri',
            }),
          ],
        }),
    );
  }

  private createSectionBanner(title: string, colSpan = 5): TableRow {
    return new TableRow({
      children: [
        new TableCell({
          columnSpan: colSpan,
          shading: { type: ShadingType.CLEAR, fill: '004B87' },
          margins: { top: 90, bottom: 90, left: 120, right: 120 },
          children: this.createTextParagraphs(title, {
            bold: true,
            color: 'FFFFFF',
            size: 22,
            align: AlignmentType.CENTER,
          }),
        }),
      ],
    });
  }

  private createLabelValueRow(
    label: string,
    contentParagraphs: Paragraph[],
  ): TableRow {
    return new TableRow({
      children: [
        new TableCell({
          columnSpan: 2,
          width: { size: 30, type: WidthType.PERCENTAGE },
          shading: { type: ShadingType.CLEAR, fill: 'E8F0F8' },
          verticalAlign: VerticalAlign.CENTER,
          margins: { top: 80, bottom: 80, left: 110, right: 110 },
          children: this.createTextParagraphs(label, {
            bold: true,
            color: '003366',
          }),
        }),
        new TableCell({
          columnSpan: 3,
          width: { size: 70, type: WidthType.PERCENTAGE },
          margins: { top: 80, bottom: 80, left: 110, right: 110 },
          children: contentParagraphs,
        }),
      ],
    });
  }

  private formatStrategyCheckboxes(strategy: LearningStrategy): string {
    const mark = (target: LearningStrategy) =>
      strategy === target ? '( X )' : '(   )';
    const projectSuffix =
      strategy === LearningStrategy.PROJETO_INTEGRADOR
        ? ' [Projeto Integrador]'
        : '';

    return [
      `${mark(LearningStrategy.SITUACAO_PROBLEMA)} Situação-problema`,
      `${mark(LearningStrategy.ESTUDO_DE_CASO)} Estudo de Caso`,
      `${mark(LearningStrategy.PROJETO_INTEGRADOR)} Projeto${projectSuffix}`,
      `${mark(LearningStrategy.PESQUISA_APLICADA)} Pesquisa aplicada`,
    ].join('\n');
  }

  async generateSaDocxBuffer(
    saId: string,
  ): Promise<{ buffer: Buffer; filename: string }> {
    const sa = await this.prisma.learningSituation.findUnique({
      where: { id: saId },
      include: {
        unit: true,
        docente: { select: { name: true, email: true } },
        validatedBy: { select: { name: true } },
      },
    });

    if (!sa) {
      throw new NotFoundException('Situação de Aprendizagem não encontrada.');
    }

    // -------------------------------------------------------------
    // TABELA 1: PLANO DA SITUAÇÃO DE APRENDIZAGEM (MODELO OFICIAL)
    // -------------------------------------------------------------
    const mainFormTable = new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      borders: this.getTableBorders(),
      rows: [
        this.createSectionBanner('PLANO DA SITUAÇÃO DE APRENDIZAGEM', 5),

        // Curso
        new TableRow({
          children: [
            new TableCell({
              shading: { type: ShadingType.CLEAR, fill: 'E8F0F8' },
              margins: { top: 70, bottom: 70, left: 100, right: 100 },
              children: this.createTextParagraphs('Curso', {
                bold: true,
                color: '003366',
              }),
            }),
            new TableCell({
              columnSpan: 4,
              margins: { top: 70, bottom: 70, left: 100, right: 100 },
              children: this.createTextParagraphs(sa.unit.courseName),
            }),
          ],
        }),

        // Unidade Curricular + Carga Horária
        new TableRow({
          children: [
            new TableCell({
              rowSpan: 2,
              shading: { type: ShadingType.CLEAR, fill: 'E8F0F8' },
              verticalAlign: VerticalAlign.CENTER,
              margins: { top: 70, bottom: 70, left: 100, right: 100 },
              children: this.createTextParagraphs('Unidade Curricular', {
                bold: true,
                color: '003366',
              }),
            }),
            new TableCell({
              rowSpan: 2,
              columnSpan: 2,
              verticalAlign: VerticalAlign.CENTER,
              margins: { top: 70, bottom: 70, left: 100, right: 100 },
              children: this.createTextParagraphs(sa.unit.unitName),
            }),
            new TableCell({
              shading: { type: ShadingType.CLEAR, fill: 'E8F0F8' },
              margins: { top: 70, bottom: 70, left: 100, right: 100 },
              children: this.createTextParagraphs('Carga Horária:', {
                bold: true,
                color: '003366',
              }),
            }),
            new TableCell({
              margins: { top: 70, bottom: 70, left: 100, right: 100 },
              children: this.createTextParagraphs(
                `${sa.unit.totalWorkloadHours}h`,
              ),
            }),
          ],
        }),

        // Módulo (linha 2 do rowSpan da UC)
        new TableRow({
          children: [
            new TableCell({
              shading: { type: ShadingType.CLEAR, fill: 'E8F0F8' },
              margins: { top: 70, bottom: 70, left: 100, right: 100 },
              children: this.createTextParagraphs('Módulo:', {
                bold: true,
                color: '003366',
              }),
            }),
            new TableCell({
              margins: { top: 70, bottom: 70, left: 100, right: 100 },
              children: this.createTextParagraphs(sa.unit.moduleName),
            }),
          ],
        }),

        // Título da SA + CH prevista
        new TableRow({
          children: [
            new TableCell({
              shading: { type: ShadingType.CLEAR, fill: 'E8F0F8' },
              margins: { top: 70, bottom: 70, left: 100, right: 100 },
              children: this.createTextParagraphs('Título da SA', {
                bold: true,
                color: '003366',
              }),
            }),
            new TableCell({
              columnSpan: 2,
              margins: { top: 70, bottom: 70, left: 100, right: 100 },
              children: this.createTextParagraphs(sa.title, { bold: true }),
            }),
            new TableCell({
              shading: { type: ShadingType.CLEAR, fill: 'E8F0F8' },
              margins: { top: 70, bottom: 70, left: 100, right: 100 },
              children: this.createTextParagraphs('CH prevista para SA:', {
                bold: true,
                color: '003366',
              }),
            }),
            new TableCell({
              margins: { top: 70, bottom: 70, left: 100, right: 100 },
              children: this.createTextParagraphs(`${sa.workloadHours}h`),
            }),
          ],
        }),

        // Docente
        new TableRow({
          children: [
            new TableCell({
              shading: { type: ShadingType.CLEAR, fill: 'E8F0F8' },
              margins: { top: 70, bottom: 70, left: 100, right: 100 },
              children: this.createTextParagraphs('Docente', {
                bold: true,
                color: '003366',
              }),
            }),
            new TableCell({
              columnSpan: 4,
              margins: { top: 70, bottom: 70, left: 100, right: 100 },
              children: this.createTextParagraphs(sa.docente.name),
            }),
          ],
        }),

        // Estratégia e Período
        this.createLabelValueRow(
          'Estratégia de Aprendizagem Desafiadora',
          this.createTextParagraphs(this.formatStrategyCheckboxes(sa.strategy)),
        ),
        this.createLabelValueRow(
          'Período de realização',
          this.createTextParagraphs(
            `${sa.executionPeriod || 'Conforme cronograma da turma'} (${sa.modality})`,
          ),
        ),

        // DESCRIÇÃO DA ESTRATÉGIA
        this.createSectionBanner(
          'DESCRIÇÃO DA ESTRATÉGIA DE APRENDIZAGEM DESAFIADORA',
          5,
        ),
        this.createLabelValueRow(
          'CONTEXTUALIZAÇÃO',
          this.createTextParagraphs(sa.contextualization),
        ),
        this.createLabelValueRow(
          'DESAFIO',
          this.createTextParagraphs(sa.challenge),
        ),
        this.createLabelValueRow(
          'RESULTADOS/ENTREGAS ESPERADAS',
          this.createTextParagraphs(sa.expectedResults),
        ),

        // FUNDAMENTOS TÉCNICOS OU CIENTÍFICOS
        this.createSectionBanner('FUNDAMENTOS TÉCNICOS OU CIENTÍFICOS', 5),
        this.createLabelValueRow(
          'Capacidades Básicas',
          this.createBulletParagraphs(sa.basicCapabilities),
        ),
        this.createLabelValueRow(
          'Capacidades Técnicas',
          this.createBulletParagraphs(sa.technicalCapabilities),
        ),
        this.createLabelValueRow(
          'Capacidades Socioemocionais',
          this.createBulletParagraphs(sa.socioemotionalCapabilities),
        ),
        this.createLabelValueRow(
          'Conhecimentos',
          this.createBulletParagraphs(sa.knowledgeItems),
        ),

        // ESTRATÉGIAS DE ENSINO E MEDIAÇÃO
        this.createSectionBanner(
          'ESTRATÉGIAS DE ENSINO E INTERVENÇÕES MEDIADORAS',
          5,
        ),
        this.createLabelValueRow(
          'Estratégias de Ensino',
          this.createTextParagraphs(sa.teachingStrategies),
        ),
        this.createLabelValueRow(
          'Estratégias de Ensino e Intervenções Mediadoras para modalidade de EAD',
          this.createTextParagraphs(
            sa.eadStrategies || 'Não se aplica (oferta presencial).',
          ),
        ),

        // RECURSOS, AMBIENTES, AVALIAÇÃO E REFERÊNCIAS
        this.createSectionBanner(
          'RECURSOS DIDÁTICOS E AMBIENTES PEDAGÓGICOS',
          5,
        ),
        this.createLabelValueRow(
          'Recursos Didáticos',
          this.createTextParagraphs(sa.didacticResources),
        ),
        this.createLabelValueRow(
          'Ambientes Pedagógicos',
          this.createTextParagraphs(sa.pedagogicalEnvironments),
        ),
        this.createLabelValueRow(
          'Instrumentos e Técnicas de Avaliação',
          this.createTextParagraphs(sa.evaluationInstruments),
        ),
        this.createLabelValueRow(
          'Referências Bibliográficas',
          this.createTextParagraphs(sa.bibliographicReferences),
        ),
      ],
    });

    // -------------------------------------------------------------
    // TABELA 2: MATRIZ DE CRITÉRIOS DE AVALIAÇÃO (MSEP)
    // -------------------------------------------------------------
    const matrix: any = sa.evaluationCriteriaMatrix || {};
    const criteriaList: any[] = Array.isArray(matrix.criteria)
      ? matrix.criteria
      : [];
    const isGradual = matrix.method === 'GRADUAL';

    const criteriaRows: TableRow[] = [
      this.createSectionBanner(
        `ANEXO 1 — MATRIZ DE CRITÉRIOS DE AVALIAÇÃO (${isGradual ? 'MÉTODO GRADUAL — RUBRICAS' : 'MÉTODO DICOTÔMICO — ESCALA DE COTEJO'})`,
        isGradual ? 7 : 5,
      ),
      new TableRow({
        children: (isGradual
          ? [
              'Nº',
              'Vertente / Critério de Avaliação',
              'Nível 1',
              'Nível 2',
              'Nível 3',
              'Nível 4',
              'Peso',
            ]
          : [
              'Nº',
              'Vertente',
              'Critério de Avaliação (Mensuração, Objetividade, Granularidade e Transparência)',
              'Sim / Não',
              'Peso',
            ]
        ).map(
          (header) =>
            new TableCell({
              shading: { type: ShadingType.CLEAR, fill: 'E8F0F8' },
              margins: { top: 60, bottom: 60, left: 80, right: 80 },
              children: this.createTextParagraphs(header, {
                bold: true,
                color: '003366',
                size: 18,
              }),
            }),
        ),
      }),
    ];

    for (const c of criteriaList) {
      const typeLabel =
        c.type === 'PROCESSO_EXECUCAO' ? 'Processo de Execução' : 'Produto';

      if (isGradual) {
        criteriaRows.push(
          new TableRow({
            children: [
              String(c.number ?? ''),
              `[${typeLabel}]\n${c.description}\n(Cap.: ${c.capabilityRef || '-'})`,
              c.rubrics?.level1 || '-',
              c.rubrics?.level2 || '-',
              c.rubrics?.level3 || '-',
              c.rubrics?.level4 || '-',
              Number(c.weight ?? 0).toFixed(2),
            ].map(
              (val) =>
                new TableCell({
                  margins: { top: 60, bottom: 60, left: 70, right: 70 },
                  children: this.createTextParagraphs(val, { size: 18 }),
                }),
            ),
          }),
        );
      } else {
        criteriaRows.push(
          new TableRow({
            children: [
              String(c.number ?? ''),
              typeLabel,
              `${c.description}\n(Capacidade: ${c.capabilityRef || '-'})`,
              '(  ) Sim   (  ) Não',
              Number(c.weight ?? 0).toFixed(2),
            ].map(
              (val) =>
                new TableCell({
                  margins: { top: 60, bottom: 60, left: 80, right: 80 },
                  children: this.createTextParagraphs(val, { size: 18 }),
                }),
            ),
          }),
        );
      }
    }

    const criteriaTable = new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      borders: this.getTableBorders(),
      rows: criteriaRows,
    });

    // -------------------------------------------------------------
    // TABELA 3: CONSOLIDAÇÃO DO PLANO DE AULA (MSEP)
    // -------------------------------------------------------------
    const lessons: any[] = Array.isArray(sa.lessonPlanConsolidation)
      ? sa.lessonPlanConsolidation
      : [];

    const lessonRows: TableRow[] = [
      this.createSectionBanner(
        `ANEXO 2 — CONSOLIDAÇÃO DO PLANO DE AULA (CH TOTAL: ${sa.workloadHours}h)`,
        6,
      ),
      new TableRow({
        children: [
          'Etapa / CH',
          'Capacidades Trabalhadas',
          'Conhecimentos Relacionados',
          'Estratégias de Ensino e Atividades',
          'Recursos e Ambientes',
          'Critérios e Instrumentos',
        ].map(
          (header) =>
            new TableCell({
              shading: { type: ShadingType.CLEAR, fill: 'E8F0F8' },
              margins: { top: 60, bottom: 60, left: 70, right: 70 },
              children: this.createTextParagraphs(header, {
                bold: true,
                color: '003366',
                size: 18,
              }),
            }),
        ),
      }),
    ];

    for (const lesson of lessons) {
      lessonRows.push(
        new TableRow({
          children: [
            new TableCell({
              margins: { top: 60, bottom: 60, left: 70, right: 70 },
              children: this.createTextParagraphs(
                `${lesson.stageLabel || 'Etapa'}\n(${lesson.hours ?? 0}h)`,
                { bold: true, size: 18 },
              ),
            }),
            new TableCell({
              margins: { top: 60, bottom: 60, left: 70, right: 70 },
              children: this.createBulletParagraphs(lesson.capabilities),
            }),
            new TableCell({
              margins: { top: 60, bottom: 60, left: 70, right: 70 },
              children: this.createBulletParagraphs(lesson.knowledge),
            }),
            new TableCell({
              margins: { top: 60, bottom: 60, left: 70, right: 70 },
              children: this.createTextParagraphs(
                lesson.teachingStrategiesAndActivities || '-',
                { size: 18 },
              ),
            }),
            new TableCell({
              margins: { top: 60, bottom: 60, left: 70, right: 70 },
              children: this.createTextParagraphs(
                lesson.resourcesAndEnvironments || '-',
                { size: 18 },
              ),
            }),
            new TableCell({
              margins: { top: 60, bottom: 60, left: 70, right: 70 },
              children: this.createTextParagraphs(
                lesson.criteriaAndInstruments || '-',
                { size: 18 },
              ),
            }),
          ],
        }),
      );
    }

    const lessonTable = new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      borders: this.getTableBorders(),
      rows: lessonRows,
    });

    // -------------------------------------------------------------
    // ANEXO 3 (OPCIONAL): NOTA DE ENSINO DO ESTUDO DE CASO (DOCENTE)
    // -------------------------------------------------------------
    const dossier: any = sa.caseStudyDossier;
    const teachingNoteElements: Array<Paragraph | Table> = [];

    if (dossier?.teachingNote) {
      const note = dossier.teachingNote;
      const expectedAnswersText = Array.isArray(note.expectedAnswersByQuestion)
        ? note.expectedAnswersByQuestion
            .map(
              (a: any) =>
                `Questão ${a.questionNumber}: ${a.expectedReasoning}`,
            )
            .join('\n\n')
        : '-';

      const teachingNoteTable = new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        borders: this.getTableBorders(),
        rows: [
          this.createSectionBanner(
            'ANEXO 3 — NOTA DE ENSINO DO ESTUDO DE CASO (USO EXCLUSIVO DO DOCENTE)',
            5,
          ),
          this.createLabelValueRow(
            'Análise de Causa Raiz',
            this.createTextParagraphs(note.rootCauseAnalysis),
          ),
          this.createLabelValueRow(
            'Base Técnica e Normativa',
            this.createBulletParagraphs(note.normativeAndTechnicalBasis),
          ),
          this.createLabelValueRow(
            'Respostas Esperadas por Questão',
            this.createTextParagraphs(expectedAnswersText),
          ),
          this.createLabelValueRow(
            'Alternativas Válidas de Decisão',
            this.createBulletParagraphs(note.validDecisionAlternatives),
          ),
          this.createLabelValueRow(
            'Erros Comuns das Equipes',
            this.createBulletParagraphs(note.commonStudentPitfalls),
          ),
          this.createLabelValueRow(
            'Roteiro de Fechamento em Plenária',
            this.createTextParagraphs(note.plenaryDebriefingScript),
          ),
        ],
      });

      teachingNoteElements.push(
        new Paragraph({ children: [new PageBreak()] }),
        teachingNoteTable,
      );
    }

    const doc = new Document({
      sections: [
        {
          properties: {
            page: {
              margin: { top: 720, bottom: 720, left: 720, right: 720 },
            },
          },
          children: [
            mainFormTable,
            new Paragraph({ children: [new PageBreak()] }),
            criteriaTable,
            new Paragraph({ spacing: { before: 240, after: 120 } }),
            lessonTable,
            ...teachingNoteElements,
          ],
        },
      ],
    });

    const buffer = await Packer.toBuffer(doc);
    const filename = `SA_${sa.strategy}_${this.sanitizeFilename(sa.title)}.docx`;
    return { buffer, filename };
  }

  async generateBatchZipBuffer(
    batchId: string,
  ): Promise<{ buffer: Buffer; filename: string }> {
    const batch = await this.prisma.generationBatch.findUnique({
      where: { id: batchId },
      include: {
        items: {
          where: { learningSituationId: { not: null } },
          orderBy: { createdAt: 'asc' },
        },
      },
    });

    if (!batch) {
      throw new NotFoundException('Lote de geração não encontrado.');
    }

    if (batch.items.length === 0) {
      throw new NotFoundException(
        'Este lote ainda não possui Situações de Aprendizagem concluídas para exportação.',
      );
    }

    const zip = new JSZip();

    let index = 1;
    for (const item of batch.items) {
      if (!item.learningSituationId) continue;
      const { buffer, filename } = await this.generateSaDocxBuffer(
        item.learningSituationId,
      );
      const prefix = String(index).padStart(2, '0');
      zip.file(`${prefix}_${filename}`, buffer);
      index++;
    }

    const zipBuffer = await zip.generateAsync({
      type: 'nodebuffer',
      compression: 'DEFLATE',
      compressionOptions: { level: 9 },
    });

    const filename = `Lote_${this.sanitizeFilename(batch.title)}.zip`;
    return { buffer: zipBuffer, filename };
  }

  async generateStudentCaseDocxBuffer(
    saId: string,
  ): Promise<{ buffer: Buffer; filename: string }> {
    const sa = await this.prisma.learningSituation.findUnique({
      where: { id: saId },
      include: {
        unit: true,
        docente: { select: { name: true } },
      },
    });

    if (!sa) {
      throw new NotFoundException('Situação de Aprendizagem não encontrada.');
    }

    const dossier: any = sa.caseStudyDossier;
    const booklet = dossier?.studentBooklet;

    if (!booklet) {
      throw new NotFoundException(
        'Esta SA ainda não possui um Caderno do Aluno (Dossiê de Estudo de Caso) gerado.',
      );
    }

    const headerTable = new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      borders: this.getTableBorders(),
      rows: [
        this.createSectionBanner(
          `ESTUDO DE CASO — CADERNO DO ALUNO (${booklet.caseCode || 'MSEP'})`,
          5,
        ),
        this.createLabelValueRow(
          'Curso / Unidade Curricular',
          this.createTextParagraphs(
            `${sa.unit.courseName} — ${sa.unit.unitName} (${sa.workloadHours}h)`,
          ),
        ),
        this.createLabelValueRow(
          'Título do Caso',
          this.createTextParagraphs(sa.title, { bold: true }),
        ),
        this.createLabelValueRow(
          'Cenário e Contexto',
          this.createTextParagraphs(booklet.scenarioHeader),
        ),
        this.createLabelValueRow(
          'Docente / Período',
          this.createTextParagraphs(
            `${sa.docente.name} • ${sa.executionPeriod || 'Conforme cronograma'}`,
          ),
        ),
      ],
    });

    const characters: any[] = Array.isArray(booklet.characters)
      ? booklet.characters
      : [];
    const charactersTable = new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      borders: this.getTableBorders(),
      rows: [
        this.createSectionBanner('PERSONAGENS E ENVOLVIDOS', 3),
        new TableRow({
          children: ['Nome', 'Cargo / Função', 'Participação no Caso'].map(
            (h) =>
              new TableCell({
                shading: { type: ShadingType.CLEAR, fill: 'E8F0F8' },
                margins: { top: 60, bottom: 60, left: 80, right: 80 },
                children: this.createTextParagraphs(h, {
                  bold: true,
                  color: '003366',
                  size: 18,
                }),
              }),
          ),
        }),
        ...characters.map(
          (ch) =>
            new TableRow({
              children: [ch.name || '-', ch.role || '-', ch.involvement || '-'].map(
                (val) =>
                  new TableCell({
                    margins: { top: 60, bottom: 60, left: 80, right: 80 },
                    children: this.createTextParagraphs(val, { size: 18 }),
                  }),
              ),
            }),
        ),
      ],
    });

    const chronology: any[] = Array.isArray(booklet.chronology)
      ? booklet.chronology
      : [];
    const chronologyTable = new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      borders: this.getTableBorders(),
      rows: [
        this.createSectionBanner('CRONOLOGIA DOS FATOS', 2),
        new TableRow({
          children: ['Data / Horário', 'Acontecimento Registrado'].map(
            (h) =>
              new TableCell({
                shading: { type: ShadingType.CLEAR, fill: 'E8F0F8' },
                margins: { top: 60, bottom: 60, left: 80, right: 80 },
                children: this.createTextParagraphs(h, {
                  bold: true,
                  color: '003366',
                  size: 18,
                }),
              }),
          ),
        }),
        ...chronology.map(
          (ev) =>
            new TableRow({
              children: [ev.timeOrDate || '-', ev.event || '-'].map(
                (val, idx) =>
                  new TableCell({
                    width:
                      idx === 0
                        ? { size: 25, type: WidthType.PERCENTAGE }
                        : { size: 75, type: WidthType.PERCENTAGE },
                    margins: { top: 60, bottom: 60, left: 80, right: 80 },
                    children: this.createTextParagraphs(val, {
                      bold: idx === 0,
                      size: 18,
                    }),
                  }),
              ),
            }),
        ),
      ],
    });

    const evidences: any[] = Array.isArray(booklet.technicalEvidence)
      ? booklet.technicalEvidence
      : [];
    const evidenceTable = new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      borders: this.getTableBorders(),
      rows: [
        this.createSectionBanner('DADOS E EVIDÊNCIAS TÉCNICAS', 4),
        new TableRow({
          children: [
            'Evidência / Item',
            'Categoria',
            'Registro / Medição',
            'Observação de Campo',
          ].map(
            (h) =>
              new TableCell({
                shading: { type: ShadingType.CLEAR, fill: 'E8F0F8' },
                margins: { top: 60, bottom: 60, left: 70, right: 70 },
                children: this.createTextParagraphs(h, {
                  bold: true,
                  color: '003366',
                  size: 18,
                }),
              }),
          ),
        }),
        ...evidences.map(
          (ev) =>
            new TableRow({
              children: [
                ev.label || '-',
                ev.category || '-',
                ev.valueOrRecord || '-',
                ev.observation || '-',
              ].map(
                (val) =>
                  new TableCell({
                    margins: { top: 60, bottom: 60, left: 70, right: 70 },
                    children: this.createTextParagraphs(val, { size: 18 }),
                  }),
              ),
            }),
        ),
      ],
    });

    const questions: string[] = Array.isArray(booklet.guidingQuestions)
      ? booklet.guidingQuestions
      : [];

    const doc = new Document({
      sections: [
        {
          properties: {
            page: {
              margin: { top: 720, bottom: 720, left: 720, right: 720 },
            },
          },
          children: [
            headerTable,
            new Paragraph({ spacing: { before: 220, after: 80 } }),
            ...this.createTextParagraphs('1. RELATO DO CASO', {
              bold: true,
              color: '003366',
              size: 24,
            }),
            ...this.createTextParagraphs(booklet.narrative),
            new Paragraph({ spacing: { before: 200, after: 80 } }),
            charactersTable,
            new Paragraph({ spacing: { before: 200, after: 80 } }),
            chronologyTable,
            new Paragraph({ children: [new PageBreak()] }),
            evidenceTable,
            new Paragraph({ spacing: { before: 220, after: 80 } }),
            ...this.createTextParagraphs('2. QUESTÕES NORTEADORAS PARA A EQUIPE', {
              bold: true,
              color: '003366',
              size: 24,
            }),
            ...questions.flatMap((q, i) =>
              this.createTextParagraphs(`${i + 1}. ${q}`),
            ),
            new Paragraph({ spacing: { before: 220, after: 80 } }),
            ...this.createTextParagraphs('3. ENTREGAS ESPERADAS', {
              bold: true,
              color: '003366',
              size: 24,
            }),
            ...this.createTextParagraphs(
              booklet.studentDeliverableInstructions || sa.expectedResults,
            ),
          ],
        },
      ],
    });

    const buffer = await Packer.toBuffer(doc);
    const filename = `Caderno_Aluno_${this.sanitizeFilename(sa.title)}.docx`;
    return { buffer, filename };
  }
}