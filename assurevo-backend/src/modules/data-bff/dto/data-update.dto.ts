import { IsBoolean, IsIn, IsObject, IsOptional, IsString, MaxLength } from 'class-validator';
import { ALLOWED_TABLES } from '../allowed-tables';

export class DataUpdateDto {
  @IsIn([...ALLOWED_TABLES])
  table!: string;

  @IsObject()
  values!: Record<string, unknown>;

  @IsObject()
  eq!: Record<string, unknown>;

  @IsOptional()
  @IsString()
  @MaxLength(12000)
  returning?: string;

  @IsOptional()
  @IsBoolean()
  single?: boolean;
}
