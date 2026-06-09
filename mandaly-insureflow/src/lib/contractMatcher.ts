/**
 * Pure contract matching for border_lines (Stage 3).
 * Match confidence (1.0, 0.85, …) is returned for UI only — do not overwrite border_lines.confidence_score (AI extraction).
 */

export type ContractRecord = {
  id: string;
  contract_number: string | null;
  lead_full_name: string;
  product_name: string;
  company_name: string;
  start_date: string | null;
};

export type BorderLineMatchInput = {
  policy_number: string | null;
  insured_name: string | null;
  product_code: string | null;
  insurer_name: string | null;
  effect_date: string | null;
};

export type MatchResult = {
  contract_id: string | null;
  /** 1–4 when matched; null when unmatched */
  match_level: 1 | 2 | 3 | 4 | null;
  match_status: "MATCHED" | "UNMATCHED";
  /** Display / analytics only — not the AI extraction confidence_score column */
  match_confidence: number;
  matched_contract_number: string | null;
  matched_lead_name: string | null;
};

function stripDiacritics(s: string): string {
  return s.normalize("NFD").replace(/\p{M}/gu, "");
}

export function normalizePolicy(s: string | null | undefined): string {
  if (s == null) return "";
  return stripDiacritics(String(s))
    .toLowerCase()
    .replace(/\s+/g, "")
    .trim();
}

function normalizeField(s: string | null | undefined): string {
  if (s == null) return "";
  return stripDiacritics(String(s))
    .toLowerCase()
    .replace(/[_\-./]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeName(s: string | null | undefined): string {
  return normalizeField(s);
}

/** Levenshtein distance (two-row, O(nm)). */
export function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  const m = a.length;
  const n = b.length;
  let v0 = new Array<number>(n + 1);
  let v1 = new Array<number>(n + 1);
  for (let j = 0; j <= n; j++) v0[j] = j;
  for (let i = 0; i < m; i++) {
    v1[0] = i + 1;
    for (let j = 0; j < n; j++) {
      const cost = a[i] === b[j] ? 0 : 1;
      v1[j + 1] = Math.min(v1[j] + 1, v0[j + 1] + 1, v0[j] + cost);
    }
    const t = v0;
    v0 = v1;
    v1 = t;
  }
  return v0[n];
}

/**
 * Token overlap ratio: intersection size / max(token counts).
 * Handles reordering e.g. "DUPONT Jean" vs "Jean Dupont".
 */
export function tokenSetRatio(a: string | null | undefined, b: string | null | undefined): number {
  const na = normalizeName(a);
  const nb = normalizeName(b);
  const ta = new Set(na.split(/\s+/).filter(Boolean));
  const tb = new Set(nb.split(/\s+/).filter(Boolean));
  if (ta.size === 0 && tb.size === 0) return 1;
  if (ta.size === 0 || tb.size === 0) return 0;
  let inter = 0;
  for (const x of ta) {
    if (tb.has(x)) inter++;
  }
  return inter / Math.max(ta.size, tb.size);
}

/** Similarity 0–1 from normalized Levenshtein. */
function stringSimilarity(a: string, b: string): number {
  if (!a && !b) return 1;
  if (!a || !b) return 0;
  if (a === b) return 1;
  const d = levenshtein(a, b);
  const maxLen = Math.max(a.length, b.length);
  return maxLen === 0 ? 1 : 1 - d / maxLen;
}

/**
 * Fuzzy field match for product / insurer (code vs full name).
 */
export function fieldFuzzyMatch(
  extracted: string | null | undefined,
  contractField: string | null | undefined,
  minSimilarity = 0.65
): boolean {
  const e = normalizeField(extracted);
  const c = normalizeField(contractField);
  if (!e || !c) return false;
  if (e === c) return true;
  if (c.includes(e) || e.includes(c)) return true;
  return stringSimilarity(e, c) >= minSimilarity;
}

export function daysApart(d1: Date, d2: Date): number {
  const t1 = Date.UTC(d1.getFullYear(), d1.getMonth(), d1.getDate());
  const t2 = Date.UTC(d2.getFullYear(), d2.getMonth(), d2.getDate());
  return Math.abs(Math.round((t1 - t2) / 86400000));
}

/** Parse effect_date from bordereau text (ISO, DD/MM/YYYY, etc.). */
export function parseBorderEffectDate(s: string | null | undefined): Date | null {
  if (s == null) return null;
  const t = String(s).trim();
  if (!t) return null;
  const iso = Date.parse(t);
  if (!Number.isNaN(iso)) {
    const d = new Date(iso);
    if (!Number.isNaN(d.getTime())) return d;
  }
  const m = t.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{2,4})$/);
  if (m) {
    const day = Number(m[1]);
    const month = Number(m[2]) - 1;
    let year = Number(m[3]);
    if (String(m[3]).length === 2) {
      year += year >= 70 ? 1900 : 2000;
    }
    const d = new Date(year, month, day);
    if (!Number.isNaN(d.getTime())) return d;
  }
  return null;
}

export function parseContractStartDate(s: string | null | undefined): Date | null {
  if (s == null || s === "") return null;
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? null : d;
}

function buildMatch(
  c: ContractRecord,
  level: 1 | 2 | 3 | 4,
  match_confidence: number
): MatchResult {
  return {
    contract_id: c.id,
    match_level: level,
    match_status: "MATCHED",
    match_confidence,
    matched_contract_number: c.contract_number,
    matched_lead_name: c.lead_full_name || null,
  };
}

function unmatched(): MatchResult {
  return {
    contract_id: null,
    match_level: null,
    match_status: "UNMATCHED",
    match_confidence: 0,
    matched_contract_number: null,
    matched_lead_name: null,
  };
}

/** UI label for contract-matching tier (not AI confidence_score). */
export function matchConfidenceFromLevel(level: number | null | undefined): number {
  if (level === 1) return 1;
  if (level === 2) return 0.85;
  if (level === 3) return 0.75;
  if (level === 4) return 0.65;
  return 0;
}

/**
 * 5-level algorithm: first successful level wins.
 * Level 5 (no match) is represented as UNMATCHED with null match_level.
 */
export function matchBorderLine(line: BorderLineMatchInput, contracts: ContractRecord[]): MatchResult {
  if (!contracts.length) return unmatched();

  const policyNorm = normalizePolicy(line.policy_number);

  // L1 — exact policy number
  if (policyNorm) {
    for (const c of contracts) {
      const cn = normalizePolicy(c.contract_number);
      if (cn && cn === policyNorm) {
        return buildMatch(c, 1, 1.0);
      }
    }
  }

  // L2 — fuzzy policy (Levenshtein ≤ 2)
  if (policyNorm) {
    let best: { c: ContractRecord; d: number } | null = null;
    for (const c of contracts) {
      const cn = normalizePolicy(c.contract_number);
      if (!cn) continue;
      const d = levenshtein(policyNorm, cn);
      if (d <= 2 && (!best || d < best.d)) {
        best = { c, d };
      }
    }
    if (best) {
      return buildMatch(best.c, 2, 0.85);
    }
  }

  // L3 — name ≥ 85% + product + insurer
  for (const c of contracts) {
    const nameOk = tokenSetRatio(line.insured_name, c.lead_full_name) >= 0.85;
    const prodOk = fieldFuzzyMatch(line.product_code, c.product_name, 0.65);
    const insOk = fieldFuzzyMatch(line.insurer_name, c.company_name, 0.65);
    if (nameOk && prodOk && insOk) {
      return buildMatch(c, 3, 0.75);
    }
  }

  // L4 — name ≥ 80% + effect within ±30 days of contract start
  const effect = parseBorderEffectDate(line.effect_date);
  for (const c of contracts) {
    const nameOk = tokenSetRatio(line.insured_name, c.lead_full_name) >= 0.8;
    if (!nameOk) continue;
    const start = parseContractStartDate(c.start_date);
    if (!effect || !start) continue;
    if (daysApart(effect, start) <= 30) {
      return buildMatch(c, 4, 0.65);
    }
  }

  return unmatched();
}
