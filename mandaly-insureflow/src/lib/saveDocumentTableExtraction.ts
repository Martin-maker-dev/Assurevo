import { bff, type BffClient } from "@/lib/bff/client";
import { getUser } from "@/lib/auth";
import type { ExtractedData, FileKind } from "@/lib/documentTableExtract";
import type { ExtractedData, FileKind } from "@/lib/documentTableExtract";

export type { FileKind };
export type { FileKind };

function buildPayload(data: ExtractedData): Record<string, unknown> {
  if (data.mode === "rows") {
    return { rows: data.rows, summary: data.summary };
  }
  return {
    sheets: data.sheets.map((s) => ({
      name: s.name,
      rows: s.rows,
      summary: s.summary,
    })),
  };
}

function counts(data: ExtractedData): { rowCount: number; summaryCount: number } {
  if (data.mode === "rows") {
    return { rowCount: data.rows.length, summaryCount: data.summary.length };
  }
  return data.sheets.reduce(
    (acc, s) => ({
      rowCount: acc.rowCount + s.rows.length,
      summaryCount: acc.summaryCount + s.summary.length,
    }),
    { rowCount: 0, summaryCount: 0 }
  );
}

const STORAGE_BUCKET = "document-extractions";

function safeStorageFileName(name: string): string {
  const base = name.replace(/[/\\]/g, "_").replace(/[^\w.\- ()]/g, "_");
  return base.slice(0, 180) || "document";
}

/**
 * Uploads the original file, then inserts row in document_table_extractions.
 * Requires: table migration + bucket "document-extractions" + storage policies (see migrations).
 */
export async function saveDocumentTableExtraction(
  fileName: string,
  fileKind: FileKind,
  data: ExtractedData,
  fileBody: Blob
): Promise<{ ok: boolean; error?: string; storagePath?: string | null }> {
  const user = await getUser();
  if (!user) {
    return { ok: false, error: "Non connecté" };
  }

  const payload = buildPayload(data);
  const { rowCount, summaryCount } = counts(data);

  const objectPath = `${user.id}/${crypto.randomUUID()}_${safeStorageFileName(fileName)}`;
  const { error: uploadError } = await bff.storage
    .from(STORAGE_BUCKET)
    .upload(objectPath, fileBody, {
      cacheControl: "3600",
      upsert: false,
      contentType: fileBody.type || undefined,
    });

  let storagePath: string | null = null;
  if (uploadError) {
    console.error("[saveDocumentTableExtraction] storage upload", uploadError);
    // Still save extracted JSON so work is not lost
  } else {
    storagePath = objectPath;
  }

  const client: BffClient = bff;
  const { error } = await client.from("document_table_extractions").insert({
    user_id: user.id,
    file_name: fileName,
    file_kind: fileKind,
    payload,
    row_count: rowCount,
    summary_count: summaryCount,
    storage_path: storagePath,
  });

  if (error) {
    console.error("[saveDocumentTableExtraction]", error);
    return { ok: false, error: error.message, storagePath };
  }

  if (!storagePath && uploadError) {
    return {
      ok: true,
      storagePath: null,
      error: `Fichier non stocké : ${uploadError.message}`,
    };
  }
  return { ok: true, storagePath };
}

/** Sets extraction status to "processing". */
export async function setDocumentExtractionProcessing(id: string): Promise<{ ok: boolean }> {
  const client: BffClient = bff;
  const { error } = await client
    .from("document_table_extractions")
    .update({ status: "processing" })
    .eq("id", id);
  return { ok: !error };
}

/** Updates a document extraction row with extracted payload. */
export async function updateDocumentExtraction(
  id: string,
  data: ExtractedData
): Promise<{ ok: boolean; error?: string }> {
  const payload = buildPayload(data);
  const { rowCount, summaryCount } = counts(data);
  const client: BffClient = bff;
  const { error } = await client
    .from("document_table_extractions")
    .update({
      payload,
      row_count: rowCount,
      summary_count: summaryCount,
      status: "completed",
    })
    .eq("id", id);
  if (error) {
    console.error("[updateDocumentExtraction]", error);
    return { ok: false, error: error.message };
  }
  return { ok: true };
}

/** Marks a document extraction as failed. */
export async function failDocumentExtraction(
  id: string,
  errorMessage: string
): Promise<{ ok: boolean; error?: string }> {
  const client: BffClient = bff;
  const { error } = await client
    .from("document_table_extractions")
    .update({ status: "failed", error_message: errorMessage })
    .eq("id", id);
  if (error) {
    console.error("[failDocumentExtraction]", error);
    return { ok: false, error: error.message };
  }
  return { ok: true };
}
