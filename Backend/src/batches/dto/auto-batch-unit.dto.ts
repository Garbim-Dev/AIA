import { IsEnum, IsOptional, IsString } from 'class-validator';
import { Modality } from '@prisma/client';

export class AutoBatchUnitDto {
  @IsOptional()
  @IsString()
  title?: string;

  @IsOptional()
  @IsEnum(Modality)
  modality?: Modality;

  @IsOptional()
  @IsString()
  classProfile?: string;

  @IsOptional()
  @IsString()
  executionPeriod?: string;
}