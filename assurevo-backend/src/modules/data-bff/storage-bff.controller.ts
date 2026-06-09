import {
  BadRequestException,
  Body,
  Controller,
  Post,
  Req,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Request } from 'express';
import { SupabaseService } from '../../common/supabase/supabase.service';
import { ALLOWED_STORAGE_BUCKETS } from './allowed-tables';
import { StorageRemoveDto } from './dto/storage-remove.dto';

@Controller('data/storage')
export class StorageBffController {
  constructor(private readonly supabase: SupabaseService) {}

  @Post('upload')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 55 * 1024 * 1024 } }))
  async upload(
    @UploadedFile() file: { buffer: Buffer; mimetype: string } | undefined,
    @Body('bucket') bucket: string,
    @Body('path') objectPath: string,
    @Body('upsert') upsertRaw: string | undefined,
    @Body('contentType') contentType: string | undefined,
    @Req() req: Request & { accessToken: string },
  ) {
    if (!file?.buffer) {
      throw new BadRequestException('file is required');
    }
    if (!bucket || !ALLOWED_STORAGE_BUCKETS.has(bucket)) {
      throw new BadRequestException('Invalid bucket');
    }
    if (!objectPath || objectPath.includes('..') || objectPath.startsWith('/')) {
      throw new BadRequestException('Invalid path');
    }

    const upsert = upsertRaw === 'true' || upsertRaw === '1';
    const client = this.supabase.fromToken(req.accessToken);
    const { data, error } = await client.storage.from(bucket).upload(objectPath, file.buffer, {
      upsert,
      contentType: contentType || file.mimetype || undefined,
    });
    if (error) {
      throw new BadRequestException(error.message);
    }
    return { data };
  }

  @Post('remove')
  async remove(
    @Body() dto: StorageRemoveDto,
    @Req() req: Request & { accessToken: string },
  ) {
    const client = this.supabase.fromToken(req.accessToken);
    const { data, error } = await client.storage.from(dto.bucket).remove(dto.paths);
    if (error) {
      throw new BadRequestException(error.message);
    }
    return { data };
  }
}
