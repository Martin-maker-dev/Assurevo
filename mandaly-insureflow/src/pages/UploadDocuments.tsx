import { useState, useCallback, useMemo, useEffect } from "react";
import {
  Upload,
  FileCheck,
  FileText,
  Copy,
  Check,
  Loader2,
  Pencil,
  CheckCircle2,
  ShieldCheck,
  AlertCircle,
  Link2,
  Ban,
  RefreshCw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { getUser } from "@/lib/auth";
import { bff } from "@/lib/bff/client";
import { getFileKind, type TableRows, type SheetTable } from "@/lib/documentTableExtract";
import { createDocumentJob, enqueueExtraction } from "@/lib/documentExtractionJob";
import {
  updateBorderLine,
  updateBorderLineMatch,
  type BorderLineUpdateInput,
} from "@/lib/saveBorderLines";
import { runContractMatchingForImport } from "@/lib/runContractMatching";
import { matchConfidenceFromLevel } from "@/lib/contractMatcher";
import { ContractPickerDialog } from "@/components/bordereaux/ContractPickerDialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

const MAX_SIZE_MB = 10;

/** Dark bordereau scroll shell — scroll both axes (do not mix overflow-hidden with overflow-auto). */
const bordereauTableShell =
  "max-h-[60vh] min-h-0 overflow-x-auto overflow-y-auto overscroll-contain rounded-2xl border border-white/10 bg-[#121212]";
/** Table at least full width of shell, wider when columns need it (enables horizontal scroll). */
const bordereauTable = "w-max min-w-full caption-bottom text-sm font-bold italic text-white";
/** Shadcn TableHeader: strip default bottom border doubled with our row border. */
const bordereauTableHeader = "[&_tr]:border-b-0";
/** TableRow — header band. */
const bordereauTrHeader =
  "border-b border-white/10 border-l-2 border-l-transparent bg-black/30 hover:bg-black/30";
/** TableRow — body; add `confidenceRowAccent(score)` or `border-l-transparent` for raw/summary. */
const bordereauTr = "border-b border-white/10 bg-transparent hover:bg-transparent border-l-2";
const bordereauTh =
  "h-14 px-5 py-3 text-left align-middle text-[10px] uppercase tracking-wider text-neutral-500 font-bold italic bg-transparent [&:has([role=checkbox])]:pr-0";
const bordereauTd =
  "px-5 py-4 align-middle font-bold italic text-white [&:has([role=checkbox])]:pr-0";
const bordereauTdSecondary =
  "px-5 py-4 align-middle text-xs font-bold italic text-neutral-400 [&:has([role=checkbox])]:pr-0";
const bordereauTdAmount =
  "px-5 py-4 align-middle text-base font-bold italic tabular-nums text-white md:text-lg [&:has([role=checkbox])]:pr-0";

type BorderLineRow = {
  id: string;
  border_import_id: string;
  policy_number: string | null;
  insured_name: string | null;
  product_code: string | null;
  insurer_name: string | null;
  effect_date: string | null;
  termination_date: string | null;
  gross_premium: number | string | null;
  gross_commission: number | string | null;
  commission_rate_pct: number | string | null;
  line_type: string;
  cancellation_reason: string | null;
  confidence_score: number | string | null;
  contract_id: string | null;
  match_level: number | null;
  match_status: string;
  /** Enriched client-side after fetch (contrat lié) */
  matched_contract_number?: string | null;
  matched_lead_name?: string | null;
};

type BorderLineEditForm = {
  policy_number: string;
  insured_name: string;
  product_code: string;
  insurer_name: string;
  effect_date: string;
  termination_date: string;
  gross_premium: string;
  gross_commission: string;
  commission_rate_pct: string;
  line_type: string;
  cancellation_reason: string;
};

function emptyToNull(s: string): string | null {
  const t = s.trim();
  return t.length ? t : null;
}

function parseOptionalDecimal(s: string): number | null {
  const t = s.trim().replace(/\s/g, "");
  if (!t) return null;
  const normalized = t.includes(",") && !t.includes(".") ? t.replace(",", ".") : t.replace(/,(?=\d{3}\b)/g, "").replace(",", ".");
  const n = Number.parseFloat(normalized.replace(/[()€$]/g, ""));
  return Number.isFinite(n) ? n : null;
}

function borderLineRowToForm(bl: BorderLineRow): BorderLineEditForm {
  const numStr = (v: number | string | null | undefined) =>
    v == null || v === "" ? "" : String(v);
  return {
    policy_number: bl.policy_number ?? "",
    insured_name: bl.insured_name ?? "",
    product_code: bl.product_code ?? "",
    insurer_name: bl.insurer_name ?? "",
    effect_date: bl.effect_date ?? "",
    termination_date: bl.termination_date ?? "",
    gross_premium: numStr(bl.gross_premium),
    gross_commission: numStr(bl.gross_commission),
    commission_rate_pct: numStr(bl.commission_rate_pct),
    line_type: bl.line_type === "DE-COMMISSION" ? "DE-COMMISSION" : "COMMISSION",
    cancellation_reason: bl.cancellation_reason ?? "",
  };
}

function formToUpdateInput(form: BorderLineEditForm): BorderLineUpdateInput {
  return {
    policy_number: emptyToNull(form.policy_number),
    insured_name: emptyToNull(form.insured_name),
    product_code: emptyToNull(form.product_code),
    insurer_name: emptyToNull(form.insurer_name),
    effect_date: emptyToNull(form.effect_date),
    termination_date: emptyToNull(form.termination_date),
    gross_premium: parseOptionalDecimal(form.gross_premium),
    gross_commission: parseOptionalDecimal(form.gross_commission),
    commission_rate_pct: parseOptionalDecimal(form.commission_rate_pct),
    line_type: form.line_type === "DE-COMMISSION" ? "DE-COMMISSION" : "COMMISSION",
    cancellation_reason: emptyToNull(form.cancellation_reason),
  };
}

type DocumentJobRow = {
  id: string;
  file_name: string | null;
  file_kind: string;
  status: string;
  error_message: string | null;
  payload: { rows?: TableRows; summary?: TableRows; sheets?: SheetTable[] } | null;
  row_count: number;
  summary_count: number;
  created_at: string;
};

function formatDate(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString("fr-FR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function StatusBadge({ status }: { status: string }) {
  const variants: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
    created: "secondary",
    processing: "default",
    completed: "default",
    failed: "destructive",
  };
  const labels: Record<string, string> = {
    created: "En attente",
    processing: "En cours",
    completed: "Terminé",
    failed: "Échoué",
  };
  return (
    <Badge
      variant={variants[status] ?? "outline"}
      className={status === "completed" ? "bg-green-600/20 text-green-400 border-green-600/30" : undefined}
    >
      {status === "processing" && <Loader2 className="w-3 h-3 mr-1 animate-spin" />}
      {labels[status] ?? status}
    </Badge>
  );
}

function numDisplay(v: number | string | null | undefined): string {
  if (v == null || v === "") return "—";
  const n = typeof v === "number" ? v : Number(v);
  if (Number.isNaN(n)) return String(v);
  return n.toLocaleString("fr-FR", { maximumFractionDigits: 2 });
}

function amountDisplayEuro(v: number | string | null | undefined): string {
  if (v == null || v === "") return "—";
  const n = typeof v === "number" ? v : Number(v);
  if (Number.isNaN(n)) return `${String(v)}\u00a0€`;
  return `${n.toLocaleString("fr-FR", { maximumFractionDigits: 2 })}\u00a0€`;
}

function confidenceScoreNum(v: number | string | null | undefined): number {
  if (v == null || v === "") return 0;
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : 0;
}

/** Score is stored 0–1; display as whole percent for the UI. */
function confidencePercentLabel(score01: number): string {
  return `${Math.round(score01 * 100)} %`;
}

function confidenceRowAccent(score: number): string {
  if (score >= 0.9) return "border-l-emerald-500";
  if (score >= 0.7) return "border-l-amber-400";
  return "border-l-red-500";
}

function rowLeftAccent(bl: BorderLineRow, aiScore: number): string {
  if (bl.match_status === "REJECTED") return "border-l-neutral-500";
  return confidenceRowAccent(aiScore);
}

function ConfidenceBadge({ score }: { score: number }) {
  if (score >= 0.9) {
    return (
      <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500 bg-[#0e0e0e] px-3 py-1 text-[10px] font-bold italic uppercase text-emerald-400 shadow-[0_0_12px_rgba(16,185,129,0.15)]">
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 stroke-[2.5]" />
        VÉRIFIÉ
      </div>
    );
  }
  if (score >= 0.7) {
    return (
      <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-400 px-3 py-1 text-[10px] font-bold italic uppercase text-black">
        <ShieldCheck className="h-3.5 w-3.5 shrink-0 stroke-[2.5]" />
        REVIEW REQUIRED
      </div>
    );
  }
  return (
    <div className="inline-flex items-center gap-1.5 rounded-full border border-red-500 bg-[#0e0e0e] px-3 py-1 text-[10px] font-bold italic uppercase text-red-400 shadow-[0_0_12px_rgba(239,68,68,0.12)]">
      <AlertCircle className="h-3.5 w-3.5 shrink-0 stroke-[2.5]" />
      MANUAL REVIEW
    </div>
  );
}

function LineTypeBadge({ lineType }: { lineType: string }) {
  const isDe = lineType === "DE-COMMISSION";
  if (isDe) {
    return (
      <span className="inline-flex rounded-full border border-neutral-500 bg-neutral-900/90 px-3 py-1 text-[10px] font-bold italic uppercase tracking-wide text-red-400">
        DE-COMMISSION
      </span>
    );
  }
  return (
    <span className="inline-flex rounded-full border border-neutral-500 bg-neutral-900/90 px-3 py-1 text-[10px] font-bold italic uppercase tracking-wide text-neutral-300">
      COMMISSION
    </span>
  );
}

function StatutPill({ matchStatus }: { matchStatus: string }) {
  const ok = matchStatus === "MATCHED";
  if (ok) {
    return (
      <span className="inline-flex rounded-full border border-emerald-500 bg-[#0e0e0e] px-2.5 py-0.5 text-[10px] font-bold italic uppercase text-emerald-400 shadow-[0_0_10px_rgba(16,185,129,0.12)]">
        OK
      </span>
    );
  }
  return (
    <span className="inline-flex rounded-full border border-red-500 bg-[#0e0e0e] px-2.5 py-0.5 text-[10px] font-bold italic uppercase text-red-400 shadow-[0_0_10px_rgba(239,68,68,0.12)]">
      À VÉRIFIER
    </span>
  );
}

function MatchStatusCell({ bl }: { bl: BorderLineRow }) {
  const mc = matchConfidenceFromLevel(bl.match_level);
  const matchPct = mc > 0 ? `${Math.round(mc * 100)} %` : null;

  if (bl.match_status === "REJECTED") {
    return (
      <div className="flex flex-col gap-1 items-start max-w-[160px]">
        <span className="inline-flex rounded-full border border-neutral-500 bg-[#0e0e0e] px-2.5 py-0.5 text-[10px] font-bold italic uppercase text-neutral-400 line-through decoration-neutral-500">
          REJETÉ
        </span>
        <span className="text-[10px] font-bold italic text-neutral-500">Exclu du rapprochement</span>
      </div>
    );
  }

  if (bl.match_status === "MATCHED") {
    return (
      <div className="flex flex-col gap-1 items-start max-w-[180px]">
        <StatutPill matchStatus="MATCHED" />
        {bl.match_level != null && matchPct && (
          <span className="text-[10px] font-bold italic text-[#777777] tabular-nums">
            L{bl.match_level} · rapprochement {matchPct}
          </span>
        )}
        {(bl.matched_contract_number || bl.matched_lead_name) && (
          <span className="text-[10px] font-bold italic text-neutral-400 leading-tight">
            {bl.matched_contract_number ? (
              <span className="block truncate">{bl.matched_contract_number}</span>
            ) : null}
            {bl.matched_lead_name ? <span className="block truncate">{bl.matched_lead_name}</span> : null}
          </span>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-1 items-start">
      <StatutPill matchStatus="UNMATCHED" />
      <span className="text-[10px] font-bold italic text-red-300/90">Non rapproché (bloquant)</span>
    </div>
  );
}

export default function UploadDocuments() {
  const [isDragging, setIsDragging] = useState(false);
  const [jobs, setJobs] = useState<DocumentJobRow[]>([]);
  const [selectedJobId, setSelectedJobId] = useState<string | null>(null);
  const [selectedSheetIndex, setSelectedSheetIndex] = useState(0);
  const [jsonCopied, setJsonCopied] = useState(false);
  const [borderLines, setBorderLines] = useState<BorderLineRow[]>([]);
  const [borderLinesLoading, setBorderLinesLoading] = useState(false);
  const [borderImportId, setBorderImportId] = useState<string | null>(null);
  const [rematching, setRematching] = useState(false);
  const [pickerLine, setPickerLine] = useState<BorderLineRow | null>(null);
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [editSession, setEditSession] = useState<{ line: BorderLineRow; form: BorderLineEditForm } | null>(
    null
  );
  const [savingEdit, setSavingEdit] = useState(false);

  // Fetch all jobs for the current user
  const fetchJobs = useCallback(async () => {
    const { data, error } = await (supabase as any)
      .from("document_table_extractions")
      .select("id, file_name, file_kind, status, error_message, payload, row_count, summary_count, created_at")
      .order("created_at", { ascending: false });

    if (error) {
      console.error("[UploadDocuments] fetch jobs", error);
      return;
    }
    setJobs((data as DocumentJobRow[]) ?? []);
  }, []);

  useEffect(() => {
    void fetchJobs();
    const t = window.setInterval(() => {
      void fetchJobs();
    }, 4000);
    return () => window.clearInterval(t);
  }, [fetchJobs]);

  const fetchBorderLinesForJob = useCallback(async (extractionId: string) => {
    setBorderLinesLoading(true);
    try {
      const client = bff;
      const { data: imp, error: impErr } = await client
        .from("border_imports")
        .select("id")
        .eq("document_extraction_id", extractionId)
        .order("imported_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (impErr) {
        console.error("[UploadDocuments] border_imports", impErr);
        setBorderLines([]);
        setBorderImportId(null);
        return;
      }
      if (!imp?.id) {
        setBorderLines([]);
        setBorderImportId(null);
        return;
      }

      setBorderImportId(imp.id as string);

      const { data: lines, error: linesErr } = await client
        .from("border_lines")
        .select("*")
        .eq("border_import_id", imp.id)
        .order("created_at", { ascending: true });

      if (linesErr) {
        console.error("[UploadDocuments] border_lines", linesErr);
        setBorderLines([]);
        return;
      }

      const raw = (lines as BorderLineRow[]) ?? [];
      const contractIds = [...new Set(raw.map((l) => l.contract_id).filter(Boolean))] as string[];

      let enriched: BorderLineRow[] = raw.map((l) => ({
        ...l,
        matched_contract_number: null,
        matched_lead_name: null,
      }));

      if (contractIds.length > 0) {
        const { data: cdata } = await client
          .from("contracts")
          .select("id, contract_number, lead:leads(first_name, last_name)")
          .in("id", contractIds);

        const map = new Map<
          string,
          { num: string | null; name: string | null }
        >();
        for (const c of (cdata ?? []) as {
          id: string;
          contract_number: string | null;
          lead: { first_name: string | null; last_name: string | null } | null;
        }[]) {
          const fn = c.lead?.first_name?.trim() ?? "";
          const ln = c.lead?.last_name?.trim() ?? "";
          const name = [fn, ln].filter(Boolean).join(" ").trim() || null;
          map.set(c.id, { num: c.contract_number, name });
        }

        enriched = raw.map((l) => {
          const m = l.contract_id ? map.get(l.contract_id) : undefined;
          return {
            ...l,
            matched_contract_number: m?.num ?? null,
            matched_lead_name: m?.name ?? null,
          };
        });
      }

      setBorderLines(enriched);
    } finally {
      setBorderLinesLoading(false);
    }
  }, []);

  const closeEditDialog = useCallback(() => {
    setEditSession(null);
  }, []);

  const saveEditLine = useCallback(async () => {
    if (!editSession?.line?.id || !selectedJobId) return;
    setSavingEdit(true);
    try {
      const res = await updateBorderLine(editSession.line.id, formToUpdateInput(editSession.form));
      if (!res.ok) {
        toast.error("Enregistrement impossible", { description: res.error });
        return;
      }
      toast.success("Ligne enregistrée");
      setEditSession(null);
      await fetchBorderLinesForJob(selectedJobId);
    } finally {
      setSavingEdit(false);
    }
  }, [editSession, selectedJobId, fetchBorderLinesForJob]);

  const handleRematch = useCallback(async () => {
    if (!borderImportId || !selectedJobId) return;
    setRematching(true);
    try {
      const user = await getUser();
      if (!user) {
        toast.error("Non connecté");
        return;
      }
      const res = await runContractMatchingForImport(borderImportId, user.id);
      if (res.error) {
        toast.error("Rapprochement impossible", { description: res.error });
        return;
      }
      toast.success("Rapprochement terminé", {
        description: `${res.matched} ligne(s) liée(s), ${res.unmatched} non rapprochée(s).`,
      });
      await fetchBorderLinesForJob(selectedJobId);
    } finally {
      setRematching(false);
    }
  }, [borderImportId, selectedJobId, fetchBorderLinesForJob]);

  const handleRejectLine = useCallback(
    async (lineId: string) => {
      if (!selectedJobId) return;
      setRejectingId(lineId);
      try {
        const res = await updateBorderLineMatch(lineId, null, "REJECTED");
        if (!res.ok) {
          toast.error("Rejet impossible", { description: res.error });
          return;
        }
        toast.success("Ligne rejetée (hors périmètre)");
        await fetchBorderLinesForJob(selectedJobId);
      } finally {
        setRejectingId(null);
      }
    },
    [selectedJobId, fetchBorderLinesForJob]
  );

  const handleRestoreRejectedLine = useCallback(
    async (lineId: string) => {
      if (!selectedJobId) return;
      setRejectingId(lineId);
      try {
        const res = await updateBorderLineMatch(lineId, null, "UNMATCHED");
        if (!res.ok) {
          toast.error("Action impossible", { description: res.error });
          return;
        }
        toast.success("Ligne remise en attente de rapprochement");
        await fetchBorderLinesForJob(selectedJobId);
      } finally {
        setRejectingId(null);
      }
    },
    [selectedJobId, fetchBorderLinesForJob]
  );

  useEffect(() => {
    if (!selectedJobId) {
      setBorderLines([]);
      setBorderImportId(null);
      return;
    }
    const job = jobs.find((j) => j.id === selectedJobId);
    if (job?.status !== "completed") {
      setBorderLines([]);
      return;
    }
    void fetchBorderLinesForJob(selectedJobId);
  }, [selectedJobId, jobs, fetchBorderLinesForJob]);

  useEffect(() => {
    if (!selectedJobId) return;
    const t = window.setInterval(() => {
      void fetchBorderLinesForJob(selectedJobId);
    }, 4000);
    return () => window.clearInterval(t);
  }, [selectedJobId, fetchBorderLinesForJob]);

  // Handle one or many files
  const handleFiles = useCallback(async (files: FileList | File[]) => {
    const arr = Array.from(files);
    let added = 0;

    for (const file of arr) {
      const kind = getFileKind(file);
      if (!kind) {
        toast.error("Format non pris en charge", {
          description: `${file.name} — PDF, CSV, XLSX ou XML uniquement`,
        });
        continue;
      }
      if (file.size > MAX_SIZE_MB * 1024 * 1024) {
        toast.error("Fichier trop volumineux", {
          description: `${file.name} — max ${MAX_SIZE_MB} Mo`,
        });
        continue;
      }

      const res = await createDocumentJob(file);
      if (!res.ok) {
        toast.error("Impossible d'ajouter", { description: res.error });
        continue;
      }
      if (res.id) {
        enqueueExtraction(res.id, file, file.name, kind);
        added++;
      }
    }

    if (added > 0) {
      toast.success(
        added === 1 ? "Fichier ajouté à la file" : `${added} fichiers ajoutés à la file`,
        { description: "L'extraction s'effectue en arrière-plan." }
      );
    }
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files?.length) handleFiles(e.dataTransfer.files);
  }, [handleFiles]);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files?.length) handleFiles(e.target.files);
    e.target.value = "";
  };

  // Selected job data
  const selectedJob = useMemo(
    () => jobs.find((j) => j.id === selectedJobId) ?? null,
    [jobs, selectedJobId]
  );

  const extractedFromJob = useMemo(() => {
    if (!selectedJob?.payload) return null;
    const p = selectedJob.payload;
    if (p.sheets && Array.isArray(p.sheets) && p.sheets.length > 0) {
      return { mode: "sheets" as const, sheets: p.sheets };
    }
    if (Array.isArray(p.rows) && Array.isArray(p.summary)) {
      return { mode: "rows" as const, rows: p.rows, summary: p.summary };
    }
    return null;
  }, [selectedJob]);

  const displayRows: TableRows = useMemo(() => {
    if (!extractedFromJob) return [];
    if (extractedFromJob.mode === "rows") return extractedFromJob.rows;
    const idx = Math.min(selectedSheetIndex, extractedFromJob.sheets.length - 1);
    return extractedFromJob.sheets[idx]?.rows ?? [];
  }, [extractedFromJob, selectedSheetIndex]);

  const displaySummary: TableRows = useMemo(() => {
    if (!extractedFromJob) return [];
    if (extractedFromJob.mode === "rows") return extractedFromJob.summary;
    const idx = Math.min(selectedSheetIndex, extractedFromJob.sheets.length - 1);
    return extractedFromJob.sheets[idx]?.summary ?? [];
  }, [extractedFromJob, selectedSheetIndex]);

  const columnKeys = useMemo(() => {
    const keys = new Set<string>();
    for (const row of displayRows) Object.keys(row).forEach((k) => keys.add(k));
    return Array.from(keys);
  }, [displayRows]);

  const summaryColumnKeys = useMemo(() => {
    const keys = new Set<string>();
    for (const row of displaySummary) Object.keys(row).forEach((k) => keys.add(k));
    return Array.from(keys);
  }, [displaySummary]);

  const jsonForCopy = useMemo(() => {
    if (!extractedFromJob) return "";
    if (extractedFromJob.mode === "rows") {
      return JSON.stringify({ rows: extractedFromJob.rows, summary: extractedFromJob.summary }, null, 2);
    }
    return JSON.stringify(
      { sheets: extractedFromJob.sheets.map((s) => ({ name: s.name, rows: s.rows, summary: s.summary })) },
      null,
      2
    );
  }, [extractedFromJob]);

  const copyJsonToClipboard = () => {
    if (!jsonForCopy) return;
    navigator.clipboard.writeText(jsonForCopy).then(() => {
      setJsonCopied(true);
      toast.success("JSON copié");
      setTimeout(() => setJsonCopied(false), 2000);
    });
  };

  const hasData =
    extractedFromJob &&
    (extractedFromJob.mode === "rows"
      ? extractedFromJob.rows.length > 0 || extractedFromJob.summary.length > 0
      : extractedFromJob.sheets.some((s) => s.rows.length > 0 || s.summary.length > 0));

  const hasBorderLinesData = borderLines.length > 0;
  const unmatchedBorderCount = useMemo(
    () => borderLines.filter((bl) => bl.match_status === "UNMATCHED").length,
    [borderLines]
  );
  const showCompletedDetail =
    selectedJob?.status === "completed" &&
    (hasData || hasBorderLinesData || borderLinesLoading);

  const processingCount = jobs.filter((j) => j.status === "created" || j.status === "processing").length;

  return (
    <div className="container mx-auto p-6 space-y-6 animate-fade-in">
      <div>
        <h1 className="text-3xl font-light tracking-tight">Déposer des documents</h1>
        <p className="text-muted-foreground mt-1">
          PDF, CSV, XLSX, XML — déposez plusieurs fichiers à la fois. L&apos;extraction s&apos;effectue en arrière-plan.
        </p>
      </div>

      {/* Drop zone — always enabled */}
      <Card className="glass-card p-8">
        <div
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          className={`
            border-2 border-dashed rounded-lg p-12 text-center transition-all
            ${isDragging ? "border-primary bg-primary/5" : "border-border hover:border-primary/50"}
          `}
        >
          <Upload className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
          <h3 className="text-lg font-semibold mb-2">Choisir des fichiers</h3>
          <p className="text-sm text-muted-foreground mb-6">
            Glissez-déposez ou parcourez vos fichiers (plusieurs fichiers acceptés)
          </p>
          <div className="flex flex-col items-center gap-2 text-xs text-muted-foreground mb-6">
            <div className="flex items-center gap-2">
              <FileCheck className="w-4 h-4" />
              <span>PDF, CSV, XLSX, XML</span>
            </div>
            <span>Taille max : {MAX_SIZE_MB} Mo par fichier</span>
          </div>
          {processingCount > 0 && (
            <div className="flex items-center justify-center gap-2 text-sm text-primary mb-4">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>{processingCount} fichier(s) en cours de traitement…</span>
            </div>
          )}
          <input
            type="file"
            multiple
            accept=".pdf,.csv,.xlsx,.xml,application/pdf,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/xml,text/xml"
            onChange={handleFileSelect}
            className="hidden"
            id="file-upload-documents"
          />
          <label htmlFor="file-upload-documents">
            <Button asChild>
              <span className="cursor-pointer">
                <Upload className="w-4 h-4 mr-2" />
                Parcourir mes fichiers
              </span>
            </Button>
          </label>
        </div>
      </Card>

      {/* Jobs list */}
      {jobs.length > 0 && (
        <Card className="glass-card p-6">
          <h2 className="text-xl font-semibold flex items-center gap-2 mb-4">
            <FileText className="w-5 h-5" />
            Documents ({jobs.length})
          </h2>
          <div className="space-y-2">
            {jobs.map((job) => (
              <button
                key={job.id}
                type="button"
                onClick={() => {
                  setSelectedJobId(selectedJobId === job.id ? null : job.id);
                  setSelectedSheetIndex(0);
                }}
                className={`
                  w-full text-left flex items-center justify-between p-3 rounded-lg border transition-colors
                  ${selectedJobId === job.id
                    ? "border-primary bg-primary/5"
                    : "border-border hover:bg-muted/50"}
                `}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="font-medium truncate text-sm">{job.file_name ?? "Sans nom"}</span>
                  <StatusBadge status={job.status} />
                  {job.status === "completed" && (
                    <span className="text-xs text-muted-foreground">{job.row_count} ligne(s)</span>
                  )}
                </div>
                <span className="text-xs text-muted-foreground shrink-0 pl-4">
                  {formatDate(job.created_at)}
                </span>
              </button>
            ))}
          </div>

          {/* Failed error messages */}
          {jobs.some((j) => j.status === "failed" && j.error_message) && (
            <div className="mt-4 space-y-1">
              {jobs
                .filter((j) => j.status === "failed" && j.error_message)
                .map((j) => (
                  <p key={j.id} className="text-xs text-destructive">
                    {j.file_name}: {j.error_message}
                  </p>
                ))}
            </div>
          )}
        </Card>
      )}

      {/* Detail view for selected completed job */}
      {selectedJob && showCompletedDetail && (
        <>
          {(hasBorderLinesData || borderLinesLoading) && (
            <Card className="glass-card p-6 min-w-0">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
                <h2 className="text-xl font-semibold flex items-center gap-2">
                  <FileText className="w-5 h-5" />
                  Lignes normalisées (IA) — {selectedJob.file_name}
                </h2>
                <div className="flex flex-wrap items-center gap-2">
                  {hasBorderLinesData && borderImportId && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="gap-2"
                      disabled={rematching || borderLinesLoading}
                      onClick={() => void handleRematch()}
                    >
                      {rematching ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <RefreshCw className="h-4 w-4" />
                      )}
                      Relancer le rapprochement
                    </Button>
                  )}
                  {borderLinesLoading && (
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Chargement…
                    </div>
                  )}
                </div>
              </div>
              <p className="text-xs text-muted-foreground mb-4">
                <strong>Validation</strong> : confiance d&apos;extraction IA (vert ≥ 90&nbsp;%, orange 70–89&nbsp;%,
                rouge &lt; 70&nbsp;%). <strong>Rapprochement</strong> (colonne Statut) : lien vers un contrat Assurevo
                — indépendant du score IA.
              </p>
              {unmatchedBorderCount > 0 && (
                <div
                  role="alert"
                  className="mb-4 rounded-lg border border-red-500/50 bg-red-950/40 px-4 py-3 text-sm text-red-100"
                >
                  <div className="flex items-start gap-2 font-semibold">
                    <AlertCircle className="h-5 w-5 shrink-0 text-red-400 mt-0.5" />
                    <div>
                      <p>
                        {unmatchedBorderCount} ligne(s) non rapprochée(s) — le bordereau ne peut pas être validé tant
                        que chaque ligne n&apos;est pas liée à un contrat ou explicitement rejetée.
                      </p>
                      <p className="mt-1 text-xs font-normal text-red-200/85">
                        Utilisez <strong>Lier</strong> pour choisir un contrat, ou <strong>Rejeter</strong> si la ligne
                        est hors périmètre.
                      </p>
                    </div>
                  </div>
                </div>
              )}
              {hasBorderLinesData && (
                <div className={bordereauTableShell}>
                  <Table className={bordereauTable}>
                    <TableHeader className={bordereauTableHeader}>
                      <TableRow className={bordereauTrHeader}>
                        <TableHead className={cn(bordereauTh, "whitespace-nowrap")}>Validation</TableHead>
                        <TableHead className={cn(bordereauTh, "whitespace-nowrap")}>Type commission</TableHead>
                        <TableHead className={cn(bordereauTh, "whitespace-nowrap")}>N° police</TableHead>
                        <TableHead className={cn(bordereauTh, "whitespace-nowrap")}>Assuré</TableHead>
                        <TableHead className={cn(bordereauTh, "whitespace-nowrap")}>Produit</TableHead>
                        <TableHead className={cn(bordereauTh, "whitespace-nowrap")}>Assureur</TableHead>
                        <TableHead className={cn(bordereauTh, "whitespace-nowrap")}>Effet</TableHead>
                        <TableHead className={cn(bordereauTh, "whitespace-nowrap")}>Fin</TableHead>
                        <TableHead className={cn(bordereauTh, "whitespace-nowrap")}>Prime</TableHead>
                        <TableHead className={cn(bordereauTh, "whitespace-nowrap")}>Commission</TableHead>
                        <TableHead className={cn(bordereauTh, "whitespace-nowrap")}>Taux %</TableHead>
                        <TableHead className={cn(bordereauTh, "whitespace-nowrap")}>Motif</TableHead>
                        <TableHead className={cn(bordereauTh, "whitespace-nowrap min-w-[160px]")}>
                          Rapprochement
                        </TableHead>
                        <TableHead className={cn(bordereauTh, "whitespace-nowrap min-w-[200px]")}>
                          Actions
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {borderLines.map((bl) => {
                        const sc = confidenceScoreNum(bl.confidence_score);
                        return (
                          <TableRow
                            key={bl.id}
                            className={cn(bordereauTr, rowLeftAccent(bl, sc))}
                          >
                            <TableCell className={cn(bordereauTd, "whitespace-nowrap")}>
                              <div className="flex flex-col gap-1.5">
                                <ConfidenceBadge score={sc} />
                                <span className="text-[10px] font-bold italic text-[#777777] tabular-nums">
                                  {confidencePercentLabel(sc)}
                                </span>
                              </div>
                            </TableCell>
                            <TableCell className={cn(bordereauTd, "whitespace-nowrap")}>
                              <LineTypeBadge lineType={bl.line_type} />
                            </TableCell>
                            <TableCell className={cn(bordereauTd, "max-w-[140px] truncate uppercase tracking-wide")}>
                              {bl.policy_number ?? "—"}
                            </TableCell>
                            <TableCell className={cn(bordereauTd, "max-w-[160px] truncate uppercase tracking-wide")}>
                              {bl.insured_name ?? "—"}
                            </TableCell>
                            <TableCell className={cn(bordereauTdSecondary, "max-w-[100px] truncate")}>
                              {bl.product_code ?? "—"}
                            </TableCell>
                            <TableCell className={cn(bordereauTdSecondary, "max-w-[140px] truncate")}>
                              {bl.insurer_name ?? "—"}
                            </TableCell>
                            <TableCell className={cn(bordereauTdSecondary, "whitespace-nowrap")}>
                              {bl.effect_date ?? "—"}
                            </TableCell>
                            <TableCell className={cn(bordereauTdSecondary, "whitespace-nowrap")}>
                              {bl.termination_date ?? "—"}
                            </TableCell>
                            <TableCell className={cn(bordereauTdAmount, "whitespace-nowrap")}>
                              {amountDisplayEuro(bl.gross_premium)}
                            </TableCell>
                            <TableCell className={cn(bordereauTdAmount, "whitespace-nowrap")}>
                              {amountDisplayEuro(bl.gross_commission)}
                            </TableCell>
                            <TableCell className={cn(bordereauTd, "whitespace-nowrap tabular-nums")}>
                              {numDisplay(bl.commission_rate_pct)}
                            </TableCell>
                            <TableCell className={cn(bordereauTdSecondary, "max-w-[200px]")}>
                              {bl.cancellation_reason ? (
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <span className="cursor-help truncate block uppercase tracking-wide">
                                      {bl.cancellation_reason}
                                    </span>
                                  </TooltipTrigger>
                                  <TooltipContent className="max-w-sm">
                                    <p>{bl.cancellation_reason}</p>
                                  </TooltipContent>
                                </Tooltip>
                              ) : (
                                "—"
                              )}
                            </TableCell>
                            <TableCell className={cn(bordereauTd, "whitespace-nowrap align-top")}>
                              <MatchStatusCell bl={bl} />
                            </TableCell>
                            <TableCell className={cn(bordereauTd, "whitespace-nowrap align-top")}>
                              <div className="flex flex-col gap-1.5 items-stretch max-w-[200px]">
                                {bl.match_status === "UNMATCHED" && (
                                  <>
                                    <Button
                                      type="button"
                                      size="sm"
                                      variant="secondary"
                                      className="h-8 gap-1.5 rounded-full text-xs font-bold italic"
                                      onClick={() => setPickerLine(bl)}
                                    >
                                      <Link2 className="h-3.5 w-3.5" />
                                      Lier
                                    </Button>
                                    <Button
                                      type="button"
                                      size="sm"
                                      variant="outline"
                                      className="h-8 gap-1.5 rounded-full text-xs font-bold italic border-neutral-600"
                                      disabled={rejectingId === bl.id}
                                      onClick={() => void handleRejectLine(bl.id)}
                                    >
                                      {rejectingId === bl.id ? (
                                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                      ) : (
                                        <Ban className="h-3.5 w-3.5" />
                                      )}
                                      Rejeter
                                    </Button>
                                  </>
                                )}
                                {bl.match_status === "REJECTED" && (
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="ghost"
                                    className="h-8 text-xs font-bold italic"
                                    disabled={rejectingId === bl.id}
                                    onClick={() => void handleRestoreRejectedLine(bl.id)}
                                  >
                                    Annuler rejet
                                  </Button>
                                )}
                                {sc < 0.7 ? (
                                  <Button
                                    type="button"
                                    size="sm"
                                    className="h-8 gap-1.5 rounded-full border-0 bg-amber-400 px-3 font-bold italic uppercase text-black shadow-none hover:bg-amber-500"
                                    onClick={() =>
                                      setEditSession({ line: bl, form: borderLineRowToForm(bl) })
                                    }
                                  >
                                    <Pencil className="h-3.5 w-3.5" />
                                    Corriger IA
                                  </Button>
                                ) : bl.match_status !== "UNMATCHED" ? (
                                  <span className="text-[10px] font-bold italic text-[#777777]">—</span>
                                ) : null}
                              </div>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              )}
            </Card>
          )}

          {extractedFromJob && hasData && (
            <Card className="glass-card p-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
                <h2 className="text-xl font-semibold flex items-center gap-2">
                  <FileText className="w-5 h-5" />
                  Données brutes — {selectedJob.file_name}
                </h2>
                <div className="flex flex-wrap items-center gap-2">
                  {extractedFromJob.mode === "sheets" && extractedFromJob.sheets.length > 1 && (
                    <Select
                      value={String(selectedSheetIndex)}
                      onValueChange={(v) => setSelectedSheetIndex(Number(v))}
                    >
                      <SelectTrigger className="w-[200px]">
                        <SelectValue placeholder="Feuille" />
                      </SelectTrigger>
                      <SelectContent>
                        {extractedFromJob.sheets.map((s, i) => (
                          <SelectItem key={i} value={String(i)}>
                            {s.name} ({s.rows.length} lignes)
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                  <Button variant="outline" size="sm" onClick={copyJsonToClipboard} className="gap-2">
                    {jsonCopied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                    {jsonCopied ? "Copié" : "Copier le JSON"}
                  </Button>
                </div>
              </div>

              <Collapsible defaultOpen={false}>
                <CollapsibleTrigger asChild>
                  <Button variant="outline" size="sm" className="mb-2">
                    Tableau brut (colonnes d&apos;origine)
                  </Button>
                </CollapsibleTrigger>
                <CollapsibleContent>
                  <div className={cn(bordereauTableShell, "mt-2")}>
                    <Table className={bordereauTable}>
                      <TableHeader className={bordereauTableHeader}>
                        <TableRow className={bordereauTrHeader}>
                          {columnKeys.map((key) => (
                            <TableHead key={key} className={cn(bordereauTh, "whitespace-nowrap")}>
                              {key}
                            </TableHead>
                          ))}
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {displayRows.map((row, rowIdx) => (
                          <TableRow key={rowIdx} className={cn(bordereauTr, "border-l-transparent")}>
                            {columnKeys.map((key) => (
                              <TableCell
                                key={key}
                                className={cn(bordereauTd, "whitespace-nowrap max-w-[320px] truncate uppercase tracking-wide")}
                              >
                                {row[key] ?? ""}
                              </TableCell>
                            ))}
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </CollapsibleContent>
              </Collapsible>
            </Card>
          )}

          {extractedFromJob && displaySummary.length > 0 && (
            <Card className="glass-card p-6">
              <h2 className="text-xl font-semibold flex items-center gap-2 mb-4">
                <FileText className="w-5 h-5" />
                Totaux / récapitulatif
              </h2>
              <div className={cn(bordereauTableShell, "max-h-[40vh]")}>
                <Table className={bordereauTable}>
                  <TableHeader className={bordereauTableHeader}>
                    <TableRow className={bordereauTrHeader}>
                      {summaryColumnKeys.map((key) => (
                        <TableHead key={key} className={cn(bordereauTh, "whitespace-nowrap")}>
                          {key}
                        </TableHead>
                      ))}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {displaySummary.map((row, rowIdx) => (
                      <TableRow key={rowIdx} className={cn(bordereauTr, "border-l-transparent")}>
                        {summaryColumnKeys.map((key) => (
                          <TableCell
                            key={key}
                            className={cn(bordereauTdSecondary, "whitespace-nowrap max-w-[320px] uppercase tracking-wide")}
                          >
                            {row[key] ?? ""}
                          </TableCell>
                        ))}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </Card>
          )}

          {extractedFromJob && jsonForCopy && (
            <Collapsible>
              <CollapsibleTrigger asChild>
                <Button variant="ghost" size="sm">
                  Afficher le JSON brut
                </Button>
              </CollapsibleTrigger>
              <CollapsibleContent>
                <Card className="glass-card p-4 mt-2">
                  <pre className="text-xs overflow-auto max-h-80 bg-muted/30 p-4 rounded">
                    {jsonForCopy}
                  </pre>
                </Card>
              </CollapsibleContent>
            </Collapsible>
          )}
        </>
      )}

      {/* Empty extraction notice */}
      {selectedJob &&
        selectedJob.status === "completed" &&
        extractedFromJob &&
        !hasData &&
        !hasBorderLinesData &&
        !borderLinesLoading && (
        <Card className="glass-card p-6 border-dashed">
          <p className="text-sm text-muted-foreground text-center">
            Aucune ligne de tableau n&apos;a été extraite pour ce document.
          </p>
        </Card>
      )}

      {/* Completed but no normalized lines yet (e.g. migration not applied) */}
      {selectedJob &&
        selectedJob.status === "completed" &&
        !borderLinesLoading &&
        !hasBorderLinesData &&
        hasData &&
        extractedFromJob && (
          <p className="text-xs text-muted-foreground px-1">
            Les lignes normalisées apparaîtront ici après application de la migration Supabase{" "}
            <code className="text-[10px]">20260317150000_border_lines.sql</code> et un nouvel import.
          </p>
        )}

      {/* Still processing */}
      {selectedJob && (selectedJob.status === "created" || selectedJob.status === "processing") && (
        <Card className="glass-card p-6">
          <div className="flex items-center gap-3">
            <Loader2 className="w-5 h-5 animate-spin text-primary" />
            <p className="text-sm text-muted-foreground">
              Extraction de <span className="font-medium">{selectedJob.file_name}</span> en cours…
            </p>
          </div>
        </Card>
      )}

      <Dialog
        open={editSession !== null}
        onOpenChange={(open) => {
          if (!open) closeEditDialog();
        }}
      >
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          {editSession && (
            <>
              <DialogHeader>
                <DialogTitle>Corriger la ligne</DialogTitle>
                <DialogDescription>
                  Confiance actuelle :{" "}
                  <span className="font-medium text-foreground">
                    {confidencePercentLabel(confidenceScoreNum(editSession.line.confidence_score))}
                  </span>
                  . Après enregistrement, le score sera fixé à 100&nbsp;% (saisie manuelle validée).
                </DialogDescription>
              </DialogHeader>
              <div className="grid gap-4 sm:grid-cols-2 py-2">
                <div className="space-y-2 sm:col-span-2">
                  <Label htmlFor="bl-line-type">Type de ligne</Label>
                  <Select
                    value={editSession.form.line_type}
                    onValueChange={(v) =>
                      setEditSession((s) =>
                        s ? { ...s, form: { ...s.form, line_type: v } } : null
                      )
                    }
                  >
                    <SelectTrigger id="bl-line-type">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="COMMISSION">COMMISSION</SelectItem>
                      <SelectItem value="DE-COMMISSION">DE-COMMISSION</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="bl-policy">N° police</Label>
                  <Input
                    id="bl-policy"
                    value={editSession.form.policy_number}
                    onChange={(e) =>
                      setEditSession((s) =>
                        s ? { ...s, form: { ...s.form, policy_number: e.target.value } } : null
                      )
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="bl-insured">Assuré</Label>
                  <Input
                    id="bl-insured"
                    value={editSession.form.insured_name}
                    onChange={(e) =>
                      setEditSession((s) =>
                        s ? { ...s, form: { ...s.form, insured_name: e.target.value } } : null
                      )
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="bl-product">Code produit</Label>
                  <Input
                    id="bl-product"
                    value={editSession.form.product_code}
                    onChange={(e) =>
                      setEditSession((s) =>
                        s ? { ...s, form: { ...s.form, product_code: e.target.value } } : null
                      )
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="bl-insurer">Assureur</Label>
                  <Input
                    id="bl-insurer"
                    value={editSession.form.insurer_name}
                    onChange={(e) =>
                      setEditSession((s) =>
                        s ? { ...s, form: { ...s.form, insurer_name: e.target.value } } : null
                      )
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="bl-effect">Date d&apos;effet</Label>
                  <Input
                    id="bl-effect"
                    value={editSession.form.effect_date}
                    onChange={(e) =>
                      setEditSession((s) =>
                        s ? { ...s, form: { ...s.form, effect_date: e.target.value } } : null
                      )
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="bl-term">Date de fin</Label>
                  <Input
                    id="bl-term"
                    value={editSession.form.termination_date}
                    onChange={(e) =>
                      setEditSession((s) =>
                        s ? { ...s, form: { ...s.form, termination_date: e.target.value } } : null
                      )
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="bl-premium">Prime brute</Label>
                  <Input
                    id="bl-premium"
                    inputMode="decimal"
                    value={editSession.form.gross_premium}
                    onChange={(e) =>
                      setEditSession((s) =>
                        s ? { ...s, form: { ...s.form, gross_premium: e.target.value } } : null
                      )
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="bl-comm">Commission brute</Label>
                  <Input
                    id="bl-comm"
                    inputMode="decimal"
                    value={editSession.form.gross_commission}
                    onChange={(e) =>
                      setEditSession((s) =>
                        s ? { ...s, form: { ...s.form, gross_commission: e.target.value } } : null
                      )
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="bl-rate">Taux commission (%)</Label>
                  <Input
                    id="bl-rate"
                    inputMode="decimal"
                    value={editSession.form.commission_rate_pct}
                    onChange={(e) =>
                      setEditSession((s) =>
                        s ? { ...s, form: { ...s.form, commission_rate_pct: e.target.value } } : null
                      )
                    }
                  />
                </div>
                <div className="space-y-2 sm:col-span-2">
                  <Label htmlFor="bl-reason">Motif / annulation</Label>
                  <Input
                    id="bl-reason"
                    value={editSession.form.cancellation_reason}
                    onChange={(e) =>
                      setEditSession((s) =>
                        s ? { ...s, form: { ...s.form, cancellation_reason: e.target.value } } : null
                      )
                    }
                  />
                </div>
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={closeEditDialog} disabled={savingEdit}>
                  Annuler
                </Button>
                <Button type="button" onClick={() => void saveEditLine()} disabled={savingEdit}>
                  {savingEdit ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Enregistrement…
                    </>
                  ) : (
                    "Enregistrer"
                  )}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      <ContractPickerDialog
        open={pickerLine !== null}
        onOpenChange={(open) => {
          if (!open) setPickerLine(null);
        }}
        borderLine={
          pickerLine
            ? {
                id: pickerLine.id,
                policy_number: pickerLine.policy_number,
                insured_name: pickerLine.insured_name,
              }
            : null
        }
        onLinked={() => {
          setPickerLine(null);
          if (selectedJobId) void fetchBorderLinesForJob(selectedJobId);
        }}
      />
    </div>
  );
}