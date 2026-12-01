export type Role = 'ADMIN' | 'COORDENADOR' | 'INSTRUTOR';

export type LearningStrategy =
  | 'SITUACAO_PROBLEMA'
  | 'ESTUDO_DE_CASO'
  | 'PROJETO_INTEGRADOR'
  | 'PESQUISA_APLICADA';

export type Modality = 'PRESENCIAL' | 'HIBRIDA' | 'EAD';

export type SaStatus =
  | 'RASCUNHO'
  | 'EM_VALIDACAO'
  | 'AJUSTE_SOLICITADO'
  | 'APROVADA';

export type BatchStatus =
  | 'PENDENTE'
  | 'PROCESSANDO'
  | 'CONCLUIDO'
  | 'CONCLUIDO_COM_ERROS'
  | 'ERRO';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: Role;
}

export interface CurricularUnit {
  id: string;
  courseName: string;
  moduleName: string;
  unitName: string;
  totalWorkloadHours: number;
  generalObjective?: string | null;
  basicCapabilities: string[];
  technicalCapabilities: string[];
  socioemotionalCapabilities: string[];
  knowledgeItems: string[];
  createdAt?: string;
}

export interface ExtractedCurricularUnit {
  courseName: string;
  moduleName: string;
  unitName: string;
  totalWorkloadHours: number;
  generalObjective: string;
  basicCapabilities: string[];
  technicalCapabilities: string[];
  socioemotionalCapabilities: string[];
  knowledgeItems: string[];
}

export interface StrategyRecommendationItem {
  order: number;
  suggestedTitle: string;
  strategy: LearningStrategy;
  recommendedWorkloadHours: number;
  horizon: 'CURTO_PRAZO_AULAS' | 'LONGO_PRAZO_ESTENDIDO';
  justification: string;
  targetCapabilities: string[];
}

export interface StrategyRoutingPlan {
  unitSummary: string;
  totalAllocatedHours: number;
  recommendations: StrategyRecommendationItem[];
}

export interface MsepAuditReport {
  approved: boolean;
  score: number;
  workloadMatches: boolean;
  criteriaSumMatches: boolean;
  strategyHorizonAlert: string | null;
  findings: string[];
  correctionInstructions: string[];
}

export interface EvaluationCriterion {
  number: number;
  capabilityRef: string;
  type: 'PROCESSO_EXECUCAO' | 'PRODUTO';
  description: string;
  weight: number;
  rubrics?: {
    level1: string;
    level2: string;
    level3: string;
    level4: string;
  };
}

export interface LessonPlanStage {
  stageLabel: string;
  hours: number;
  capabilities: string[];
  knowledge: string[];
  teachingStrategiesAndActivities: string;
  resourcesAndEnvironments: string;
  criteriaAndInstruments: string;
}

export interface CaseStudyDossier {
  studentBooklet: {
    caseCode: string;
    scenarioHeader: string;
    narrative: string;
    characters: Array<{
      name: string;
      role: string;
      involvement: string;
    }>;
    chronology: Array<{
      timeOrDate: string;
      event: string;
    }>;
    technicalEvidence: Array<{
      label: string;
      category: string;
      valueOrRecord: string;
      observation: string;
    }>;
    guidingQuestions: string[];
    studentDeliverableInstructions: string;
  };
  teachingNote: {
    rootCauseAnalysis: string;
    normativeAndTechnicalBasis: string[];
    expectedAnswersByQuestion: Array<{
      questionNumber: number;
      expectedReasoning: string;
    }>;
    validDecisionAlternatives: string[];
    commonStudentPitfalls: string[];
    plenaryDebriefingScript: string;
  };
}

export interface LearningSituation {
  id: string;
  unitId: string;
  docenteId: string;
  title: string;
  strategy: LearningStrategy;
  workloadHours: number;
  executionPeriod?: string | null;
  modality: Modality;
  contextualization: string;
  challenge: string;
  expectedResults: string;
  basicCapabilities: string[];
  technicalCapabilities: string[];
  socioemotionalCapabilities: string[];
  knowledgeItems: string[];
  teachingStrategies: string;
  eadStrategies?: string | null;
  didacticResources: string;
  pedagogicalEnvironments: string;
  evaluationInstruments: string;
  bibliographicReferences: string;
  evaluationCriteriaMatrix?: {
    method: 'DICOTOMICO' | 'GRADUAL';
    totalScore: number;
    criteria: EvaluationCriterion[];
  };
  lessonPlanConsolidation?: LessonPlanStage[];
  caseStudyDossier?: CaseStudyDossier | null;
  msepAuditReport?: MsepAuditReport | null;
  status: SaStatus;
  coordinatorNotes?: string | null;
  createdAt: string;
  unit?: {
    id?: string;
    courseName: string;
    moduleName: string;
    unitName: string;
    totalWorkloadHours?: number;
  };
  docente?: { id: string; name: string; email?: string };
  validatedBy?: { id: string; name: string; email?: string } | null;
}

export interface BatchItem {
  id: string;
  unitId: string;
  requestedStrategy: LearningStrategy;
  requestedWorkload: number;
  modality: Modality;
  executionPeriod?: string | null;
  status: BatchStatus;
  errorMessage?: string | null;
  learningSituationId?: string | null;
  unit?: { id: string; courseName: string; unitName: string };
  learningSituation?: {
    id: string;
    title: string;
    strategy: LearningStrategy;
    workloadHours: number;
    status: SaStatus;
    msepAuditReport?: MsepAuditReport | null;
  } | null;
}

export interface GenerationBatch {
  id: string;
  title: string;
  status: BatchStatus;
  totalItems: number;
  completedItems: number;
  failedItems: number;
  createdAt: string;
  createdBy?: { id: string; name: string; role?: Role; email?: string };
  items?: BatchItem[];
}

export const STRATEGY_LABELS: Record<LearningStrategy, string> = {
  SITUACAO_PROBLEMA: 'Situação-Problema',
  ESTUDO_DE_CASO: 'Estudo de Caso',
  PROJETO_INTEGRADOR: 'Projeto Integrador',
  PESQUISA_APLICADA: 'Pesquisa Aplicada',
};

export const STATUS_LABELS: Record<SaStatus, string> = {
  RASCUNHO: 'Rascunho',
  EM_VALIDACAO: 'Em Validação',
  AJUSTE_SOLICITADO: 'Ajuste Solicitado',
  APROVADA: 'Aprovada',
};

export const BATCH_STATUS_LABELS: Record<BatchStatus, string> = {
  PENDENTE: 'Pendente',
  PROCESSANDO: 'Processando',
  CONCLUIDO: 'Concluído',
  CONCLUIDO_COM_ERROS: 'Concluído c/ Erros',
  ERRO: 'Erro',
};

export type UserRole = 'ADMIN' | 'COORDENADOR' | 'INSTRUTOR';

export const ROLE_LABELS: Record<UserRole, string> = {
  ADMIN: 'Administrador',
  COORDENADOR: 'Coordenação Pedagógica',
  INSTRUTOR: 'Instrutor Técnico',
};

export interface ManagedUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  active: boolean;
  hasCustomGeminiKey: boolean;
  maskedGeminiKey: string | null;
  createdAt: string;
  updatedAt: string;
  _count?: {
    learningSituations: number;
    createdUnits: number;
  };
}

export interface MyGeminiKeyStatus {
  hasCustomKey: boolean;
  maskedKey: string | null;
  requireUserKey: boolean;
  serverFallbackAvailable: boolean;
}