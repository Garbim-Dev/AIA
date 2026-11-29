import {
  IsArray,
  IsEnum,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';
import { LearningStrategy, Modality } from '@prisma/client';

export class UpdateSaDto {
  @IsOptional()
  @IsString()
  title?: string;

  @IsOptional()
  @IsEnum(LearningStrategy)
  strategy?: LearningStrategy;

  @IsOptional()
  @IsInt()
  @Min(2)
  workloadHours?: number;

  @IsOptional()
  @IsString()
  executionPeriod?: string;

  @IsOptional()
  @IsEnum(Modality)
  modality?: Modality;

  @IsOptional()
  @IsString()
  contextualization?: string;

  @IsOptional()
  @IsString()
  challenge?: string;

  @IsOptional()
  @IsString()
  expectedResults?: string;

  @IsOptional()
  @IsArray()
  basicCapabilities?: string[];

  @IsOptional()
  @IsArray()
  technicalCapabilities?: string[];

  @IsOptional()
  @IsArray()
  socioemotionalCapabilities?: string[];

  @IsOptional()
  @IsArray()
  knowledgeItems?: string[];

  @IsOptional()
  @IsString()
  teachingStrategies?: string;

  @IsOptional()
  @IsString()
  eadStrategies?: string;

  @IsOptional()
  @IsString()
  didacticResources?: string;

  @IsOptional()
  @IsString()
  pedagogicalEnvironments?: string;

  @IsOptional()
  @IsString()
  evaluationInstruments?: string;

  @IsOptional()
  @IsString()
  bibliographicReferences?: string;

  @IsOptional()
  @IsObject()
  evaluationCriteriaMatrix?: Record<string, any>;

  @IsOptional()
  @IsArray()
  lessonPlanConsolidation?: any[];

  @IsOptional()
  @IsObject()
  caseStudyDossier?: Record<string, any>;
}