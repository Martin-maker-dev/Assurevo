import { getUser } from "@/lib/auth";
import { bff, type BffClient } from "@/lib/bff/client";
import type { BorderLine } from "@/lib/extractDocumentTables";
import { runContractMatchingForImport } from "@/lib/runContractMatching";

/**
 * Creates one border_imports row and inserts all border_lines for a completed document extraction.
 */
export async function saveBorderLines(
  documentExtractionId: string,
  fileName: string,
  fileKind: string,
  borderLines: BorderLine[]
): Promise<{ ok: boolean; error?: string; importId?: string }> {
  if (borderLines.length === 0) {
    return { ok: true };
  }

  const user = await getUser();
  if (!user) {
    return { ok: false, error: "Non connecté" };
  }

  const client: BffClient = bff;

  const { data: imp, error: impErr } = await client
    .from("border_imports")
    .insert({
      user_id: user.id,
      document_extraction_id: documentExtractionId,
      file_name: fileName,
      file_kind: fileKind,
      status: "imported",
      line_count: borderLines.length,
    })
    .select("id")
    .single();

  if (impErr || !imp?.id) {
    console.error("[saveBorderLines] border_imports insert", impErr);
    return { ok: false, error: impErr?.message ?? "Insert border_imports failed" };
  }

  const importId = imp.id as string;

  const rows = borderLines.map((bl) => ({
    border_import_id: importId,
    policy_number: bl.policy_number,
    insured_name: bl.insured_name,
    product_code: bl.product_code,
    insurer_name: bl.insurer_name,
    effect_date: bl.effect_date,
    termination_date: bl.termination_date,
    gross_premium: bl.gross_premium,
    gross_commission: bl.gross_commission,
    commission_rate_pct: bl.commission_rate_pct,
    line_type: bl.line_type,
    cancellation_reason: bl.cancellation_reason,
    confidence_score: bl.confidence_score,
    contract_id: bl.contract_id,
    match_level: bl.match_level,
    match_status: bl.match_status,
  }));

  const { error: linesErr } = await client.from("border_lines").insert(rows);

  if (linesErr) {
    console.error("[saveBorderLines] border_lines insert", linesErr);
    return { ok: false, error: linesErr.message, importId };
  }

  const matchRes = await runContractMatchingForImport(importId, user.id);
  if (matchRes.error) {
    console.warn("[saveBorderLines] contract matching:", matchRes.error);
  } else {
    console.log("[saveBorderLines] contract matching:", matchRes);
  }

  return { ok: true, importId };
}

/** Payload for manual correction of a border line (confidence bumped to 1 on save). */
export type BorderLineUpdateInput = {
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
};

/**
 * Persists user edits to a border line. Sets confidence_score to 1 after manual correction.
 */
export async function updateBorderLine(
  id: string,
  input: BorderLineUpdateInput
): Promise<{ ok: boolean; error?: string }> {
  const user = await getUser();
  if (!user) {
    return { ok: false, error: "Non connecté" };
  }

  const lineType: "COMMISSION" | "DE-COMMISSION" =
    input.line_type === "DE-COMMISSION" ? "DE-COMMISSION" : "COMMISSION";

  const client: BffClient = bff;
  const { error } = await client
    .from("border_lines")
    .update({
      policy_number: input.policy_number,
      insured_name: input.insured_name,
      product_code: input.product_code,
      insurer_name: input.insurer_name,
      effect_date: input.effect_date,
      termination_date: input.termination_date,
      gross_premium: input.gross_premium,
      gross_commission: input.gross_commission,
      commission_rate_pct: input.commission_rate_pct,
      line_type: lineType,
      cancellation_reason: input.cancellation_reason,
      confidence_score: 1,
    })
    .eq("id", id);

  if (error) {
    console.error("[updateBorderLine]", error);
    return { ok: false, error: error.message };
  }
  return { ok: true };
}

/**
 * Manual contract link / reject / reset. Does not change confidence_score (AI extraction).
 */
export async function updateBorderLineMatch(
  id: string,
  contractId: string | null,
  matchStatus: "MATCHED" | "UNMATCHED" | "REJECTED"
): Promise<{ ok: boolean; error?: string }> {
  const user = await getUser();
  if (!user) {
    return { ok: false, error: "Non connecté" };
  }

  if (matchStatus === "MATCHED" && !contractId) {
    return { ok: false, error: "Contrat requis pour le statut MATCHED" };
  }

  const client: BffClient = bff;

  const payload: Record<string, unknown> = {
    match_status: matchStatus,
    contract_id: matchStatus === "MATCHED" ? contractId : null,
    match_level: matchStatus === "MATCHED" && contractId ? 1 : null,
  };

  const { error } = await client.from("border_lines").update(payload).eq("id", id);

  if (error) {
    console.error("[updateBorderLineMatch]", error);
    return { ok: false, error: error.message };
  }
  return { ok: true };
}
