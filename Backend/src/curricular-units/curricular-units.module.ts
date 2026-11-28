import { Module } from '@nestjs/common';
import { CurricularUnitsController } from './curricular-units.controller';
import { CurricularUnitsService } from './curricular-units.service';

@Module({
  controllers: [CurricularUnitsController],
  providers: [CurricularUnitsService],
  exports: [CurricularUnitsService],
})
export class CurricularUnitsModule {}