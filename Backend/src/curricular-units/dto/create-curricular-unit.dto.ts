import {
  IsArray,
  IsInt,
  IsOptional,
  IsString,
  Min,
  MinLength,
} from 'class-validator';

export class CreateCurricularUnitDto {
  @IsString()
  @MinLength(2)
  courseName: string;

  @IsString()
  @MinLength(2)
  moduleName: string;

  @IsString()
  @MinLength(2)
  unitName: string;

  @IsInt()
  @Min(4)
  totalWorkloadHours: number;

  @IsOptional()
  @IsString()
  generalObjective?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  basicCapabilities?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  technicalCapabilities?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  socioemotionalCapabilities?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  knowledgeItems?: string[];

  @IsOptional()
  @IsString()
  rawPlanText?: string;
}