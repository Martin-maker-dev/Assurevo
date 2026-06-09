import { bff, type BffClient } from "@/lib/bff/client";
import { getUser } from "@/lib/auth";
import { getFileKind, type FileKind } from "@/lib/documentTableExtract";
import { extractTables } from "@/lib/extractDocumentTables";
import {
  failDocumentExtraction,
  setDocumentExtractionProcessing,
  updateDocumentExtraction,
} from "@/lib/saveDocumentTableExtraction";
import { saveBorderLines } from "@/lib/saveBorderLines";
import type { ExtractedData } from "@/lib/documentTableExtract";

const STORAGE_BUCKET = "document-extractions";
const MAX_SIZE_MB = 10;
const MAX_SIZE_BYTES = MAX_SIZE_MB * 1024 * 1024;

function safeStorageFileName(name: string): string {
  const base = name.replace(/[/\\]/g, "_").replace(/[^\w.\- ()]/g, "_");
  return base.slice(0, 180) || "document";
}

export type CreateJobResult = { ok: boolean; id?: string; error?: string };

/**
 * Uploads file to Storage and inserts a row with status='created'.
 * Returns the new row id for the extraction queue.
 */
export async function createDocumentJob(file: File): Promise<CreateJobResult> {
  const kind = getFileKind(file);
  if (!kind) {
    return { ok: false, error: "Format non pris en charge (PDF, CSV, XLSX, XML)" };
  }
  if (file.size > MAX_SIZE_BYTES) {
    return { ok: false, error: `Fichier trop volumineux (max ${MAX_SIZE_MB} Mo)` };
  }

  const user = await getUser();
  if (!user) {
    return { ok: false, error: "Non connecté" };
  }

  const objectPath = `${user.id}/${crypto.randomUUID()}_${safeStorageFileName(file.name)}`;
  const { error: uploadError } = await bff.storage
    .from(STORAGE_BUCKET)
    .upload(objectPath, file, {
      cacheControl: "3600",
      upsert: false,
      contentType: file.type || undefined,
    });

  if (uploadError) {
    console.error("[createDocumentJob] storage upload", uploadError);
    return { ok: false, error: uploadError.message };
  }

  const client: BffClient = bff;
  const { data: row, error } = await client
    .from("document_table_extractions")
    .insert({
      user_id: user.id,
      file_name: file.name,
      file_kind: kind,
      storage_path: objectPath,
      status: "created",
      payload: {},
      row_count: 0,
      summary_count: 0,
    })
    .select("id")
    .single();

  if (error) {
    console.error("[createDocumentJob]", error);
    return { ok: false, error: error.message };
  }

  return { ok: true, id: row?.id };
}

type QueuedJob = {
  id: string;
  file: File;
  fileName: string;
  fileKind: FileKind;
};

const queue: QueuedJob[] = [];
let processing = false;

async function processNext(): Promise<void> {
  if (processing || queue.length === 0) return;

  const job = queue.shift()!;
  processing = true;

  try {
    await setDocumentExtractionProcessing(job.id);
    const data = await extractTables(job.file, job.fileKind);
    const { borderLines, ...extractedPayload } = data;
    await updateDocumentExtraction(job.id, extractedPayload as ExtractedData);
    const borderRes = await saveBorderLines(job.id, job.fileName, job.fileKind, borderLines);
    if (!borderRes.ok && borderRes.error) {
      console.warn("[documentExtractionJob] saveBorderLines:", borderRes.error);
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Erreur inconnue";
    console.error("[documentExtractionJob] extraction failed:", err);
    await failDocumentExtraction(job.id, msg);
  } finally {
    processing = false;
    if (queue.length > 0) void processNext();
  }
}

/** Enqueues a job for background extraction. Call after createDocumentJob. */
export function enqueueExtraction(
  id: string,
  file: File,
  fileName: string,
  fileKind: FileKind
): void {
  queue.push({ id, file, fileName, fileKind });
  void processNext();
}
