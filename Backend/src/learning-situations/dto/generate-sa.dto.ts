import {
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Min,
} from 'class-validator';
import { LearningStrategy, Modality } from '@prisma/client';

export class GenerateSaDto {
  @IsUUID()
  unitId: string;

  @IsEnum(LearningStrategy)
  strategy: LearningStrategy;

  @IsInt()
  @Min(2)
  workloadHours: number;

  @IsOptional()
  @IsEnum(Modality)
  modality?: Modality;

  @IsOptional()
  @IsString()
  executionPeriod?: string;

  @IsOptional()
  @IsString()
  classProfile?: string;

  @IsOptional()
  @IsString()
  customInstructions?: string;
}