import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './auth/auth.module';
import { CurricularUnitsModule } from './curricular-units/curricular-units.module';
import { AiAgentsModule } from './ai-agents/ai-agents.module';
import { LearningSituationsModule } from './learning-situations/learning-situations.module';
import { DocxExportModule } from './docx-export/docx-export.module';
import { BatchesModule } from './batches/batches.module';
import { UsersModule } from './users/users.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    AuthModule,
    CurricularUnitsModule,
    AiAgentsModule,
    LearningSituationsModule,
    DocxExportModule,
    BatchesModule,
    UsersModule,
  ],
})
export class AppModule {}