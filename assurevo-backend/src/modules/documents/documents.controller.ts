import { Body, Controller, Post, Req } from '@nestjs/common';
import type { Request } from 'express';
import { DocumentsService } from './documents.service';

@Controller('documents')
export class DocumentsController {
  constructor(private readonly documentsService: DocumentsService) {}

  @Post('generate-devoir-conseil')
  generateDevoirConseil(@Body() body: { contractId: string }) {
    return this.documentsService.generateDevoirConseil(body.contractId);
  }

  @Post('send-to-company')
  sendToCompany(@Body() body: any, @Req() req: Request) {
    const userId = (req as any).user?.id;
    return this.documentsService.sendToCompany(body, userId);
  }
}
