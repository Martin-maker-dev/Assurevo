import { Allow, IsBoolean, IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { ALLOWED_TABLES } from '../allowed-tables';

export class DataUpsertDto {
  @IsIn([...ALLOWED_TABLES])
  table!: string;

  @Allow()
  values!: Record<string, unknown> | Record<string, unknown>[];

  @IsOptional()
  @IsString()
  @MaxLength(500)
  onConflict?: string;

  @IsOptional()
  @IsString()
  @MaxLength(12000)
  returning?: string;

  @IsOptional()
  @IsBoolean()
  single?: boolean;

  @IsOptional()
  @IsBoolean()
  maybeSingle?: boolean;
}
