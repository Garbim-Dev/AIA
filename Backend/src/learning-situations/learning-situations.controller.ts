import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Role, SaStatus } from '@prisma/client';
import { LearningSituationsService } from './learning-situations.service';
import { ExtractUnitDto } from './dto/extract-unit.dto';
import { ExtractCoursePlanUnitDto } from './dto/course-plan-import.dto';
import { GenerateSaDto } from './dto/generate-sa.dto';
import { UpdateSaDto } from './dto/update-sa.dto';
import { ReviewSaDto } from './dto/review-sa.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import {
  AuthUser,
  CurrentUser,
} from '../auth/decorators/current-user.decorator';

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('learning-situations')
export class LearningSituationsController {
  constructor(private readonly service: LearningSituationsService) {}

  // Agente 1: Extrai dados estruturados de um plano de aula/ementa colado
  @Post('extract-unit')
  extractUnit(@Body() dto: ExtractUnitDto) {
    return this.service.extractUnitFromText(dto.rawPlanText);
  }

  // Agente 1: Extrai dados estruturados de um arquivo individual (.pdf, .docx, .txt)
  @Post('extract-unit-file')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 10 * 1024 * 1024 }, // Máximo 10 MB
    }),
  )
  extractUnitFromFile(
    @UploadedFile() file: Express.Multer.File,
    @Body('unitHint') unitHint?: string,
  ) {
    return this.service.extractUnitFromFile(file, unitHint);
  }

  // Agente 1B: Etapa 1 do Importador de Plano de Curso Completo (mapeia todas as UCs)
  @Post('course-plan/analyze')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 20 * 1024 * 1024 }, // Máximo 20 MB para Planos de Curso completos
    }),
  )
  analyzeCoursePlan(
    @CurrentUser() user: AuthUser,
    @UploadedFile() file: Express.Multer.File,
  ) {
    return this.service.analyzeCoursePlanFile(file, user.userId);
  }

  // Agente 1: Etapa 2 do Importador (extrai os dados completos de cada UC selecionada)
  @Post('course-plan/extract-unit')
  extractCoursePlanUnit(
    @CurrentUser() user: AuthUser,
    @Body() dto: ExtractCoursePlanUnitDto,
  ) {
    return this.service.extractUnitFromCoursePlanSession(dto, user.userId);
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