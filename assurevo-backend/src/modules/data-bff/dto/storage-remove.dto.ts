import { ArrayMinSize, IsArray, IsIn, IsString } from 'class-validator';
import { ALLOWED_STORAGE_BUCKETS } from '../allowed-tables';

export class StorageRemoveDto {
  @IsIn([...ALLOWED_STORAGE_BUCKETS])
  bucket!: string;

  @IsArray()
  @ArrayMinSize(1)
  @IsString({ each: true })
  paths!: string[];
}
