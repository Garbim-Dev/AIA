import { IsNotEmpty, IsNumber, IsString, Min } from 'class-validator';

export class ExtractCoursePlanUnitDto {
  @IsString()
  @IsNotEmpty()
  sessionId: string;

  @IsString()
  @IsNotEmpty()
  courseName: string;

  @IsString()
  @IsNotEmpty()
  moduleName: string;

  @IsString()
  @IsNotEmpty()
  unitName: string;

  @IsNumber()
  @Min(1)
  totalWorkloadHours: number;
}