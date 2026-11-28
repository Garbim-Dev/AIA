import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { LearningStrategy, Modality } from '@prisma/client';

export class CreateBatchItemDto {
  @IsUUID()
  unitId: string;

  @IsEnum(LearningStrategy)
  requestedStrategy: LearningStrategy;

  @IsInt()
  @Min(2)
  requestedWorkload: number;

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

export class CreateBatchDto {
  @IsString()
  @MinLength(3)
  title: string;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => CreateBatchItemDto)
  items: CreateBatchItemDto[];
}