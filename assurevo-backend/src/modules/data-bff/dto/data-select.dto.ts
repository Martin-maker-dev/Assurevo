import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { ALLOWED_TABLES } from '../allowed-tables';

class OrderSpecDto {
  @IsString()
  column!: string;

  @IsOptional()
  @IsBoolean()
  ascending?: boolean;
}

export class DataSelectDto {
  @IsIn([...ALLOWED_TABLES])
  table!: string;

  @IsString()
  @MaxLength(12000)
  select!: string;

  @IsOptional()
  @IsObject()
  eq?: Record<string, unknown>;

  @IsOptional()
  @IsObject()
  in?: Record<string, string[]>;

  @IsOptional()
  @IsObject()
  gte?: Record<string, string | number>;

  @IsOptional()
  @IsObject()
  lte?: Record<string, string | number>;

  @IsOptional()
  @IsObject()
  gt?: Record<string, string | number>;

  @IsOptional()
  @IsObject()
  lt?: Record<string, string | number>;

  @IsOptional()
  @IsObject()
  ilike?: Record<string, string>;

  /** PostgREST `.or()` filter string, allowlisted characters only. */
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  or?: string;

  @IsOptional()
  @ValidateNested()
  @Type(() => OrderSpecDto)
  order?: OrderSpecDto;

  @IsOptional()
  @IsInt()
  @Min(0)
  limit?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  offset?: number;

  @IsOptional()
  @IsBoolean()
  single?: boolean;

  @IsOptional()
  @IsBoolean()
  maybeSingle?: boolean;

  @IsOptional()
  @IsIn(['exact'])
  count?: 'exact';

  @IsOptional()
  @IsBoolean()
  head?: boolean;
}
