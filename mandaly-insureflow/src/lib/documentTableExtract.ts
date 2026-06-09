import Papa from "papaparse";
import * as XLSX from "xlsx";

export type TableRows = Record<string, string>[];

export type SheetTable = { name: string; rows: TableRows; summary: TableRows };

/** UI + DB payload shape after extraction */
export type ExtractedData =
  | { mode: "rows"; rows: TableRows; summary: TableRows }
  | { mode: "sheets"; sheets: SheetTable[] };

export type ExtractResult =
  | { kind: "rows"; rows: TableRows; summary: TableRows }
  | { kind: "sheets"; sheets: SheetTable[] };

/**
 * Rows that are mostly empty (totals / sous-totaux) → compact objects in summary.
 * Detail rows keep full column keys.
 */
export function splitDetailAndSummary(rows: TableRows): { rows: TableRows; summary: TableRows } {
  if (rows.length === 0) return { rows: [], summary: [] };
  const detail: TableRows = [];
  const summary: TableRows = [];
  for (const row of rows) {
    const keys = Object.keys(row);
    const n = keys.length || 1;
    const filled = keys.filter((k) => row[k] != null && String(row[k]).trim() !== "").length;
    const ratio = filled / n;
    const k0 = keys[0] ?? "";
    const k1 = keys[1] ?? "";
    const leadingPairEmpty =
      keys.length >= 3 && !String(row[k0] ?? "").trim() && !String(row[k1] ?? "").trim();
    const isSummary =
      filled >= 1 &&
      ((leadingPairEmpty && filled <= 8) || (n >= 6 && ratio < 0.34 && filled <= 4));
    if (isSummary) {
      const compact: Record<string, string> = {};
      for (const k of keys) {
        const v = row[k];
        if (v != null && String(v).trim() !== "") compact[k] = String(v).trim();
      }
      if (Object.keys(compact).length > 0) summary.push(compact);
    } else {
      detail.push(row);
    }
  }
  return { rows: detail, summary };
}

const MAX_XLSX_ROWS_PER_SHEET = 5000;

/** Ensure unique JSON keys for duplicate headers: Col, Col_2, Col_3 */
export function dedupeHeaderKeys(headers: string[]): string[] {
  const seen = new Map<string, number>();
  return headers.map((h, i) => {
    const base = (h ?? "").trim() || `Colonne_${i + 1}`;
    const n = seen.get(base) ?? 0;
    seen.set(base, n + 1);
    return n === 0 ? base : `${base}_${n + 1}`;
  });
}

export function linesToRows(headerCells: string[], dataRows: string[][]): TableRows {
  const keys = dedupeHeaderKeys(headerCells);
  const w = keys.length;
  const out: TableRows = [];
  for (const row of dataRows) {
    const obj: Record<string, string> = {};
    for (let c = 0; c < w; c++) {
      const v = row[c];
      obj[keys[c]] = v == null ? "" : String(v).trim();
    }
    if (Object.values(obj).some((v) => v.length > 0)) out.push(obj);
  }
  return out;
}

function cellToString(v: unknown): string {
  if (v == null) return "";
  if (typeof v === "number" && Number.isFinite(v)) return String(v);
  if (v instanceof Date) return v.toISOString();
  return String(v).trim();
}

export async function parseCsvFile(file: File): Promise<ExtractResult> {
  const text = await file.text();
  const parsed = Papa.parse<string[]>(text, {
    skipEmptyLines: "greedy",
  });
  if (parsed.errors.length > 0 && !parsed.data.length) {
    throw new Error(parsed.errors[0]?.message ?? "CSV invalide");
  }
  const csvLines = parsed.data.filter((r) => r.some((c) => String(c).trim() !== ""));
  if (csvLines.length < 2) {
    throw new Error("Le CSV doit contenir au moins une ligne d'en-tête et une ligne de données");
  }
  const headerCells = csvLines[0].map((c) => String(c));
  const dataRows = csvLines.slice(1).map((r) => {
    const arr = [...r];
    while (arr.length < headerCells.length) arr.push("");
    return arr.slice(0, headerCells.length);
  });
  const all = linesToRows(headerCells, dataRows);
  const { rows, summary } = splitDetailAndSummary(all);
  return { kind: "rows", rows, summary };
}

export async function parseXlsxFile(file: File): Promise<ExtractResult> {
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: "array", cellDates: true });
  const sheets: SheetTable[] = [];

  for (const name of wb.SheetNames) {
    const ws = wb.Sheets[name];
    if (!ws) continue;
    const json = XLSX.utils.sheet_to_json<unknown[]>(ws, {
      header: 1,
      defval: "",
      raw: false,
    }) as unknown[][];
    if (!json.length) {
      sheets.push({ name, rows: [], summary: [] });
      continue;
    }
    const headerRow = (json[0] as unknown[]).map(cellToString);
    const data = json
      .slice(1, 1 + MAX_XLSX_ROWS_PER_SHEET)
      .map((row) => {
        const arr = (row as unknown[]).map(cellToString);
        const copy = [...arr];
        while (copy.length < headerRow.length) copy.push("");
        return copy.slice(0, headerRow.length);
      })
      .filter((r) => r.some((c) => c !== ""));
    const all = linesToRows(headerRow, data);
    const { rows, summary } = splitDetailAndSummary(all);
    sheets.push({ name, rows, summary });
  }

  if (sheets.length === 0) {
    throw new Error("Aucune feuille dans le classeur");
  }
  return { kind: "sheets", sheets };
}

export type LineRun = { start: number; end: number; cols: number };

/** All maximal runs: same column count per line, cols >= 2, at least header + 1 data row. */
export function findPdfTableRuns(lines: string[][]): LineRun[] {
  const runs: LineRun[] = [];
  let i = 0;
  const n = lines.length;
  while (i < n) {
    const col = lines[i].length;
    if (col < 2) {
      i++;
      continue;
    }
    let j = i + 1;
    while (j < n && lines[j].length === col) j++;
    const runLen = j - i;
    if (runLen >= 2) runs.push({ start: i, end: j, cols: col });
    i = j;
  }
  return runs;
}

/**
 * Main table (longest run with >=3 lines) plus trailing blocks (totals, sous-totaux)
 * that use a different column count — merged into one rows array.
 */
export function tryExtractTableFromPdfLines(lines: string[][]): TableRows | null {
  const runs = findPdfTableRuns(lines);
  if (runs.length === 0) return null;

  const mainCandidates = runs.filter((r) => r.end - r.start >= 3);
  const primary =
    mainCandidates.length > 0
      ? mainCandidates.reduce((a, b) => (b.end - b.start > a.end - a.start ? b : a))
      : runs.reduce((a, b) => (b.end - b.start > a.end - a.start ? b : a));

  const out: TableRows = [];
  const slice0 = lines.slice(primary.start, primary.end);
  out.push(...linesToRows(slice0[0], slice0.slice(1)));

  const trailing = runs
    .filter((r) => r.start >= primary.end && (r.start !== primary.start || r.end !== primary.end))
    .sort((a, b) => a.start - b.start);

  for (const r of trailing) {
    const slice = lines.slice(r.start, r.end);
    out.push(...linesToRows(slice[0], slice.slice(1)));
  }

  return out.length > 0 ? out : null;
}

export type FileKind = "pdf" | "csv" | "xlsx" | "xml" | "image";

export function getFileKind(file: File): FileKind | null {
  const name = file.name.toLowerCase();
  const mime = file.type.toLowerCase();
  if (name.endsWith(".pdf") || mime === "application/pdf") return "pdf";
  if (name.endsWith(".csv") || mime === "text/csv" || mime === "application/csv") return "csv";
  if (
    name.endsWith(".xlsx") ||
    mime === "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
  ) {
    return "xlsx";
  }
  if ((name.endsWith(".xls") && !name.endsWith(".xlsx")) || mime === "application/vnd.ms-excel") {
    return "xlsx";
  }
  if (name.endsWith(".xml") || mime === "application/xml" || mime === "text/xml") return "xml";
  if (
    name.endsWith(".png") ||
    name.endsWith(".jpg") ||
    name.endsWith(".jpeg") ||
    name.endsWith(".webp") ||
    name.endsWith(".heic") ||
    name.endsWith(".heif") ||
    name.endsWith(".gif") ||
    name.endsWith(".bmp") ||
    name.endsWith(".tif") ||
    name.endsWith(".tiff") ||
    mime.startsWith("image/")
  ) {
    return "image";
  }
  return null;
}
