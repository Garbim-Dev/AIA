import { IsIn, IsOptional, IsString } from 'class-validator';
import { SaStatus } from '@prisma/client';

export class ReviewSaDto {
  @IsIn([SaStatus.APROVADA, SaStatus.AJUSTE_SOLICITADO])
  decision: 'APROVADA' | 'AJUSTE_SOLICITADO';

  @IsOptional()
  @IsString()
  coordinatorNotes?: string;
}