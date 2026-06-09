import { extractPdfLinesAndColumns, getRawTextFromPdf, renderPdfPagesToBase64 } from "@/lib/pdfExtract";
import {
  getFileKind,
  parseCsvFile,
  parseXlsxFile,
  tryExtractTableFromPdfLines,
  splitDetailAndSummary,
  linesToRows,
  type TableRows,
  type ExtractedData,
  type FileKind,
  type SheetTable,
} from "@/lib/documentTableExtract";
import { apiPost } from "@/lib/apiClient";

const GPT_MODEL = "gpt-4o";
const MAX_TEXT_FOR_GPT = 120000;

/** Normalized border line for DB insert (no id / border_import_id). */
export type BorderLine = {
  policy_number: string | null;
  insured_name: string | null;
  product_code: string | null;
  insurer_name: string | null;
  effect_date: string | null;
  termination_date: string | null;
  gross_premium: number | null;
  gross_commission: number | null;
  commission_rate_pct: number | null;
  line_type: "COMMISSION" | "DE-COMMISSION";
  cancellation_reason: string | null;
  confidence_score: number;
  contract_id: string | null;
  match_level: number | null;
  match_status: "MATCHED" | "UNMATCHED" | "REJECTED";
};

export type ExtractedDataWithBorderLines = ExtractedData & { borderLines: BorderLine[] };

const BORDER_LINES_INSTRUCTION = `3) "borderLines": array of objects — one per detail row in "rows", same order and count as "rows".
Each object MUST use exactly these keys (use null if unknown; numbers as JSON numbers; dates as strings as in the document):
"policy_number","insured_name","product_code","insurer_name","effect_date","termination_date",
"gross_premium","gross_commission","commission_rate_pct",
"line_type" (either "COMMISSION" or "DE-COMMISSION"),
"cancellation_reason" (string or null),
"confidence_score" (number from 0.0 to 1.0 — your confidence this line is correctly mapped and classified).

De-commission ("DE-COMMISSION") when ANY applies: a column like type/nature contains RESIL, ANN, or CANC (as codes);
gross_commission is negative; termination_date is present; or cancellation/motif text contains RENONCIATION, AVOIR, or REGULARISATION (case-insensitive).
Otherwise use "COMMISSION".
If "borderLines" would be empty but "rows" is not, still output one borderLines entry per row.`;

const SYSTEM_TABLE_TEXT = `Extract tabular data from documents (e.g. commission bordereaux).
Return JSON with exactly three keys:
1) "rows": array of objects — ONLY the main detail lines (one object per policy/line). Use the real table column headers as keys; every row must include all keys (use "" if empty).
2) "summary": array of objects — ONLY total/sous-total/récap lines at the end. Each object must contain ONLY non-empty fields (e.g. {"libellé":"Total commissions","montant":"3 247,31"} or use labels that match the document). No long strings of empty keys.
If there is no summary block, use "summary":[].
${BORDER_LINES_INSTRUCTION}
Return ONLY valid JSON, no markdown.`;

const SYSTEM_TABLE_VISION = `Same as text extraction from page images.
Return {"rows":[...detail rows with full headers...],"summary":[...compact total lines only relevant keys...],"borderLines":[...]}.
If no summary, "summary":[].
${BORDER_LINES_INSTRUCTION}
Return ONLY valid JSON, no markdown.`;

const SYSTEM_TABLE_XML = `Extract from XML into {"rows":[...detail...],"summary":[...totals if any...],"borderLines":[...]}.
Summary entries: only non-empty keys per line.
${BORDER_LINES_INSTRUCTION}
Return ONLY valid JSON, no markdown.`;

function normalizeGptRow(row: unknown): Record<string, string> {
  if (row === null || typeof row !== "object" || Array.isArray(row)) return {};
  const o: Record<string, string> = {};
  for (const [k, v] of Object.entries(row as Record<string, unknown>)) {
    o[String(k)] = v == null ? "" : String(v);
  }
  return o;
}

function appendObjectRows(target: TableRows, arr: unknown): void {
  if (!Array.isArray(arr)) return;
  for (const row of arr) {
    const o = normalizeGptRow(row);
    if (Object.keys(o).length > 0) target.push(o);
  }
}

/** GPT often returns spreadsheet-like `rows`: [ ["N°","Nom",...], ["1","A",...], ... ] — arrays were previously dropped. */
function appendMixedRows(target: TableRows, arr: unknown): void {
  if (!Array.isArray(arr) || arr.length === 0) return;
  const first = arr[0];
  if (Array.isArray(first)) {
    const matrix = arr as unknown[][];
    if (matrix.length < 2) return;
    const headerCells = matrix[0].map((c) => (c == null ? "" : String(c).trim()));
    const dataRows = matrix
      .slice(1)
      .map((row) => {
        const r = (row as unknown[]).map((c) => (c == null ? "" : String(c).trim()));
        const copy = [...r];
        while (copy.length < headerCells.length) copy.push("");
        return copy.slice(0, headerCells.length);
      })
      .filter((r) => r.some((c) => c !== ""));
    if (dataRows.length === 0) return;
    target.push(...linesToRows(headerCells, dataRows));
    return;
  }
  for (const row of arr) {
    const o = normalizeGptRow(row);
    if (Object.keys(o).length > 0) target.push(o);
  }
}

function getArrayByKeysCaseInsensitive(obj: Record<string, unknown>, keys: string[]): unknown[] | null {
  const lowerToValue = new Map<string, unknown>();
  for (const [k, v] of Object.entries(obj)) {
    lowerToValue.set(k.toLowerCase().trim(), v);
  }
  for (const want of keys) {
    const v = lowerToValue.get(want.toLowerCase());
    if (Array.isArray(v) && v.length > 0) return v;
  }
  return null;
}

const WRAPPER_KEYS = ["result", "extraction", "output", "parsed", "document", "body", "payload", "response"];

function eachNestedRecord(root: Record<string, unknown>): Record<string, unknown>[] {
  const out: Record<string, unknown>[] = [root];
  for (const w of WRAPPER_KEYS) {
    const v = root[w];
    if (v && typeof v === "object" && !Array.isArray(v)) out.push(v as Record<string, unknown>);
  }
  const data = root.data;
  if (data && typeof data === "object" && !Array.isArray(data)) out.push(data as Record<string, unknown>);
  return out;
}

const TABLE_ROW_KEYS = [
  "rows",
  "lignes",
  "line_items",
  "lineItems",
  "details",
  "detail",
  "records",
  "items",
  "table",
  "policies",
  "lines",
];

/** GPT may use alternate keys / nesting; wide bordereau rows must not be misclassified by split heuristics. */
function collectGptDetailArrays(parsed: Record<string, unknown>): unknown[] {
  for (const obj of eachNestedRecord(parsed)) {
    const found = getArrayByKeysCaseInsensitive(obj, [...TABLE_ROW_KEYS, "data"]);
    if (found) return found;
  }
  const fallback = Array.isArray(parsed.rows) ? parsed.rows : [];
  return fallback;
}

const TREE_WALK_MAX = 500;

function scoreTableArray(arr: unknown[]): number {
  if (arr.length === 0) return 0;
  const f = arr[0];
  if (f !== null && typeof f === "object" && !Array.isArray(f)) {
    return arr.length * Math.max(Object.keys(f as object).length, 1);
  }
  if (Array.isArray(f)) {
    return arr.length * Math.max((f as unknown[]).length, 1);
  }
  return 0;
}

/** Last resort: deepest JSON often hides the table under an unknown key. */
function findBestTableArrayInTree(node: unknown): unknown[] | null {
  let best: unknown[] | null = null;
  let bestScore = 0;
  let n = 0;
  const walk = (x: unknown) => {
    if (n++ > TREE_WALK_MAX) return;
    if (Array.isArray(x) && x.length > 0) {
      const sc = scoreTableArray(x);
      if (sc >= 4 && sc > bestScore) {
        bestScore = sc;
        best = x;
      }
      return;
    }
    if (x === null || typeof x !== "object") return;
    for (const v of Object.values(x as Record<string, unknown>)) walk(v);
  };
  walk(node);
  return best;
}

function borderLineToDisplayRow(b: BorderLine): Record<string, string> {
  const s = (x: string | null | undefined) => (x == null ? "" : String(x));
  const n = (x: number | null | undefined) => (x == null || Number.isNaN(x) ? "" : String(x));
  return {
    policy_number: s(b.policy_number),
    insured_name: s(b.insured_name),
    product_code: s(b.product_code),
    insurer_name: s(b.insurer_name),
    effect_date: s(b.effect_date),
    termination_date: s(b.termination_date),
    gross_premium: n(b.gross_premium),
    gross_commission: n(b.gross_commission),
    commission_rate_pct: n(b.commission_rate_pct),
    line_type: b.line_type,
    cancellation_reason: s(b.cancellation_reason),
  };
}

function compactRow(o: Record<string, string>): Record<string, string> {
  return Object.fromEntries(
    Object.entries(o).filter(([_, v]) => v != null && String(v).trim() !== "")
  );
}

function clamp01(n: number): number {
  if (Number.isNaN(n) || !Number.isFinite(n)) return 0;
  return Math.min(1, Math.max(0, n));
}

function parseFlexibleNumber(v: unknown): number | null {
  if (v == null) return null;
  if (typeof v === "number" && Number.isFinite(v)) return v;
  const s = String(v).trim().replace(/\s/g, "");
  if (!s) return null;
  const neg = s.startsWith("-") || s.startsWith("(");
  const cleaned = s.replace(/[()€$]/g, "").replace(/\u00a0/g, "");
  const normalized = cleaned.includes(",") && !cleaned.includes(".")
    ? cleaned.replace(",", ".")
    : cleaned.replace(/,(?=\d{3}\b)/g, "").replace(",", ".");
  const n = Number.parseFloat(normalized.replace(/^\+/, ""));
  if (Number.isNaN(n)) return null;
  return neg && n > 0 ? -n : n;
}

function parseLineType(v: unknown): "COMMISSION" | "DE-COMMISSION" {
  const s = String(v ?? "").toUpperCase().trim();
  if (s.includes("DE-COM") || s === "DE-COMMISSION" || s === "DECOMMISSION") return "DE-COMMISSION";
  if (s === "COMMISSION" || s === "COMM" || s === "") return "COMMISSION";
  return s.includes("DE") ? "DE-COMMISSION" : "COMMISSION";
}

function parseMatchStatus(v: unknown): "MATCHED" | "UNMATCHED" | "REJECTED" {
  const s = String(v ?? "").toUpperCase();
  if (s === "MATCHED" || s === "REJECTED") return s as "MATCHED" | "REJECTED";
  return "UNMATCHED";
}

function parseGptBorderLine(row: unknown): BorderLine | null {
  if (row === null || typeof row !== "object" || Array.isArray(row)) return null;
  const r = row as Record<string, unknown>;
  const str = (k: string) => {
    const v = r[k];
    if (v == null || v === "") return null;
    const t = String(v).trim();
    return t.length ? t : null;
  };
  const numOrNull = (k: string) => parseFlexibleNumber(r[k]);
  const level = r.match_level;
  let matchLevel: number | null = null;
  if (typeof level === "number" && Number.isFinite(level)) {
    const x = Math.round(level);
    if (x >= 1 && x <= 5) matchLevel = x;
  }

  return {
    policy_number: str("policy_number"),
    insured_name: str("insured_name"),
    product_code: str("product_code"),
    insurer_name: str("insurer_name"),
    effect_date: str("effect_date"),
    termination_date: str("termination_date"),
    gross_premium: numOrNull("gross_premium"),
    gross_commission: numOrNull("gross_commission"),
    commission_rate_pct: numOrNull("commission_rate_pct"),
    line_type: parseLineType(r.line_type),
    cancellation_reason: str("cancellation_reason"),
    confidence_score: (() => {
      const c = r.confidence_score;
      if (typeof c === "number" && Number.isFinite(c)) return clamp01(c);
      return clamp01(parseFlexibleNumber(c) ?? 0.5);
    })(),
    contract_id: str("contract_id"),
    match_level: matchLevel,
    match_status: parseMatchStatus(r.match_status),
  };
}

function parseGptBorderLines(arr: unknown): BorderLine[] {
  if (!Array.isArray(arr)) return [];
  const out: BorderLine[] = [];
  for (const item of arr) {
    const bl = parseGptBorderLine(item);
    if (bl) out.push(bl);
  }
  return out;
}

function parseGptTableResponse(content: string): { rows: TableRows; summary: TableRows; borderLines: BorderLine[] } {
  const raw = String(content ?? "").trim();
  if (!raw) {
    throw new Error("Réponse IA vide — vérifiez la clé OpenAI et les logs backend.");
  }
  let parsed: Record<string, unknown>;
  try {
    const cleaned = raw.replace(/^```json\s*/i, "").replace(/\s*```\s*$/i, "").trim();
    const root = JSON.parse(cleaned) as unknown;
    if (Array.isArray(root)) {
      parsed = { rows: root };
    } else if (root && typeof root === "object") {
      parsed = root as Record<string, unknown>;
    } else {
      throw new Error("root not object");
    }
  } catch {
    throw new Error(
      `Réponse IA : JSON invalide ou tronqué. Extrait : ${raw.slice(0, 240)}${raw.length > 240 ? "…" : ""}`
    );
  }

  const borderLinesArray =
    getArrayByKeysCaseInsensitive(parsed, ["borderlines", "border_lines"]) ??
    (Array.isArray(parsed.borderLines) ? parsed.borderLines : undefined) ??
    (Array.isArray(parsed["border_lines"]) ? parsed["border_lines"] : undefined);
  let borderLines = parseGptBorderLines(borderLinesArray);

  const mergedFromRows: TableRows = [];
  appendMixedRows(mergedFromRows, collectGptDetailArrays(parsed));
  if (mergedFromRows.length === 0) {
    const fallback = findBestTableArrayInTree(parsed);
    if (fallback) appendMixedRows(mergedFromRows, fallback);
  }
  if (mergedFromRows.length === 0 && borderLines.length > 0) {
    mergedFromRows.push(...borderLines.map((b) => borderLineToDisplayRow(b)));
  }
  if (mergedFromRows.length === 0 && borderLinesArray && borderLinesArray.length > 0) {
    appendMixedRows(mergedFromRows, borderLinesArray);
  }

  const explicitSummary: TableRows = [];
  const summaryKeys = [
    "summary", "totals", "totalRows", "footerRows", "summaryRows",
    "totaux", "sousTotaux", "subtotals", "recapitulatif",
  ];
  for (const obj of eachNestedRecord(parsed)) {
    for (const key of summaryKeys) {
      const arr = getArrayByKeysCaseInsensitive(obj, [key]);
      if (!arr) continue;
      for (const row of arr) {
        const o = normalizeGptRow(row);
        const c = compactRow(o);
        if (Object.keys(c).length > 0) explicitSummary.push(c);
      }
    }
  }

  let { rows: detail, summary: heuristicSummary } = splitDetailAndSummary(mergedFromRows);
  // Heuristics often mark wide sparse bordereau lines as "summary" and leave detail empty.
  if (detail.length === 0 && mergedFromRows.length > 0) {
    detail = mergedFromRows;
    heuristicSummary = [];
  }
  const summaryMerged = [...explicitSummary, ...heuristicSummary];
  const seen = new Set<string>();
  const summary = summaryMerged.filter((s) => {
    const j = JSON.stringify(s);
    if (seen.has(j)) return false;
    seen.add(j);
    return true;
  });
  if (borderLines.length === 0 && detail.length > 0) {
    borderLines = inferBorderLinesFromRows(detail, 0.62);
  } else if (borderLines.length > 0 && detail.length > 0 && borderLines.length !== detail.length) {
    borderLines = alignBorderLinesToRows(detail, borderLines);
  }

  if (detail.length === 0 && summary.length === 0 && borderLines.length === 0) {
    const keys = Object.keys(parsed).length ? Object.keys(parsed).join(", ") : "—";
    throw new Error(`Réponse GPT : rows, summary et borderLines vides (clés JSON : ${keys})`);
  }
  return { rows: detail, summary, borderLines };
}

/** If GPT returned wrong count, pad with heuristics or trim. */
function alignBorderLinesToRows(rows: TableRows, gpt: BorderLine[]): BorderLine[] {
  if (gpt.length === rows.length) return gpt;
  const inferred = inferBorderLinesFromRows(rows, 0.55);
  if (gpt.length > rows.length) return gpt.slice(0, rows.length);
  const out = [...gpt];
  while (out.length < rows.length) {
    const idx = out.length;
    out.push(inferred[idx] ?? inferred[inferred.length - 1]!);
  }
  return out;
}

function rowKeysLower(row: Record<string, string>): [string, string][] {
  return Object.entries(row).map(([k, v]) => [k.toLowerCase().normalize("NFD").replace(/\p{M}/gu, ""), v]);
}

function findCell(row: Record<string, string>, patterns: RegExp[]): string {
  for (const [k, v] of rowKeysLower(row)) {
    if (patterns.some((p) => p.test(k))) return String(v ?? "").trim();
  }
  return "";
}

function allValuesJoined(row: Record<string, string>): string {
  return Object.values(row)
    .map((v) => String(v ?? "").toUpperCase())
    .join(" | ");
}

function inferDecommission(row: Record<string, string>, grossCommission: number | null): boolean {
  const typeVal = findCell(row, [/^type$/, /type\s*ligne/, /nature/, /code\s*type/, /statut/]);
  const t = `${typeVal} ${allValuesJoined(row)}`;
  if (/\b(RESIL|ANN|CANC)\b/.test(t)) return true;
  if (grossCommission != null && grossCommission < 0) return true;
  const term = findCell(row, [/fin\s*de/, /term(ination)?/, /date\s*fin/, /ech(é|e)ance\s*fin/]);
  if (term.length > 0) return true;
  const reason = findCell(row, [/motif/, /raison/, /annul/, /libell(e|é)/, /comment/]);
  if (/RENONCIATION|AVOIR|REGULARISATION/i.test(reason)) return true;
  if (/RENONCIATION|AVOIR|REGULARISATION/i.test(allValuesJoined(row))) return true;
  return false;
}

function inferBorderLinesFromRows(rows: TableRows, baseConfidence: number): BorderLine[] {
  return rows.map((row) => {
    const policy_number =
      findCell(row, [/police/, /policyn/, /n°?\s*pol/, /contrat/, /num.*contrat/, /policy/]) || null;
    const insured_name =
      findCell(row, [/assur(e|é)/, /souscript/, /client/, /nom/, /insured/]) || null;
    const product_code = findCell(row, [/produit/, /code\s*prod/, /branche/, /product/]) || null;
    const insurer_name =
      findCell(row, [/compagnie/, /assureur/, /insurer/, /organisme/]) || null;
    const effect_date =
      findCell(row, [/effet/, /date\s*effet/, /début/, /debut/, /souscription/]) || null;
    const termination_date =
      findCell(row, [/fin\s*contrat/, /term(ination)?/, /date\s*fin/, /résil/, /resil/]) || null;
    const premStr = findCell(row, [/prime/, /cotisation/, /premium/, /gross.*prem/]);
    const commStr = findCell(row, [/commission/, /^comm$/, /montant.*comm/]);
    const rateStr = findCell(row, [/taux/, /rate/, /%/, /pct/]);
    const gross_premium = parseFlexibleNumber(premStr);
    const gross_commission = parseFlexibleNumber(commStr);
    const commission_rate_pct = parseFlexibleNumber(rateStr);
    const cancellation_reason =
      findCell(row, [/motif/, /raison/, /annul/, /libell/]) || null;

    const isDecom = inferDecommission(row, gross_commission);
    const line_type: "COMMISSION" | "DE-COMMISSION" = isDecom ? "DE-COMMISSION" : "COMMISSION";

    let filled = 0;
    if (policy_number) filled++;
    if (insured_name) filled++;
    if (gross_commission != null) filled++;
    if (gross_premium != null) filled++;
    if (effect_date) filled++;
    let confidence = baseConfidence + filled * 0.03;
    if (filled <= 1) confidence -= 0.08;
    confidence = clamp01(confidence);

    return {
      policy_number,
      insured_name,
      product_code,
      insurer_name,
      effect_date,
      termination_date,
      gross_premium,
      gross_commission,
      commission_rate_pct,
      line_type,
      cancellation_reason,
      confidence_score: confidence,
      contract_id: null,
      match_level: null,
      match_status: "UNMATCHED",
    };
  });
}

function withBorderLines(data: ExtractedData, borderLines: BorderLine[]): ExtractedDataWithBorderLines {
  return { ...data, borderLines };
}

function ensureBorderLinesForExtracted(data: ExtractedData, gptLines: BorderLine[] | null): ExtractedDataWithBorderLines {
  if (gptLines && gptLines.length > 0) {
    if (data.mode === "rows") {
      const aligned =
        gptLines.length === data.rows.length
          ? gptLines
          : alignBorderLinesToRows(data.rows, gptLines);
      return withBorderLines(data, aligned);
    }
    const allRows = data.sheets.flatMap((s) => s.rows);
    const aligned =
      gptLines.length === allRows.length
        ? gptLines
        : alignBorderLinesToRows(allRows, gptLines);
    return withBorderLines(data, aligned);
  }
  if (data.mode === "rows") {
    return withBorderLines(data, inferBorderLinesFromRows(data.rows, 0.65));
  }
  return withBorderLines(
    data,
    data.sheets.flatMap((s) => inferBorderLinesFromRows(s.rows, 0.65))
  );
}

async function openAiTableJson(
  system: string,
  userContent: string
): Promise<{ rows: TableRows; summary: TableRows; borderLines: BorderLine[] }> {
  const { content } = await apiPost<{ content: string }>("/ai/complete", {
    model: GPT_MODEL,
    messages: [{ role: "system", content: system }, { role: "user", content: userContent }],
    temperature: 0.1,
  });
  return parseGptTableResponse(content);
}

async function callGptPdfTableText(rawText: string): Promise<{ rows: TableRows; summary: TableRows; borderLines: BorderLine[] }> {
  return openAiTableJson(
    SYSTEM_TABLE_TEXT,
    `Return JSON with "rows", "summary", and "borderLines" for this document.\n\n${rawText.slice(0, MAX_TEXT_FOR_GPT)}`
  );
}

async function callGptPdfTableVision(images: string[]): Promise<{ rows: TableRows; summary: TableRows; borderLines: BorderLine[] }> {
  const { content } = await apiPost<{ content: string }>("/ai/complete", {
    model: GPT_MODEL,
    messages: [
      { role: "system", content: SYSTEM_TABLE_VISION },
      {
        role: "user",
        content: [
          {
            type: "text",
            text: 'Return JSON {"rows":[full detail rows],"summary":[compact total lines only],"borderLines":[one object per detail row]}',
          },
          ...images.slice(0, 5).map((url) => ({
            type: "image_url",
            image_url: { url },
          })),
        ],
      },
    ],
    temperature: 0.1,
  });
  return parseGptTableResponse(content);
}

async function callGptXmlTable(xml: string): Promise<{ rows: TableRows; summary: TableRows; borderLines: BorderLine[] }> {
  return openAiTableJson(
    SYSTEM_TABLE_XML,
    `Return {"rows":[],"summary":[],"borderLines":[]} as appropriate.\n\n${xml.slice(0, MAX_TEXT_FOR_GPT)}`
  );
}

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result as string);
    r.onerror = () => reject(r.error ?? new Error("Lecture du fichier impossible"));
    r.readAsDataURL(file);
  });
}

/** Raster bordereau (scan/photo) — single image → GPT-4o vision, same as PDF fallback. */
async function processImage(file: File): Promise<ExtractedDataWithBorderLines> {
  const dataUrl = await fileToDataUrl(file);
  const { rows, summary, borderLines } = await callGptPdfTableVision([dataUrl]);
  return ensureBorderLinesForExtracted({ mode: "rows", rows, summary }, borderLines);
}

async function processPdf(file: File): Promise<ExtractedDataWithBorderLines> {
  const { lines } = await extractPdfLinesAndColumns(file);
  const rawRows = tryExtractTableFromPdfLines(lines);

  if (rawRows && rawRows.length > 0) {
    const { rows, summary } = splitDetailAndSummary(rawRows);
    return ensureBorderLinesForExtracted({ mode: "rows", rows, summary }, null);
  }

  const rawText = await getRawTextFromPdf(file);
  if (rawText.trim()) {
    const { rows, summary, borderLines } = await callGptPdfTableText(rawText);
    return ensureBorderLinesForExtracted({ mode: "rows", rows, summary }, borderLines);
  }

  const images = await renderPdfPagesToBase64(file);
  if (images.length === 0) throw new Error("Impossible de rendre le PDF en images");
  const { rows, summary, borderLines } = await callGptPdfTableVision(images);
  return ensureBorderLinesForExtracted({ mode: "rows", rows, summary }, borderLines);
}

/** Extract table data from a document. Throws on error. */
export async function extractTables(file: File, fileKind: FileKind): Promise<ExtractedDataWithBorderLines> {
  const kind = fileKind ?? getFileKind(file);
  if (!kind) throw new Error("Format non pris en charge");

  if (kind === "csv") {
    const r = await parseCsvFile(file);
    if (r.kind === "rows") return ensureBorderLinesForExtracted({ mode: "rows", rows: r.rows, summary: r.summary }, null);
    const sheets: SheetTable[] = r.sheets;
    return ensureBorderLinesForExtracted({ mode: "sheets", sheets }, null);
  }

  if (kind === "xlsx") {
    const r = await parseXlsxFile(file);
    if (r.kind === "sheets") return ensureBorderLinesForExtracted({ mode: "sheets", sheets: r.sheets }, null);
    return ensureBorderLinesForExtracted({ mode: "rows", rows: r.rows, summary: r.summary }, null);
  }

  if (kind === "xml") {
    const xml = await file.text();
    if (!xml.trim()) throw new Error("Fichier XML vide");
    const { rows, summary, borderLines } = await callGptXmlTable(xml);
    return ensureBorderLinesForExtracted({ mode: "rows", rows, summary }, borderLines);
  }

  if (kind === "image") {
    return processImage(file);
  }

  if (kind === "pdf") {
    return processPdf(file);
  }

  throw new Error("Format non pris en charge");
}
