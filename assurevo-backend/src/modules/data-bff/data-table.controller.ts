import { Body, Controller, Post, Req } from '@nestjs/common';
import type { Request } from 'express';
import { DataTableService } from './data-table.service';
import { DataDeleteDto } from './dto/data-delete.dto';
import { DataInsertDto } from './dto/data-insert.dto';
import { DataSelectDto } from './dto/data-select.dto';
import { DataUpdateDto } from './dto/data-update.dto';
import { DataUpsertDto } from './dto/data-upsert.dto';

@Controller('data')
export class DataTableController {
  constructor(private readonly dataTable: DataTableService) {}

  @Post('select')
  select(@Body() dto: DataSelectDto, @Req() req: Request & { accessToken: string }) {
    return this.dataTable.select(dto, req.accessToken);
  }

  @Post('insert')
  insert(@Body() dto: DataInsertDto, @Req() req: Request & { accessToken: string }) {
    return this.dataTable.insert(dto, req.accessToken);
  }

  @Post('update')
  update(@Body() dto: DataUpdateDto, @Req() req: Request & { accessToken: string }) {
    return this.dataTable.update(dto, req.accessToken);
  }

  @Post('remove')
  remove(@Body() dto: DataDeleteDto, @Req() req: Request & { accessToken: string }) {
    return this.dataTable.remove(dto, req.accessToken);
  }

  @Post('upsert')
  upsert(@Body() dto: DataUpsertDto, @Req() req: Request & { accessToken: string }) {
    return this.dataTable.upsert(dto, req.accessToken);
  }
}
