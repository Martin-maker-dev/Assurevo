import { Allow, IsBoolean, IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { ALLOWED_TABLES } from '../allowed-tables';

export class DataInsertDto {
  @IsIn([...ALLOWED_TABLES])
  table!: string;

  /** Single row or bulk insert */
  @Allow()
  values!: Record<string, unknown> | Record<string, unknown>[];

  @IsOptional()
  @IsString()
  @MaxLength(12000)
  returning?: string;

  @IsOptional()
  @IsBoolean()
  single?: boolean;
}
