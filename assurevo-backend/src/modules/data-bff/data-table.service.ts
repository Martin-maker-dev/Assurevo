import { BadRequestException, Injectable } from '@nestjs/common';
import { SupabaseService } from '../../common/supabase/supabase.service';
import { assertColumnName, forEachColumnObject } from './data-bff.validation';
import type { DataDeleteDto } from './dto/data-delete.dto';
import type { DataInsertDto } from './dto/data-insert.dto';
import type { DataSelectDto } from './dto/data-select.dto';
import type { DataUpdateDto } from './dto/data-update.dto';
import type { DataUpsertDto } from './dto/data-upsert.dto';

const OR_FILTER = /^[a-zA-Z0-9_.,:*\s()\-='<>]+$/;

@Injectable()
export class DataTableService {
  constructor(private readonly supabase: SupabaseService) {}

  private client(token: string) {
    return this.supabase.fromToken(token);
  }

  assertInsertValues(values: unknown): Record<string, unknown> | Record<string, unknown>[] {
    if (values === null || values === undefined) {
      throw new BadRequestException('insert.values is required');
    }
    if (Array.isArray(values)) {
      if (values.length === 0) {
        throw new BadRequestException('insert.values array must not be empty');
      }
      for (const row of values) {
        if (typeof row !== 'object' || row === null || Array.isArray(row)) {
          throw new BadRequestException('insert.values must be objects');
        }
      }
      return values as Record<string, unknown>[];
    }
    if (typeof values !== 'object') {
      throw new BadRequestException('insert.values must be an object or array');
    }
    return values as Record<string, unknown>;
  }

  async select(dto: DataSelectDto, accessToken: string) {
    const client = this.client(accessToken);
    const opts =
      dto.count === 'exact' && dto.head
        ? ({ count: 'exact' as const, head: true as const })
        : dto.count === 'exact'
          ? ({ count: 'exact' as const })
          : undefined;

    let q: any = client.from(dto.table).select(dto.select, opts);

    forEachColumnObject(dto.eq, (k, v) => {
      q = q.eq(k, v as never);
    });

    if (dto.in) {
      for (const k of Object.keys(dto.in)) {
        assertColumnName(k);
        const arr = dto.in[k];
        if (!Array.isArray(arr)) {
          throw new BadRequestException(`in.${k} must be an array`);
        }
        q = q.in(k, arr);
      }
    }

    forEachColumnObject(dto.gte, (k, v) => {
      q = q.gte(k, v as never);
    });
    forEachColumnObject(dto.lte, (k, v) => {
      q = q.lte(k, v as never);
    });
    forEachColumnObject(dto.gt, (k, v) => {
      q = q.gt(k, v as never);
    });
    forEachColumnObject(dto.lt, (k, v) => {
      q = q.lt(k, v as never);
    });
    forEachColumnObject(dto.ilike, (k, v) => {
      q = q.ilike(k, String(v));
    });

    if (dto.or !== undefined) {
      if (!OR_FILTER.test(dto.or)) {
        throw new BadRequestException('Invalid or() filter');
      }
      q = q.or(dto.or);
    }

    if (dto.order) {
      assertColumnName(dto.order.column);
      q = q.order(dto.order.column, {
        ascending: dto.order.ascending ?? true,
      });
    }

    if (dto.offset !== undefined) {
      const lim = dto.limit ?? 1000;
      q = q.range(dto.offset, dto.offset + lim - 1);
    } else if (dto.limit !== undefined) {
      q = q.limit(dto.limit);
    }

    if (dto.single) {
      const { data, error, count } = await q.single();
      if (error) {
        throw new BadRequestException(error.message);
      }
      return { data, count: count ?? null };
    }
    if (dto.maybeSingle) {
      const { data, error, count } = await q.maybeSingle();
      if (error) {
        throw new BadRequestException(error.message);
      }
      return { data, count: count ?? null };
    }

    const { data, error, count } = await q;
    if (error) {
      throw new BadRequestException(error.message);
    }
    return { data, count: count ?? null };
  }

  async insert(dto: DataInsertDto, accessToken: string) {
    const vals = this.assertInsertValues(dto.values);
    let q: any = this.client(accessToken).from(dto.table).insert(vals as never);
    if (dto.returning) {
      q = q.select(dto.returning);
    }
    if (dto.single) {
      const { data, error } = await q.single();
      if (error) {
        throw new BadRequestException(error.message);
      }
      return { data };
    }
    const { data, error } = await q;
    if (error) {
      throw new BadRequestException(error.message);
    }
    return { data };
  }

  async update(dto: DataUpdateDto, accessToken: string) {
    if (!dto.eq || Object.keys(dto.eq).length === 0) {
      throw new BadRequestException('update.eq must not be empty');
    }
    let q: any = this.client(accessToken).from(dto.table).update(dto.values as never);
    forEachColumnObject(dto.eq, (k, v) => {
      q = q.eq(k, v as never);
    });
    if (dto.returning) {
      q = q.select(dto.returning);
    }
    if (dto.single) {
      const { data, error } = await q.single();
      if (error) {
        throw new BadRequestException(error.message);
      }
      return { data };
    }
    const { data, error } = await q;
    if (error) {
      throw new BadRequestException(error.message);
    }
    return { data };
  }

  async remove(dto: DataDeleteDto, accessToken: string) {
    if (!dto.eq || Object.keys(dto.eq).length === 0) {
      throw new BadRequestException('delete.eq must not be empty');
    }
    let q: any = this.client(accessToken).from(dto.table).delete();
    forEachColumnObject(dto.eq, (k, v) => {
      q = q.eq(k, v as never);
    });
    const { data, error } = await q;
    if (error) {
      throw new BadRequestException(error.message);
    }
    return { data };
  }

  async upsert(dto: DataUpsertDto, accessToken: string) {
    const vals = this.assertInsertValues(dto.values);
    let q: any = this.client(accessToken)
      .from(dto.table)
      .upsert(vals as never, dto.onConflict ? { onConflict: dto.onConflict } : undefined);
    if (dto.returning) {
      q = q.select(dto.returning);
    }
    if (dto.single) {
      const { data, error } = await q.single();
      if (error) {
        throw new BadRequestException(error.message);
      }
      return { data };
    }
    if (dto.maybeSingle) {
      const { data, error } = await q.maybeSingle();
      if (error) {
        throw new BadRequestException(error.message);
      }
      return { data };
    }
    const { data, error } = await q;
    if (error) {
      throw new BadRequestException(error.message);
    }
    return { data };
  }
}
