import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { Role, SaStatus } from '@prisma/client';
import { LearningSituationsService } from './learning-situations.service';
import { ExtractUnitDto } from './dto/extract-unit.dto';
import { GenerateSaDto } from './dto/generate-sa.dto';
import { UpdateSaDto } from './dto/update-sa.dto';
import { ReviewSaDto } from './dto/review-sa.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { AuthUser, CurrentUser } from '../auth/decorators/current-user.decorator';

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('learning-situations')
export class LearningSituationsController {
  constructor(private readonly service: LearningSituationsService) {}

  // Agente 1: Extrai dados estruturados de um plano de aula/ementa colado
  @Post('extract-unit')
  extractUnit(@Body() dto: ExtractUnitDto) {
    return this.service.extractUnitFromText(dto.rawPlanText);
  }

  // Agente 2: Sugere como dividir a carga horária da UC entre as 4 estratégias
  @Post('recommend-plan/:unitId')
  recommendPlan(@Param('unitId') unitId: string) {
    return this.service.recommendPlanForUnit(unitId);
  }

  // Agentes 3 + 4: Gera uma SA completa, audita pela MSEP e salva no db_aia
  @Post('generate')
  generate(@Body() dto: GenerateSaDto, @CurrentUser() user: AuthUser) {
    return this.service.generateAndSave(dto, user.userId);
  }

  @Get()
  findAll(
    @Query('unitId') unitId?: string,
    @Query('status') status?: SaStatus,
  ) {
    return this.service.findAll({ unitId, status });
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.service.findOne(id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdateSaDto) {
    return this.service.update(id, dto);
  }

  // Instrutor submete para validação da Coordenação Pedagógica
  @Patch(':id/submit')
  submitForValidation(@Param('id') id: string) {
    return this.service.submitForValidation(id);
  }

  // Coordenação Técnica/Pedagógica aprova ou solicita ajuste
  @Roles(Role.ADMIN, Role.COORDENADOR)
  @Patch(':id/review')
  review(
    @Param('id') id: string,
    @Body() dto: ReviewSaDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.service.reviewByCoordinator(id, dto, user.userId);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.service.remove(id);
  }

  @Post(':id/generate-case-dossier')
  generateCaseDossier(@Param('id') id: string) {
    return this.service.generateCaseStudyDossierForExisting(id);
  }
}