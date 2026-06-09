import { apiPost, apiPostFormData } from "@/lib/apiClient";

const supabasePublicBase = (import.meta.env.VITE_SUPABASE_URL as string)?.replace(
  /\/$/,
  "",
);

function err(message: string) {
  return { message };
}

type SBResult<T> = {
  data: T | null;
  error: { message: string } | null;
  count?: number | null;
};

function wrap<T>(p: Promise<{ data: T | null; count?: number | null }>): Promise<SBResult<T>> {
  return p.then(
    (body) => ({
      data: body.data ?? null,
      error: null,
      count: body.count ?? null,
    }),
    (e: Error) => ({
      data: null,
      error: err(e.message),
      count: null,
    }),
  );
}

class BffSelectBuilder implements PromiseLike<SBResult<unknown>> {
  private eqs: Record<string, unknown> = {};
  private ins: Record<string, string[]> = {};
  private gtes: Record<string, string | number> = {};
  private ltes: Record<string, string | number> = {};
  private gts: Record<string, string | number> = {};
  private lts: Record<string, string | number> = {};
  private ilikes: Record<string, string> = {};
  private orStr?: string;
  private orderSpec?: { column: string; ascending?: boolean };
  private limitN?: number;
  private offsetN?: number;
  private singleF = false;
  private maybeSingleF = false;
  private countOpt?: "exact";
  private headF = false;

  constructor(
    private readonly table: string,
    private readonly selectStr: string,
    private readonly selectOpts?: { count?: "exact"; head?: boolean },
  ) {
    if (selectOpts?.count) this.countOpt = selectOpts.count;
    if (selectOpts?.head) this.headF = selectOpts.head;
  }

  eq(column: string, value: unknown) {
    this.eqs[column] = value as string | number | boolean | null;
    return this;
  }

  in(column: string, values: string[]) {
    this.ins[column] = values;
    return this;
  }

  gte(column: string, value: string | number) {
    this.gtes[column] = value;
    return this;
  }

  lte(column: string, value: string | number) {
    this.ltes[column] = value;
    return this;
  }

  gt(column: string, value: string | number) {
    this.gts[column] = value;
    return this;
  }

  lt(column: string, value: string | number) {
    this.lts[column] = value;
    return this;
  }

  ilike(column: string, pattern: string) {
    this.ilikes[column] = pattern;
    return this;
  }

  or(filter: string) {
    this.orStr = filter;
    return this;
  }

  order(column: string, opts?: { ascending?: boolean }) {
    this.orderSpec = { column, ascending: opts?.ascending };
    return this;
  }

  limit(n: number) {
    this.limitN = n;
    return this;
  }

  range(from: number, to: number) {
    this.offsetN = from;
    this.limitN = to - from + 1;
    return this;
  }

  single() {
    this.singleF = true;
    return this;
  }

  maybeSingle() {
    this.maybeSingleF = true;
    return this;
  }

  private payload() {
    return {
      table: this.table,
      select: this.selectStr,
      eq: Object.keys(this.eqs).length ? this.eqs : undefined,
      in: Object.keys(this.ins).length ? this.ins : undefined,
      gte: Object.keys(this.gtes).length ? this.gtes : undefined,
      lte: Object.keys(this.ltes).length ? this.ltes : undefined,
      gt: Object.keys(this.gts).length ? this.gts : undefined,
      lt: Object.keys(this.lts).length ? this.lts : undefined,
      ilike: Object.keys(this.ilikes).length ? this.ilikes : undefined,
      or: this.orStr,
      order: this.orderSpec,
      limit: this.limitN,
      offset: this.offsetN,
      single: this.singleF || undefined,
      maybeSingle: this.maybeSingleF || undefined,
      count: this.countOpt,
      head: this.headF || undefined,
    };
  }

  private run(): Promise<SBResult<unknown>> {
    return wrap(apiPost("/data/select", this.payload()));
  }

  then<TResult1 = SBResult<unknown>, TResult2 = never>(
    onfulfilled?:
      | ((value: SBResult<unknown>) => TResult1 | PromiseLike<TResult1>)
      | null
      | undefined,
    onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null | undefined,
  ): Promise<TResult1 | TResult2> {
    return this.run().then(onfulfilled, onrejected);
  }
}

class BffInsertBuilder implements PromiseLike<SBResult<unknown>> {
  private returning?: string;
  private singleF = false;

  constructor(
    private readonly table: string,
    private readonly values: unknown,
  ) {}

  select(columns: string) {
    this.returning = columns;
    return this;
  }

  single() {
    this.singleF = true;
    return this;
  }

  private run(): Promise<SBResult<unknown>> {
    return wrap(
      apiPost("/data/insert", {
        table: this.table,
        values: this.values,
        returning: this.returning,
        single: this.singleF || undefined,
      }),
    );
  }

  then<TResult1 = SBResult<unknown>, TResult2 = never>(
    onfulfilled?:
      | ((value: SBResult<unknown>) => TResult1 | PromiseLike<TResult1>)
      | null
      | undefined,
    onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null | undefined,
  ): Promise<TResult1 | TResult2> {
    return this.run().then(onfulfilled, onrejected);
  }
}

class BffUpsertBuilder implements PromiseLike<SBResult<unknown>> {
  private returning?: string;
  private singleF = false;
  private maybeSingleF = false;

  constructor(
    private readonly table: string,
    private readonly values: unknown,
    private readonly options?: { onConflict?: string },
  ) {}

  select(columns: string) {
    this.returning = columns;
    return this;
  }

  single() {
    this.singleF = true;
    return this;
  }

  maybeSingle() {
    this.maybeSingleF = true;
    return this;
  }

  private run(): Promise<SBResult<unknown>> {
    return wrap(
      apiPost("/data/upsert", {
        table: this.table,
        values: this.values,
        onConflict: this.options?.onConflict,
        returning: this.returning,
        single: this.singleF || undefined,
        maybeSingle: this.maybeSingleF || undefined,
      }),
    );
  }

  then<TResult1 = SBResult<unknown>, TResult2 = never>(
    onfulfilled?:
      | ((value: SBResult<unknown>) => TResult1 | PromiseLike<TResult1>)
      | null
      | undefined,
    onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null | undefined,
  ): Promise<TResult1 | TResult2> {
    return this.run().then(onfulfilled, onrejected);
  }
}

class BffUpdateBuilder implements PromiseLike<SBResult<unknown>> {
  private eqs: Record<string, unknown> = {};
  private returning?: string;
  private singleF = false;

  constructor(
    private readonly table: string,
    private readonly values: Record<string, unknown>,
  ) {}

  eq(column: string, value: unknown) {
    this.eqs[column] = value as string | number | boolean | null;
    return this;
  }

  select(columns: string) {
    this.returning = columns;
    return this;
  }

  single() {
    this.singleF = true;
    return this;
  }

  private run(): Promise<SBResult<unknown>> {
    return wrap(
      apiPost("/data/update", {
        table: this.table,
        values: this.values,
        eq: this.eqs,
        returning: this.returning,
        single: this.singleF || undefined,
      }),
    );
  }

  then<TResult1 = SBResult<unknown>, TResult2 = never>(
    onfulfilled?:
      | ((value: SBResult<unknown>) => TResult1 | PromiseLike<TResult1>)
      | null
      | undefined,
    onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null | undefined,
  ): Promise<TResult1 | TResult2> {
    return this.run().then(onfulfilled, onrejected);
  }
}

class BffDeleteBuilder implements PromiseLike<SBResult<unknown>> {
  private eqs: Record<string, unknown> = {};

  constructor(private readonly table: string) {}

  eq(column: string, value: unknown) {
    this.eqs[column] = value as string | number | boolean | null;
    return this;
  }

  private run(): Promise<SBResult<unknown>> {
    return wrap(apiPost("/data/remove", { table: this.table, eq: this.eqs }));
  }

  then<TResult1 = SBResult<unknown>, TResult2 = never>(
    onfulfilled?:
      | ((value: SBResult<unknown>) => TResult1 | PromiseLike<TResult1>)
      | null
      | undefined,
    onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null | undefined,
  ): Promise<TResult1 | TResult2> {
    return this.run().then(onfulfilled, onrejected);
  }
}

class BffTableRef {
  constructor(private readonly table: string) {}

  select(columns: string, opts?: { count?: "exact"; head?: boolean }) {
    return new BffSelectBuilder(this.table, columns, opts);
  }

  insert(values: unknown) {
    return new BffInsertBuilder(this.table, values);
  }

  upsert(values: unknown, options?: { onConflict?: string }) {
    return new BffUpsertBuilder(this.table, values, options);
  }

  update(values: Record<string, unknown>) {
    return new BffUpdateBuilder(this.table, values);
  }

  delete() {
    return new BffDeleteBuilder(this.table);
  }
}

class BffStorageBucket {
  constructor(private readonly bucket: string) {}

  async upload(
    path: string,
    file: File | Blob,
    opts?: { upsert?: boolean; contentType?: string },
  ): Promise<{ data: { path: string; fullPath?: string } | null; error: { message: string } | null }> {
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("bucket", this.bucket);
      form.append("path", path);
      form.append("upsert", String(!!opts?.upsert));
      if (opts?.contentType) form.append("contentType", opts.contentType);

      const body = await apiPostFormData<{ data: { path: string } | null }>(
        "/data/storage/upload",
        form,
      );
      return { data: body.data ?? null, error: null };
    } catch (e: unknown) {
      const m = e instanceof Error ? e.message : String(e);
      return { data: null, error: err(m) };
    }
  }

  async remove(paths: string[]): Promise<{ data: unknown; error: { message: string } | null }> {
    try {
      const body = await apiPost("/data/storage/remove", {
        bucket: this.bucket,
        paths,
      });
      return { data: body, error: null };
    } catch (e: unknown) {
      const m = e instanceof Error ? e.message : String(e);
      return { data: null, error: err(m) };
    }
  }

  getPublicUrl(path: string) {
    const pub = `${supabasePublicBase}/storage/v1/object/public/${this.bucket}/${path}`;
    return { data: { publicUrl: pub } };
  }
}

/** Browser data + storage access via Nest `/api/data/*` (RLS via user JWT on the server). */
export const bff = {
  from: (table: string) => new BffTableRef(table),
  storage: {
    from: (bucket: string) => new BffStorageBucket(bucket),
  },
};

export type BffClient = typeof bff;
