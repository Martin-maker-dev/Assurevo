import { BadRequestException, Body, Controller, Post, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { AuthUser } from '../../common/decorators/current-user.decorator';
import { BordereauService } from './bordereaux.service';

@Controller('bordereaux')
export class BordereauxController {
  constructor(private readonly bordereauService: BordereauService) {}

  @Post('generate-certified')
  generateCertified(
    @CurrentUser() user: AuthUser,
    @Body() body: { bordereauId: string; agentId: string },
  ) {
    return this.bordereauService.generateCertified(user.id, body);
  }

  @Post('send-signature')
  sendSignature(@CurrentUser() user: AuthUser, @Body() body: any) {
    return this.bordereauService.sendSignature(user.id, body);
  }

  /**
   * Parse a CSV or XLS/XLSX insurer bordereau and return structured rows.
   * No DB write — the client persists via BFF after confirming the mapping.
   */
  @Post('upload')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 10 * 1024 * 1024 } }))
  uploadBordereau(
    @UploadedFile() file: Express.Multer.File,
  ) {
    if (!file) throw new BadRequestException('Aucun fichier reçu');
    return this.bordereauService.parseUpload(file.buffer, file.mimetype, file.originalname);
  }
}
