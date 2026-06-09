import { IsIn, IsObject } from 'class-validator';
import { ALLOWED_TABLES } from '../allowed-tables';

export class DataDeleteDto {
  @IsIn([...ALLOWED_TABLES])
  table!: string;

  @IsObject()
  eq!: Record<string, unknown>;
}
