import { BadRequestException } from '@nestjs/common';

const COL = /^[a-z][a-z0-9_]*$/;

export function assertColumnName(key: string): void {
  if (!COL.test(key)) {
    throw new BadRequestException(`Invalid column name: ${key}`);
  }
}

export function forEachColumnObject(
  obj: Record<string, unknown> | undefined,
  fn: (key: string, val: unknown) => void,
): void {
  if (!obj) return;
  for (const key of Object.keys(obj)) {
    assertColumnName(key);
    fn(key, obj[key]);
  }
}
