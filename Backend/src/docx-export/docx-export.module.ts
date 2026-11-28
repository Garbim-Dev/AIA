import { Module } from '@nestjs/common';
import { DocxExportController } from './docx-export.controller';
import { DocxExportService } from './docx-export.service';

@Module({
  controllers: [DocxExportController],
  providers: [DocxExportService],
  exports: [DocxExportService],
})
export class DocxExportModule {}