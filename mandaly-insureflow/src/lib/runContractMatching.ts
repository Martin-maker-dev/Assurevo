import { supabase } from "@/integrations/supabase/client";
import { bff, type BffClient } from "@/lib/bff/client";
import {
  type BorderLineMatchInput,
  type ContractRecord,
  matchBorderLine,
} from "@/lib/contractMatcher";
import { getVisibleContractOwnerIds } from "@/lib/getVisibleContractOwnerIds";

type BorderLineRow = {
  id: string;
  border_import_id: string;
  policy_number: string | null;
  insured_name: string | null;
  product_code: string | null;
  insurer_name: string | null;
  effect_date: string | null;
  match_status: string;
};

type ContractQueryRow = {
  id: string;
  contract_number: string | null;
  start_date: string | null;
  lead: { first_name: string | null; last_name: string | null } | null;
  product: { name: string | null } | null;
  company: { name: string | null } | null;
};

function toContractRecords(rows: ContractQueryRow[]): ContractRecord[] {
  return rows.map((r) => {
    const fn = r.lead?.first_name?.trim() ?? "";
    const ln = r.lead?.last_name?.trim() ?? "";
    const lead_full_name = [fn, ln].filter(Boolean).join(" ").trim();
    return {
      id: r.id,
      contract_number: r.contract_number,
      lead_full_name,
      product_name: r.product?.name?.trim() ?? "",
      company_name: r.company?.name?.trim() ?? "",
      start_date: r.start_date,
    };
  });
}

function lineToInput(line: BorderLineRow): BorderLineMatchInput {
  return {
    policy_number: line.policy_number,
    insured_name: line.insured_name,
    product_code: line.product_code,
    insurer_name: line.insurer_name,
    effect_date: line.effect_date,
  };
}

/**
 * Runs contract matching for all UNMATCHED lines of a border import.
 * Does not modify border_lines.confidence_score (AI extraction).
 * Does not re-process REJECTED or already MATCHED lines.
 */
export async function runContractMatchingForImport(
  borderImportId: string,
  userId: string
): Promise<{ matched: number; unmatched: number; error?: string }> {
  const client: BffClient = bff;

  const { data: imp, error: impErr } = await client
    .from("border_imports")
    .select("id, user_id")
    .eq("id", borderImportId)
    .maybeSingle();

  if (impErr) {
    console.error("[runContractMatching] border_imports", impErr);
    return { matched: 0, unmatched: 0, error: impErr.message };
  }
  if (!imp || imp.user_id !== userId) {
    return { matched: 0, unmatched: 0, error: "Import introuvable ou non autorisé" };
  }

  const { data: lines, error: linesErr } = await client
    .from("border_lines")
    .select("id, border_import_id, policy_number, insured_name, product_code, insurer_name, effect_date, match_status")
    .eq("border_import_id", borderImportId);

  if (linesErr) {
    console.error("[runContractMatching] border_lines", linesErr);
    return { matched: 0, unmatched: 0, error: linesErr.message };
  }

  const allLines = (lines ?? []) as BorderLineRow[];
  const toMatch = allLines.filter((l) => l.match_status === "UNMATCHED");

  if (toMatch.length === 0) {
    await client.from("border_imports").update({ status: "matching_done" }).eq("id", borderImportId);
    const m = allLines.filter((l) => l.match_status === "MATCHED").length;
    const u = allLines.filter((l) => l.match_status === "UNMATCHED").length;
    return { matched: m, unmatched: u };
  }

  const ownerIds = await getVisibleContractOwnerIds(client, userId);
  if (ownerIds.length === 0) {
    return { matched: 0, unmatched: toMatch.length, error: "Aucun périmètre contrat" };
  }

  const { data: contractsData, error: contractsErr } = await client
    .from("contracts")
    .select(
      `
      id,
      contract_number,
      start_date,
      lead:leads(first_name, last_name),
      product:insurance_products(name),
      company:insurance_companies(name)
    `
    )
    .in("owner_id", ownerIds);

  if (contractsErr) {
    console.error("[runContractMatching] contracts", contractsErr);
    return { matched: 0, unmatched: toMatch.length, error: contractsErr.message };
  }

  const contractRecords = toContractRecords((contractsData ?? []) as ContractQueryRow[]);

  for (const line of toMatch) {
    const result = matchBorderLine(lineToInput(line), contractRecords);

    if (result.match_status === "MATCHED" && result.contract_id) {
      const { error: upErr } = await client
        .from("border_lines")
        .update({
          contract_id: result.contract_id,
          match_level: result.match_level,
          match_status: "MATCHED",
        })
        .eq("id", line.id);

      if (upErr) {
        console.error("[runContractMatching] update line", line.id, upErr);
      }
    } else {
      const { error: upErr } = await client
        .from("border_lines")
        .update({
          contract_id: null,
          match_level: null,
          match_status: "UNMATCHED",
        })
        .eq("id", line.id);

      if (upErr) {
        console.error("[runContractMatching] reset line", line.id, upErr);
      }
    }
  }

  await client.from("border_imports").update({ status: "matching_done" }).eq("id", borderImportId);

  const { data: after } = await client
    .from("border_lines")
    .select("match_status")
    .eq("border_import_id", borderImportId);

  const stats = { m: 0, u: 0, r: 0 };
  for (const row of after ?? []) {
    if (row.match_status === "MATCHED") stats.m++;
    else if (row.match_status === "REJECTED") stats.r++;
    else stats.u++;
  }

  return { matched: stats.m, unmatched: stats.u };
}
