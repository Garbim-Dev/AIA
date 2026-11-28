import { Module } from '@nestjs/common';
import { LearningSituationsModule } from '../learning-situations/learning-situations.module';
import { BatchesController } from './batches.controller';
import { BatchesService } from './batches.service';

@Module({
  imports: [LearningSituationsModule],
  controllers: [BatchesController],
  providers: [BatchesService],
  exports: [BatchesService],
})
export class BatchesModule {}