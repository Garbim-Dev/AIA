import { Module } from '@nestjs/common';
import { AiAgentsService } from './ai-agents.service';

@Module({
  providers: [AiAgentsService],
  exports: [AiAgentsService],
})
export class AiAgentsModule {}