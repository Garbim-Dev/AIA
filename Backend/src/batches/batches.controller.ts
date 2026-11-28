import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import { BatchesService } from './batches.service';
import { CreateBatchDto } from './dto/create-batch.dto';
import { AutoBatchUnitDto } from './dto/auto-batch-unit.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AuthUser, CurrentUser } from '../auth/decorators/current-user.decorator';

@UseGuards(JwtAuthGuard)
@Controller('batches')
export class BatchesController {
  constructor(private readonly service: BatchesService) {}

  // Cria e dispara um lote customizado (1 ou várias UCs / estratégias)
  @Post()
  create(@Body() dto: CreateBatchDto, @CurrentUser() user: AuthUser) {
    return this.service.createBatch(dto, user.userId);
  }

  // Usa o Agente 2 para planejar a UC inteira e já dispara o lote completo
  @Post('auto-from-unit/:unitId')
  createAutoFromUnit(
    @Param('unitId') unitId: string,
    @Body() dto: AutoBatchUnitDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.service.createAutoBatchFromUnit(unitId, dto, user.userId);
  }

  @Get()
  findAll() {
    return this.service.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.service.findOne(id);
  }

  @Post(':id/retry-failed')
  retryFailed(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.service.retryFailedItems(id, user.userId);
  }
}