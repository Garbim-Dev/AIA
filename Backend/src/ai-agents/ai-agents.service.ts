import {
  Injectable,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { GoogleGenAI, Schema } from '@google/genai';
import { LearningStrategy, Modality } from '@prisma/client';
import { MSEP_KNOWLEDGE_BASE } from './knowledge/msep-knowledge.base';
import {
  CASE_STUDY_DOSSIER_SCHEMA,
  CaseStudyDossier,
  EXTRACTED_UNIT_SCHEMA,
  ExtractedCurricularUnit,
  GENERATED_SA_SCHEMA,
  GeneratedLearningSituation,
  MSEP_AUDIT_SCHEMA,
  MsepAuditReport,
  STRATEGY_ROUTING_SCHEMA,
  StrategyRoutingPlan,
  COURSE_PLAN_INDEX_SCHEMA,
  CoursePlanIndex,
} from './schemas/learning-situation.schema';
import { UsersService } from '../users/users.service';

export interface GenerateSaPipelineInput {
  courseName: string;
  moduleName: string;
  unitName: string;
  unitTotalWorkloadHours: number;
  generalObjective?: string | null;
  basicCapabilities: string[];
  technicalCapabilities: string[];
  socioemotionalCapabilities: string[];
  knowledgeItems: string[];
  strategy: LearningStrategy;
  workloadHours: number;
  modality: Modality;
  executionPeriod?: string;
  classProfile?: string;
  customInstructions?: string;
  caseScenarioContext?: string;
  evidenceType?: string;
  dilemmaComplexity?: string;
  userId?: string;
}

@Injectable()
export class AiAgentsService {
  private readonly logger = new Logger(AiAgentsService.name);
  private readonly ai: GoogleGenAI | null;
  private readonly modelChain: string[];
  private readonly modelCooldownUntil = new Map<string, number>();

  constructor(
    private config: ConfigService,
    private usersService: UsersService,
  ) {
    const apiKey = this.config.get<string>('GEMINI_API_KEY');
    const primaryModel =
      this.config.get<string>('GEMINI_MODEL') || 'gemini-2.5-flash';
    const fallbacksRaw =
      this.config.get<string>('GEMINI_FALLBACK_MODELS') || '';

    const fallbacks = fallbacksRaw
      .split(',')
      .map((m) => m.trim())
      .filter((m) => m.length > 0 && m !== primaryModel);

    this.modelChain = [primaryModel, ...fallbacks];
    this.ai =
      apiKey && apiKey !== 'SUA_CHAVE_AQUI'
        ? new GoogleGenAI({ apiKey })
        : null;
  }

  private async getClient(
    userId?: string,
  ): Promise<{ client: GoogleGenAI; keyScope: string; sourceLabel: string }> {
    const userKey = await this.usersService.getDecryptedGeminiKeyForUser(userId);
    if (userKey) {
      return {
        client: new GoogleGenAI({ apiKey: userKey }),
        keyScope: `user:${userId}`,
        sourceLabel: 'chave pessoal',
      };
    }

    const requireUserKey =
      this.config.get<string>('REQUIRE_USER_GEMINI_KEY') === 'true';
    if (requireUserKey) {
      throw new InternalServerErrorException(
        'Configure sua chave pessoal da API Gemini em "Minha Conta / Chave IA" para gerar conteúdos.',
      );
    }

    if (!this.ai) {
      throw new InternalServerErrorException(
        'Nenhuma chave Gemini configurada no servidor ou no seu perfil.',
      );
    }

    return {
      client: this.ai,
      keyScope: 'server',
      sourceLabel: 'chave servidor',
    };
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  private isTransientError(error: any): boolean {
    const status = error?.status ?? error?.error?.code;
    const msg = String(error?.message || '');
    return (
      status === 503 ||
      status === 429 ||
      msg.includes('503') ||
      msg.includes('429') ||
      msg.includes('UNAVAILABLE') ||
      msg.includes('RESOURCE_EXHAUSTED') ||
      msg.includes('high demand') ||
      msg.includes('TIMEOUT')
    );
  }

  private isNotFoundError(error: any): boolean {
    const status = error?.status ?? error?.error?.code;
    const msg = String(error?.message || '');
    return status === 404 || msg.includes('404') || msg.includes('NOT_FOUND');
  }

  private withTimeout<T>(
    promise: Promise<T>,
    ms: number,
    model: string,
  ): Promise<T> {
    let timer: NodeJS.Timeout;
    const timeoutPromise = new Promise<never>((_, reject) => {
      timer = setTimeout(
        () =>
          reject(
            new Error(
              `TIMEOUT: modelo "${model}" não respondeu em ${ms / 1000}s`,
            ),
          ),
        ms,
      );
    });
    return Promise.race([promise, timeoutPromise]).finally(() =>
      clearTimeout(timer),
    );
  }

  /**
   * Executa generateContent com timeout de 60s, cooldown automático de 3min
   * isolado por chave (BYOK ou servidor) e troca imediata para o próximo fallback.
   */
  private async callModelWithRetry<T>(params: {
    agentLabel: string;
    contents: string;
    systemInstruction: string;
    responseSchema: Schema;
    temperature: number;
    userId?: string;
  }): Promise<T> {
    const { client, keyScope, sourceLabel } = await this.getClient(
      params.userId,
    );
    const now = Date.now();
    let lastError: any;

    const cooldownKey = (model: string) => `${keyScope}:${model}`;

    const healthyModels = this.modelChain.filter(
      (m) => (this.modelCooldownUntil.get(cooldownKey(m)) ?? 0) <= now,
    );
    const orderedModels =
      healthyModels.length > 0
        ? [
            ...healthyModels,
            ...this.modelChain.filter((m) => !healthyModels.includes(m)),
          ]
        : this.modelChain;

    for (const model of orderedModels) {
      const startedAt = Date.now();
      try {
        const response = await this.withTimeout(
          client.models.generateContent({
            model,
            contents: params.contents,
            config: {
              systemInstruction: params.systemInstruction,
              responseMimeType: 'application/json',
              responseSchema: params.responseSchema,
              temperature: params.temperature,
            },
          }),
          60000,
          model,
        );

        if (!response.text) {
          throw new Error(
            `${params.agentLabel} não retornou conteúdo JSON válido.`,
          );
        }

        const elapsed = ((Date.now() - startedAt) / 1000).toFixed(1);
        this.logger.log(
          `[${params.agentLabel}] OK via "${model}" (${sourceLabel}) em ${elapsed}s`,
        );
        return JSON.parse(response.text) as T;
      } catch (error: any) {
        lastError = error;

        if (this.isNotFoundError(error)) {
          this.logger.warn(
            `[${params.agentLabel}] Modelo "${model}" indisponível (404). Pulando...`,
          );
          this.modelCooldownUntil.set(
            cooldownKey(model),
            Date.now() + 60 * 60 * 1000,
          );
          continue;
        }

        if (this.isTransientError(error)) {
          this.logger.warn(
            `[${params.agentLabel}] Modelo "${model}" (${sourceLabel}) sobrecarregado ou lento (${error?.message?.slice(0, 80)}). Cooldown de 3min e trocando de modelo...`,
          );
          this.modelCooldownUntil.set(
            cooldownKey(model),
            Date.now() + 3 * 60 * 1000,
          );
          await this.sleep(1000);
          continue;
        }

        throw error;
      }
    }

    throw new InternalServerErrorException(
      `Todos os modelos configurados (${this.modelChain.join(', ')}) falharam ou estão em alta demanda. Último erro: ${lastError?.message || lastError}`,
    );
  }

  // =========================================================
  // AGENTE 1: EXTRATOR CURRICULAR
  // =========================================================
  async extractCurricularUnit(
    rawPlanText: string,
    userId?: string,
  ): Promise<ExtractedCurricularUnit> {
    return this.callModelWithRetry<ExtractedCurricularUnit>({
      agentLabel: 'Agente 1 - Extrator',
      contents: `Analise o plano de aula / ementa abaixo e extraia os elementos curriculares oficiais da MSEP.\n\nTEXTO DO PLANO:\n${rawPlanText}`,
      systemInstruction: `${MSEP_KNOWLEDGE_BASE}\n\nVocê é o Agente 1 (Extrator Curricular). Extraia fielmente Curso, Módulo, Unidade Curricular, Carga Horária total, Objetivo Geral, Capacidades Básicas, Capacidades Técnicas, Capacidades Socioemocionais e Conhecimentos. Se algum campo não estiver explícito no texto, infira tecnicamente mantendo rigor MSEP (Verbo no infinitivo + Objeto Direto + Contexto).`,
      responseSchema: EXTRACTED_UNIT_SCHEMA,
      temperature: 0.2,
      userId,
    });
  }

  // =========================================================
  // AGENTE 1B: MAPEADOR DE MATRIZ DE PLANO DE CURSO COMPLETO
  // =========================================================
  async extractCoursePlanIndex(
    rawPlanText: string,
    userId?: string,
  ): Promise<CoursePlanIndex> {
    return this.callModelWithRetry<CoursePlanIndex>({
      agentLabel: 'Agente 1B - Índice Plano de Curso',
      contents: `Analise o Plano de Curso do SENAI abaixo e liste TODAS as Unidades Curriculares (UCs) da matriz curricular, na ordem em que aparecem, com o nome do Curso, nome do Módulo e carga horária de cada UC.\n\nREGRAS:\n- Não omita nenhuma Unidade Curricular.\n- Não inclua linhas de "Subtotal", "Total Geral", "Carga Horária Total" ou "Estágio" como se fossem UCs (a menos que haja UC específica com ementa).\n- Preserve exatamente os nomes oficiais das UCs presentes no documento.\n\nDOCUMENTO:\n${rawPlanText}`,
      systemInstruction: `${MSEP_KNOWLEDGE_BASE}\n\nVocê é o Agente 1B (Analista de Matriz Curricular SENAI). Seu único papel agora é mapear o índice completo do Plano de Curso (Curso, Módulos, UCs e Cargas Horárias) com máxima fidelidade.`,
      responseSchema: COURSE_PLAN_INDEX_SCHEMA,
      temperature: 0.1,
      userId,
    });
  }

  // =========================================================
  // AGENTE 2: ROTEADOR DE ESTRATÉGIAS E CARGA HORÁRIA
  // =========================================================
  async recommendStrategyPlan(
    unit: Omit<
      GenerateSaPipelineInput,
      'strategy' | 'workloadHours' | 'modality'
    >,
    userId?: string,
  ): Promise<StrategyRoutingPlan> {
    const { userId: unitUserId, ...unitPayload } = unit;

    const prompt = `
Com base na Unidade Curricular abaixo, proponha a distribuição ideal de Situações de Aprendizagem cuja soma de carga horária totalize exatamente ${unit.unitTotalWorkloadHours} horas.
Regra obrigatória:
- Use SITUACAO_PROBLEMA e ESTUDO_DE_CASO para blocos rápidos aplicáveis no decorrer das aulas (curto prazo).
- Use PROJETO_INTEGRADOR e PESQUISA_APLICADA apenas quando houver carga horária robusta o suficiente (médio/longo prazo, entregas espaçadas).

UNIDADE CURRICULAR:
${JSON.stringify(unitPayload, null, 2)}
`;

    return this.callModelWithRetry<StrategyRoutingPlan>({
      agentLabel: 'Agente 2 - Roteador',
      contents: prompt,
      systemInstruction: `${MSEP_KNOWLEDGE_BASE}\n\nVocê é o Agente 2 (Roteador Pedagógico MSEP). Distribua as capacidades de forma lógica, progressiva e coerente com a carga horária.`,
      responseSchema: STRATEGY_ROUTING_SCHEMA,
      temperature: 0.3,
      userId: userId ?? unitUserId,
    });
  }

  // =========================================================
  // AGENTE 3: REDATOR PEDAGÓGICO E AVALIADOR
  // =========================================================
  async generateLearningSituation(
    input: GenerateSaPipelineInput,
    correctionFeedback?: string[],
  ): Promise<GeneratedLearningSituation> {
    const isLongHorizon =
      input.strategy === LearningStrategy.PROJETO_INTEGRADOR ||
      input.strategy === LearningStrategy.PESQUISA_APLICADA;

    const preferredCriteriaMethod = isLongHorizon ? 'GRADUAL' : 'DICOTOMICO';

    const caseStudyBlock =
      input.strategy === LearningStrategy.ESTUDO_DE_CASO
        ? `\nCALIBRAÇÃO ESPECÍFICA DE ESTUDO DE CASO:
- Cenário industrial desejado: ${input.caseScenarioContext || 'Ambiente industrial realista coerente com a UC'}
- Tipo de evidências técnicas: ${input.evidenceType || 'Registros operacionais, medições, check-lists e relatórios de turno'}
- Complexidade do dilema: ${input.dilemmaComplexity || 'INTERMEDIARIA'}
- Regra MSEP de Estudo de Caso: apresente um caso investigativo baseado em fatos e evidências verificáveis (sem entregar o diagnóstico pronto na contextualização), exigindo análise de causa raiz, correlação normativa e tomada de decisão técnica.`
        : '';

    const correctionBlock =
      correctionFeedback && correctionFeedback.length > 0
        ? `\n\n=== CORREÇÕES OBRIGATÓRIAS SOLICITADAS PELO AUDITOR MSEP ===\n${correctionFeedback.map((c, i) => `${i + 1}. ${c}`).join('\n')}`
        : '';

    const prompt = `
Elabore uma Situação de Aprendizagem (SA) completa e rigorosamente técnica para preencher o formulário oficial "Modelo de Situações de Aprendizagem".

DADOS DA DEMANDA:
- Curso: ${input.courseName}
- Módulo: ${input.moduleName}
- Unidade Curricular: ${input.unitName} (CH Total da UC: ${input.unitTotalWorkloadHours}h)
- Objetivo Geral da UC: ${input.generalObjective || 'Conforme perfil profissional'}
- Estratégia de Aprendizagem Desafiadora solicitada: ${input.strategy}
- Carga Horária prevista para esta SA: ${input.workloadHours} horas
- Modalidade: ${input.modality}
- Período de realização: ${input.executionPeriod || 'A definir conforme calendário'}
- Perfil da turma: ${input.classProfile || 'Turma padrão do nível do curso'}
- Instruções adicionais do instrutor: ${input.customInstructions || 'Nenhuma'}
${caseStudyBlock}

CAPACIDADES E CONHECIMENTOS DISPONÍVEIS NA UC:
- Capacidades Básicas: ${JSON.stringify(input.basicCapabilities)}
- Capacidades Técnicas: ${JSON.stringify(input.technicalCapabilities)}
- Capacidades Socioemocionais: ${JSON.stringify(input.socioemotionalCapabilities)}
- Conhecimentos: ${JSON.stringify(input.knowledgeItems)}

REGRAS ESPECÍFICAS DESTA GERAÇÃO:
1. O campo "teachingStrategies" deve combinar estratégias da MSEP e incluir explicitamente intervenções mediadoras de Feuerstein (Intencionalidade/Reciprocidade, Transcendência e Mediação do Significado) com perguntas disparadoras.
2. O campo "eadStrategies" deve detalhar mediação em AVA/fórum se a modalidade for HIBRIDA ou EAD; se for PRESENCIAL, indique "Não se aplica (oferta 100% presencial)" ou sugira apoio digital opcional.
3. No campo "pedagogicalEnvironments", inclua nota objetiva de acessibilidade/adequação PcD.
4. No "evaluationCriteriaMatrix", utilize método "${preferredCriteriaMethod}" (para método GRADUAL, preencha obrigatoriamente "rubrics" com level1 a level4 em TODOS os critérios), contemplando critérios de PROCESSO_EXECUCAO e PRODUTO, cuja soma de "weight" seja EXATAMENTE 10.0 e "totalScore" seja 10.
5. No "lessonPlanConsolidation", a soma do campo "hours" de todas as etapas DEVE ser EXATAMENTE igual a ${input.workloadHours}.
6. Para ${isLongHorizon ? 'estratégia de longo prazo (Projeto Integrador / Pesquisa Aplicada), estruture claramente etapas/marcos intermediários de entrega no Desafio e no Cronograma' : 'estratégia ágil de aula (Situação-Problema / Estudo de Caso), mantenha escopo executável no dia a dia dentro da carga horária prevista'}.
7. Nunca entregue texto genérico: use parâmetros técnicos reais, normas (ABNT/NRs) e terminologia industrial da área.
${correctionBlock}
`;

    return this.callModelWithRetry<GeneratedLearningSituation>({
      agentLabel: 'Agente 3 - Redator',
      contents: prompt,
      systemInstruction: `${MSEP_KNOWLEDGE_BASE}\n\nVocê é o Agente 3 (Especialista em Design Educacional MSEP). Responda exclusivamente em português do Brasil seguindo rigorosamente o JSON Schema.`,
      responseSchema: GENERATED_SA_SCHEMA,
      temperature: 0.45,
      userId: input.userId,
    });
  }

  // =========================================================
  // AGENTE 3B: ESPECIALISTA EM ESTUDO DE CASO (DOSSIÊ + NOTA DE ENSINO)
  // =========================================================
  async generateCaseStudyDossier(params: {
    unit: {
      courseName: string;
      moduleName: string;
      unitName: string;
      technicalCapabilities: unknown;
      basicCapabilities: unknown;
      socioemotionalCapabilities: unknown;
      knowledgeItems: unknown;
    };
    sa: {
      title: string;
      workloadHours: number;
      contextualization: string;
      challenge: string;
      expectedResults: string;
    };
    caseScenarioContext?: string;
    evidenceType?: string;
    dilemmaComplexity?: string;
    customInstructions?: string;
    userId?: string;
  }): Promise<CaseStudyDossier> {
    const systemInstruction = `
Você é o Agente 3B — Especialista em Elaboração de Estudos de Caso na Metodologia SENAI de Educação Profissional (MSEP).
Sua missão é produzir um Dossiê de Estudo de Caso dividido em duas partes rigorosamente separadas:
1. "studentBooklet" (Caderno do Aluno):
   - Narrativa realista, detalhada e verossímil do setor produtivo, apresentando fatos, decisões tomadas e sintomas observados SEM ENTREGAR o diagnóstico nem a resposta correta.
   - Personagens com nomes, cargos e participação concreta.
   - Cronologia objetiva dos eventos (datas/horários e acontecimentos).
   - "technicalEvidence": de 5 a 8 registros verificáveis (leituras de instrumentos, trechos de check-list, parâmetros de processo, indicadores, registros de manutenção ou relatos de inspeção) contendo pistas técnicas e desvios sutis para o aluno investigar.
   - "guidingQuestions": de 4 a 6 questões norteadoras em ordem crescente de complexidade cognitiva (diagnóstico -> correlação normativa/técnica -> tomada de decisão -> prevenção/transferência).
   - "studentDeliverableInstructions": instruções claras do produto que a equipe deve entregar.
2. "teachingNote" (Nota de Ensino — exclusiva do Instrutor):
   - Análise completa de causa raiz e fatores contribuintes.
   - Embasamento normativo e técnico (NRs, ABNT, boas práticas industriais).
   - Resposta técnica esperada para CADA questão norteadora (mesma numeração).
   - Alternativas válidas de decisão técnica e seus prós/contras.
   - Erros comuns de análise que os alunos costumam cometer.
   - Roteiro estruturado de fechamento e mediação em plenária (debriefing baseado em Feuerstein).

Escreva em português técnico formal do Brasil, alinhado à indústria real.`.trim();

    const contents = JSON.stringify(
      {
        unidadeCurricular: params.unit,
        situacaoAprendizagemBase: params.sa,
        calibracaoEstudoDeCaso: {
          cenarioDesejado:
            params.caseScenarioContext ||
            'Ambiente industrial realista coerente com a UC',
          tipoDeEvidencias:
            params.evidenceType ||
            'Registros operacionais, medições, check-lists e relatórios de turno',
          complexidadeDoDilema: params.dilemmaComplexity || 'INTERMEDIARIA',
          instrucoesAdicionais: params.customInstructions || '',
        },
      },
      null,
      2,
    );

    return this.callModelWithRetry<CaseStudyDossier>({
      agentLabel: 'Agente 3B - Estudo de Caso',
      contents,
      systemInstruction,
      responseSchema: CASE_STUDY_DOSSIER_SCHEMA,
      temperature: 0.45,
      userId: params.userId,
    });
  }

  // =========================================================
  // AGENTE 4: AUDITOR MSEP
  // =========================================================
  async auditLearningSituation(
    sa: GeneratedLearningSituation,
    input: GenerateSaPipelineInput,
  ): Promise<MsepAuditReport> {
    const lessonHoursSum = sa.lessonPlanConsolidation.reduce(
      (acc, item) => acc + (Number(item.hours) || 0),
      0,
    );
    const criteriaWeightSum = Number(
      sa.evaluationCriteriaMatrix.criteria
        .reduce((acc, c) => acc + (Number(c.weight) || 0), 0)
        .toFixed(2),
    );

    const prompt = `
Audite a Situação de Aprendizagem gerada abaixo à luz da Metodologia SENAI de Educação Profissional (MSEP).

VERIFICAÇÕES DETERMINÍSTICAS PRÉVIAS:
- Carga Horária Solicitada: ${input.workloadHours}h | Soma no Plano de Aula: ${lessonHoursSum}h
- Soma esperada dos critérios: 10.0 | Soma encontrada: ${criteriaWeightSum}
- Estratégia solicitada: ${input.strategy}

SA GERADA PARA AUDITORIA:
${JSON.stringify(sa, null, 2)}

VERIFIQUE:
1. Coerência vertical: toda capacidade selecionada tem critério correspondente? O critério não excede a complexidade da capacidade?
2. Atributos dos critérios: Mensuração, Objetividade, Granularidade e Transparência; presença de Processo de Execução e Produto.
3. Adequação entre carga horária (${input.workloadHours}h) e estratégia (${input.strategy}) — se for PROJETO_INTEGRADOR ou PESQUISA_APLICADA com menos de 16h, registre alerta em "strategyHorizonAlert".
4. Se a soma de horas (${lessonHoursSum} != ${input.workloadHours}) ou soma de pesos (${criteriaWeightSum} != 10) estiver divergente, marque "approved": false e instrua a correção exata.
`;

    const report = await this.callModelWithRetry<MsepAuditReport>({
      agentLabel: 'Agente 4 - Auditor',
      contents: prompt,
      systemInstruction: `${MSEP_KNOWLEDGE_BASE}\n\nVocê é o Agente 4 (Auditor de Qualidade Pedagógica MSEP). Seja técnico, objetivo e criterioso.`,
      responseSchema: MSEP_AUDIT_SCHEMA,
      temperature: 0.1,
      userId: input.userId,
    });

    report.workloadMatches = lessonHoursSum === input.workloadHours;
    report.criteriaSumMatches = Math.abs(criteriaWeightSum - 10) < 0.05;
    if (!report.workloadMatches || !report.criteriaSumMatches) {
      report.approved = false;
    }
    return report;
  }

  // =========================================================
  // ORQUESTRADOR COMPLETO (AGENTE 3 -> AGENTE 4 -> AUTOCORREÇÃO -> AGENTE 3B)
  // =========================================================
  async runFullGenerationPipeline(input: GenerateSaPipelineInput): Promise<{
    generated: GeneratedLearningSituation;
    audit: MsepAuditReport;
  }> {
    this.logger.log(
      `[1/4] Iniciando pipeline MSEP (cadeia: ${this.modelChain.join(' -> ')}): ${input.strategy} (${input.workloadHours}h) - UC: ${input.unitName}`,
    );

    try {
      this.logger.log('[2/4] Chamando Agente 3 (Redator Pedagógico)...');
      let generated = await this.generateLearningSituation(input);
      this.logger.log(`[2/4] Agente 3 OK -> Título: "${generated.title}"`);

      this.logger.log('[3/4] Chamando Agente 4 (Auditor MSEP)...');
      let audit = await this.auditLearningSituation(generated, input);
      this.logger.log(
        `[3/4] Agente 4 OK -> Aprovado: ${audit.approved} | Nota: ${audit.score}`,
      );

      if (!audit.approved && audit.correctionInstructions.length > 0) {
        this.logger.warn(
          `[4/4] Auditor solicitou ${audit.correctionInstructions.length} ajustes. Executando autocorreção...`,
        );
        generated = await this.generateLearningSituation(
          input,
          audit.correctionInstructions,
        );
        audit = await this.auditLearningSituation(generated, input);
        this.logger.log(
          `[4/4] Pós-autocorreção -> Aprovado: ${audit.approved} | Nota: ${audit.score}`,
        );
      }

      if (input.strategy === LearningStrategy.ESTUDO_DE_CASO) {
        this.logger.log(
          '[3B] Chamando Agente 3B (Dossiê de Estudo de Caso + Nota de Ensino)...',
        );
        generated.caseStudyDossier = await this.generateCaseStudyDossier({
          unit: {
            courseName: input.courseName,
            moduleName: input.moduleName,
            unitName: input.unitName,
            technicalCapabilities: input.technicalCapabilities,
            basicCapabilities: input.basicCapabilities,
            socioemotionalCapabilities: input.socioemotionalCapabilities,
            knowledgeItems: input.knowledgeItems,
          },
          sa: {
            title: generated.title,
            workloadHours: input.workloadHours,
            contextualization: generated.contextualization,
            challenge: generated.challenge,
            expectedResults: generated.expectedResults,
          },
          caseScenarioContext: input.caseScenarioContext,
          evidenceType: input.evidenceType,
          dilemmaComplexity: input.dilemmaComplexity,
          customInstructions: input.customInstructions,
          userId: input.userId,
        });
        this.logger.log(
          `[3B] Dossiê gerado -> Código: ${generated.caseStudyDossier.studentBooklet.caseCode}`,
        );
      }

      return { generated, audit };
    } catch (error: any) {
      this.logger.error(
        `❌ Falha no pipeline MSEP: ${error?.message || error}`,
        error?.stack,
      );
      throw new InternalServerErrorException(
        error?.message || 'Erro ao executar pipeline de agentes MSEP.',
      );
    }
  }
}