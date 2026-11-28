import { IsString, MinLength } from 'class-validator';

export class ExtractUnitDto {
  @IsString()
  @MinLength(30)
  rawPlanText: string;
}