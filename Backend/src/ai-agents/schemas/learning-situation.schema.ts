import { Type, Schema } from '@google/genai';

// =======================================================
// AGENTE 1: EXTRATOR CURRICULAR
// =======================================================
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

export const EXTRACTED_UNIT_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    courseName: { type: Type.STRING },
    moduleName: { type: Type.STRING },
    unitName: { type: Type.STRING },
    totalWorkloadHours: { type: Type.INTEGER },
    generalObjective: { type: Type.STRING },
    basicCapabilities: { type: Type.ARRAY, items: { type: Type.STRING } },
    technicalCapabilities: { type: Type.ARRAY, items: { type: Type.STRING } },
    socioemotionalCapabilities: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    knowledgeItems: { type: Type.ARRAY, items: { type: Type.STRING } },
  },
  required: [
    'courseName',
    'moduleName',
    'unitName',
    'totalWorkloadHours',
    'generalObjective',
    'basicCapabilities',
    'technicalCapabilities',
    'socioemotionalCapabilities',
    'knowledgeItems',
  ],
};

// =======================================================
// AGENTE 2: ROTEADOR DE ESTRATÉGIAS E CARGA HORÁRIA
// =======================================================
export interface StrategyRecommendationItem {
  order: number;
  suggestedTitle: string;
  strategy:
    | 'SITUACAO_PROBLEMA'
    | 'ESTUDO_DE_CASO'
    | 'PROJETO_INTEGRADOR'
    | 'PESQUISA_APLICADA';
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

export const STRATEGY_ROUTING_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    unitSummary: { type: Type.STRING },
    totalAllocatedHours: { type: Type.INTEGER },
    recommendations: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          order: { type: Type.INTEGER },
          suggestedTitle: { type: Type.STRING },
          strategy: {
            type: Type.STRING,
            enum: [
              'SITUACAO_PROBLEMA',
              'ESTUDO_DE_CASO',
              'PROJETO_INTEGRADOR',
              'PESQUISA_APLICADA',
            ],
          },
          recommendedWorkloadHours: { type: Type.INTEGER },
          horizon: {
            type: Type.STRING,
            enum: ['CURTO_PRAZO_AULAS', 'LONGO_PRAZO_ESTENDIDO'],
          },
          justification: { type: Type.STRING },
          targetCapabilities: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
        },
        required: [
          'order',
          'suggestedTitle',
          'strategy',
          'recommendedWorkloadHours',
          'horizon',
          'justification',
          'targetCapabilities',
        ],
      },
    },
  },
  required: ['unitSummary', 'totalAllocatedHours', 'recommendations'],
};

// =======================================================
// AGENTE 3: REDATOR PEDAGÓGICO (SA COMPLETA)
// =======================================================
export interface GeneratedLearningSituation {
  title: string;
  contextualization: string;
  challenge: string;
  expectedResults: string;
  basicCapabilities: string[];
  technicalCapabilities: string[];
  socioemotionalCapabilities: string[];
  knowledgeItems: string[];
  teachingStrategies: string;
  eadStrategies: string;
  didacticResources: string;
  pedagogicalEnvironments: string;
  evaluationInstruments: string;
  bibliographicReferences: string;
  evaluationCriteriaMatrix: {
    method: 'DICOTOMICO' | 'GRADUAL';
    totalScore: number;
    criteria: Array<{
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
    }>;
  };
  lessonPlanConsolidation: Array<{
    stageLabel: string;
    hours: number;
    capabilities: string[];
    knowledge: string[];
    teachingStrategiesAndActivities: string;
    resourcesAndEnvironments: string;
    criteriaAndInstruments: string;
  }>;
  caseStudyDossier?: CaseStudyDossier | null;
}

export const GENERATED_SA_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    title: { type: Type.STRING },
    contextualization: { type: Type.STRING },
    challenge: { type: Type.STRING },
    expectedResults: { type: Type.STRING },
    basicCapabilities: { type: Type.ARRAY, items: { type: Type.STRING } },
    technicalCapabilities: { type: Type.ARRAY, items: { type: Type.STRING } },
    socioemotionalCapabilities: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    knowledgeItems: { type: Type.ARRAY, items: { type: Type.STRING } },
    teachingStrategies: { type: Type.STRING },
    eadStrategies: { type: Type.STRING },
    didacticResources: { type: Type.STRING },
    pedagogicalEnvironments: { type: Type.STRING },
    evaluationInstruments: { type: Type.STRING },
    bibliographicReferences: { type: Type.STRING },
    evaluationCriteriaMatrix: {
      type: Type.OBJECT,
      properties: {
        method: { type: Type.STRING, enum: ['DICOTOMICO', 'GRADUAL'] },
        totalScore: { type: Type.NUMBER },
        criteria: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              number: { type: Type.INTEGER },
              capabilityRef: { type: Type.STRING },
              type: {
                type: Type.STRING,
                enum: ['PROCESSO_EXECUCAO', 'PRODUTO'],
              },
              description: { type: Type.STRING },
              weight: { type: Type.NUMBER },
              rubrics: {
                type: Type.OBJECT,
                properties: {
                  level1: { type: Type.STRING },
                  level2: { type: Type.STRING },
                  level3: { type: Type.STRING },
                  level4: { type: Type.STRING },
                },
                required: ['level1', 'level2', 'level3', 'level4'],
              },
            },
            required: [
              'number',
              'capabilityRef',
              'type',
              'description',
              'weight',
            ],
          },
        },
      },
      required: ['method', 'totalScore', 'criteria'],
    },
    lessonPlanConsolidation: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          stageLabel: { type: Type.STRING },
          hours: { type: Type.INTEGER },
          capabilities: { type: Type.ARRAY, items: { type: Type.STRING } },
          knowledge: { type: Type.ARRAY, items: { type: Type.STRING } },
          teachingStrategiesAndActivities: { type: Type.STRING },
          resourcesAndEnvironments: { type: Type.STRING },
          criteriaAndInstruments: { type: Type.STRING },
        },
        required: [
          'stageLabel',
          'hours',
          'capabilities',
          'knowledge',
          'teachingStrategiesAndActivities',
          'resourcesAndEnvironments',
          'criteriaAndInstruments',
        ],
      },
    },
  },
  required: [
    'title',
    'contextualization',
    'challenge',
    'expectedResults',
    'basicCapabilities',
    'technicalCapabilities',
    'socioemotionalCapabilities',
    'knowledgeItems',
    'teachingStrategies',
    'eadStrategies',
    'didacticResources',
    'pedagogicalEnvironments',
    'evaluationInstruments',
    'bibliographicReferences',
    'evaluationCriteriaMatrix',
    'lessonPlanConsolidation',
  ],
};

// =======================================================
// AGENTE 3B: ESPECIALISTA EM ESTUDO DE CASO (MSEP)
// =======================================================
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

export const CASE_STUDY_DOSSIER_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    studentBooklet: {
      type: Type.OBJECT,
      properties: {
        caseCode: { type: Type.STRING },
        scenarioHeader: { type: Type.STRING },
        narrative: { type: Type.STRING },
        characters: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              name: { type: Type.STRING },
              role: { type: Type.STRING },
              involvement: { type: Type.STRING },
            },
            required: ['name', 'role', 'involvement'],
          },
        },
        chronology: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              timeOrDate: { type: Type.STRING },
              event: { type: Type.STRING },
            },
            required: ['timeOrDate', 'event'],
          },
        },
        technicalEvidence: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              label: { type: Type.STRING },
              category: { type: Type.STRING },
              valueOrRecord: { type: Type.STRING },
              observation: { type: Type.STRING },
            },
            required: ['label', 'category', 'valueOrRecord', 'observation'],
          },
        },
        guidingQuestions: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
        studentDeliverableInstructions: { type: Type.STRING },
      },
      required: [
        'caseCode',
        'scenarioHeader',
        'narrative',
        'characters',
        'chronology',
        'technicalEvidence',
        'guidingQuestions',
        'studentDeliverableInstructions',
      ],
    },
    teachingNote: {
      type: Type.OBJECT,
      properties: {
        rootCauseAnalysis: { type: Type.STRING },
        normativeAndTechnicalBasis: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
        expectedAnswersByQuestion: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              questionNumber: { type: Type.INTEGER },
              expectedReasoning: { type: Type.STRING },
            },
            required: ['questionNumber', 'expectedReasoning'],
          },
        },
        validDecisionAlternatives: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
        commonStudentPitfalls: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
        plenaryDebriefingScript: { type: Type.STRING },
      },
      required: [
        'rootCauseAnalysis',
        'normativeAndTechnicalBasis',
        'expectedAnswersByQuestion',
        'validDecisionAlternatives',
        'commonStudentPitfalls',
        'plenaryDebriefingScript',
      ],
    },
  },
  required: ['studentBooklet', 'teachingNote'],
};

// =======================================================
// AGENTE 4: AUDITOR MSEP
// =======================================================
export interface MsepAuditReport {
  approved: boolean;
  score: number; // 0 a 100
  workloadMatches: boolean;
  criteriaSumMatches: boolean;
  strategyHorizonAlert: string | null;
  findings: string[];
  correctionInstructions: string[];
}

export const MSEP_AUDIT_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    approved: { type: Type.BOOLEAN },
    score: { type: Type.INTEGER },
    workloadMatches: { type: Type.BOOLEAN },
    criteriaSumMatches: { type: Type.BOOLEAN },
    strategyHorizonAlert: { type: Type.STRING, nullable: true },
    findings: { type: Type.ARRAY, items: { type: Type.STRING } },
    correctionInstructions: { type: Type.ARRAY, items: { type: Type.STRING } },
  },
  required: [
    'approved',
    'score',
    'workloadMatches',
    'criteriaSumMatches',
    'findings',
    'correctionInstructions',
  ],
};

export interface CoursePlanUnitSummary {
  order: number;
  moduleName: string;
  unitName: string;
  totalWorkloadHours: number;
}

export interface CoursePlanIndex {
  courseName: string;
  totalCourseWorkloadHours: number;
  units: CoursePlanUnitSummary[];
}

export const COURSE_PLAN_INDEX_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    courseName: { type: Type.STRING },
    totalCourseWorkloadHours: { type: Type.NUMBER },
    units: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          order: { type: Type.NUMBER },
          moduleName: { type: Type.STRING },
          unitName: { type: Type.STRING },
          totalWorkloadHours: { type: Type.NUMBER },
        },
        required: ['order', 'moduleName', 'unitName', 'totalWorkloadHours'],
      },
    },
  },
  required: ['courseName', 'totalCourseWorkloadHours', 'units'],
};