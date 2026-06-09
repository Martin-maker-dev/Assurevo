import { Module } from '@nestjs/common';
import { SupabaseModule } from '../../common/supabase/supabase.module';
import { DataTableController } from './data-table.controller';
import { DataTableService } from './data-table.service';
import { StorageBffController } from './storage-bff.controller';

@Module({
  imports: [SupabaseModule],
  controllers: [DataTableController, StorageBffController],
  providers: [DataTableService],
})
export class DataBffModule {}
