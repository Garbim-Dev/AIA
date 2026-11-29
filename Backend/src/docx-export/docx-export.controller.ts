import { Controller, Get, Param, Res, UseGuards } from '@nestjs/common';
import type { Response } from 'express';
import { DocxExportService } from './docx-export.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

@UseGuards(JwtAuthGuard)
@Controller('docx-export')
export class DocxExportController {
  constructor(private readonly service: DocxExportService) {}

  @Get('sa/:id')
  async exportSingleSa(@Param('id') id: string, @Res() res: Response) {
    const { buffer, filename } = await this.service.generateSaDocxBuffer(id);
    res.set({
      'Content-Type':
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Content-Length': buffer.length,
    });
    res.send(buffer);
  }

  @Get('sa/:id/student-case')
  async exportStudentCase(@Param('id') id: string, @Res() res: Response) {
    const { buffer, filename } =
      await this.service.generateStudentCaseDocxBuffer(id);
    res.set({
      'Content-Type':
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Content-Length': buffer.length,
    });
    res.send(buffer);
  }

  @Get('batch/:batchId')
  async exportBatchZip(
    @Param('batchId') batchId: string,
    @Res() res: Response,
  ) {
    const { buffer, filename } =
      await this.service.generateBatchZipBuffer(batchId);
    res.set({
      'Content-Type': 'application/zip',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Content-Length': buffer.length,
    });
    res.send(buffer);
  }
}