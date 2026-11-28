import { Module } from '@nestjs/common';
import { AiAgentsModule } from '../ai-agents/ai-agents.module';
import { LearningSituationsController } from './learning-situations.controller';
import { LearningSituationsService } from './learning-situations.service';

@Module({
  imports: [AiAgentsModule],
  controllers: [LearningSituationsController],
  providers: [LearningSituationsService],
  exports: [LearningSituationsService],
})
export class LearningSituationsModule {}