import { useState, useCallback, useRef } from "react";
import { Upload, FileText, CheckCircle2, AlertCircle, Loader2, History, RefreshCw, ChevronDown } from "lucide-react";
import { toast } from "sonner";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { bff } from "@/lib/bff/client";
import { apiPostFormData } from "@/lib/apiClient";
import { getUser } from "@/lib/auth";
import { getFileKind } from "@/lib/documentTableExtract";
import { extractTables, type BorderLine } from "@/lib/extractDocumentTables";
import DeCommissionPanel from "./DeCommissionPanel";
import CommissionRedistributionPanel from "./CommissionRedistributionPanel";

// ─── Types ────────────────────────────────────────────────────────────────────

interface ParsedBorderRow {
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
}

export interface BorderLineRecord extends ParsedBorderRow {
  id: string;
  border_import_id: string;
  reconciliation_status: "OK_100" | "TO_REVIEW" | null;
  decommission_confirmed_at: string | null;
  created_at: string;
}

interface BorderImportRecord {
  id: string;
  file_name: string | null;
  file_kind: string;
  imported_at: string;
  status: string;
  line_count: number;
}

interface CommissionLineSimple {
  id: string;
  client_name: string;
  company_name: string;
  commission_amount: number;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function formatCurrency(v: number | null | undefined): string {
  if (v == null) return "—";
  return new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 2 }).format(v);
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("fr-FR", { day: "2-digit", month: "short", year: "numeric" });
}

function normalise(s: string | null | undefined): string {
  return (s ?? "").toLowerCase().trim().replace(/[^a-z0-9]/g, "");
}

function borderLineToParsedRow(bl: BorderLine): ParsedBorderRow {
  return {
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
  };
}

/** Compare insurer-imported commission amount against known commission_line amount (±1% tolerance). */
function computeReconciliationStatus(
  row: ParsedBorderRow,
  commissionLines: CommissionLineSimple[]
): "OK_100" | "TO_REVIEW" {
  if (row.gross_commission == null) return "TO_REVIEW";

  const nameNorm = normalise(row.insured_name);
  const compNorm = normalise(row.insurer_name);

  const match = commissionLines.find((cl) => {
    const clName = normalise(cl.client_name);
    const clComp = normalise(cl.company_name);
    const nameOk = nameNorm && clName && (clName.includes(nameNorm) || nameNorm.includes(clName));
    const compOk = compNorm && clComp && (clComp.includes(compNorm) || compNorm.includes(clComp));
    return nameOk || compOk;
  });

  if (!match) return "TO_REVIEW";

  const diff = Math.abs(row.gross_commission - match.commission_amount);
  const tolerance = Math.abs(match.commission_amount) * 0.01;
  return diff <= tolerance ? "OK_100" : "TO_REVIEW";
}

// ─── Sub-components ──────────────────────────────────────────────────────────

function ReconciliationBadge({ status }: { status: "OK_100" | "TO_REVIEW" | null }) {
  if (status === "OK_100") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500 bg-[#0e0e0e] px-3 py-1 text-[10px] font-black uppercase tracking-wide text-emerald-400 shadow-[0_0_10px_rgba(16,185,129,0.12)]">
        <CheckCircle2 className="h-3 w-3 shrink-0" />
        OK 100%
      </span>
    );
  }
  if (status === "TO_REVIEW") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400 bg-[#0e0e0e] px-3 py-1 text-[10px] font-black uppercase tracking-wide text-amber-400">
        <AlertCircle className="h-3 w-3 shrink-0" />
        TO REVIEW
      </span>
    );
  }
  return (
    <span className="inline-flex rounded-full border border-white/10 bg-[#0e0e0e] px-3 py-1 text-[10px] font-black uppercase tracking-wide text-neutral-500">
      —
    </span>
  );
}

function LineTypeBadge({ lineType }: { lineType: string }) {
  if (lineType === "DE-COMMISSION") {
    return (
      <span className="inline-flex rounded-full border border-red-500/50 bg-[#0e0e0e] px-3 py-1 text-[10px] font-black uppercase tracking-wide text-red-400">
        DE-COMMISSION
      </span>
    );
  }
  return (
    <span className="inline-flex rounded-full border border-neutral-500/50 bg-[#0e0e0e] px-3 py-1 text-[10px] font-black uppercase tracking-wide text-neutral-300">
      COMMISSION
    </span>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

interface Props {
  cabinetId: string;
}

export default function BordereauImportTab({ cabinetId }: Props) {
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [selectedImportId, setSelectedImportId] = useState<string | null>(null);
  const [expandedDeComId, setExpandedDeComId] = useState<string | null>(null);
  const [redistributionLine, setRedistributionLine] = useState<BorderLineRecord | null>(null);

  // ── Fetch import history ──────────────────────────────────────────────────
  const { data: imports = [], refetch: refetchImports } = useQuery<BorderImportRecord[]>({
    queryKey: ["border_imports", cabinetId],
    queryFn: async () => {
      const { data } = await bff
        .from("border_imports")
        .select("id, file_name, file_kind, imported_at, status, line_count")
        .order("imported_at", { ascending: false })
        .limit(20);
      return (data as BorderImportRecord[]) ?? [];
    },
  });

  // ── Fetch lines for selected import ────────────────────────────────────────
  const { data: borderLines = [], refetch: refetchLines } = useQuery<BorderLineRecord[]>({
    queryKey: ["border_lines", selectedImportId],
    enabled: !!selectedImportId,
    queryFn: async () => {
      if (!selectedImportId) return [];
      const { data } = await bff
        .from("border_lines")
        .select("*")
        .eq("border_import_id", selectedImportId)
        .order("created_at", { ascending: true });
      return (data as BorderLineRecord[]) ?? [];
    },
  });

  // ── Fetch cabinet commission lines for reconciliation ──────────────────────
  const { data: commissionLines = [] } = useQuery<CommissionLineSimple[]>({
    queryKey: ["commission_lines_for_reconciliation", cabinetId],
    queryFn: async () => {
      const { data } = await bff
        .from("commission_lines")
        .select("id, client_name, company_name, commission_amount")
        .order("created_at", { ascending: false })
        .limit(2000);
      return (data as CommissionLineSimple[]) ?? [];
    },
  });

  // ── File upload + parse + save ────────────────────────────────────────────
  const handleFiles = useCallback(
    async (files: FileList | File[]) => {
      const file = Array.from(files)[0];
      if (!file) return;

      const kind = getFileKind(file);
      if (!kind) {
        toast.error("Format non pris en charge", {
          description: "Utilisez PDF, images (PNG, JPG…), CSV, Excel (XLS, XLSX) ou XML.",
        });
        return;
      }

      const useBackendParser = kind === "csv" || kind === "xlsx";
      const maxBytes = useBackendParser ? 10 * 1024 * 1024 : 20 * 1024 * 1024;
      if (file.size > maxBytes) {
        toast.error("Fichier trop volumineux", {
          description: useBackendParser ? "Maximum 10 Mo pour CSV/Excel" : "Maximum 20 Mo pour ce type de fichier",
        });
        return;
      }

      setIsUploading(true);
      try {
        // 1. Parse — fast path: CSV/Excel on backend; other formats (PDF, images, XML) via client + IA
        let result: { rows: ParsedBorderRow[]; detectedEncoding: string };
        if (useBackendParser) {
          const form = new FormData();
          form.append("file", file);
          result = await apiPostFormData<{ rows: ParsedBorderRow[]; detectedEncoding: string }>(
            "/bordereaux/upload",
            form
          );
        } else {
          const extracted = await extractTables(file, kind);
          if (!extracted.borderLines.length) {
            toast.warning("Aucune ligne trouvée dans le document");
            return;
          }
          result = {
            rows: extracted.borderLines.map(borderLineToParsedRow),
            detectedEncoding: "IA (extraction document)",
          };
        }

        if (!result.rows.length) {
          toast.warning("Aucune ligne trouvée dans le fichier");
          return;
        }

        // 2. Reconcile client-side
        const reconciledRows = result.rows.map((row) => ({
          ...row,
          reconciliation_status: computeReconciliationStatus(row, commissionLines),
        }));

        const okCount = reconciledRows.filter((r) => r.reconciliation_status === "OK_100").length;
        const reviewCount = reconciledRows.filter((r) => r.reconciliation_status === "TO_REVIEW").length;

        setIsSaving(true);
        // 3. Save border_import
        const user = await getUser();
        if (!user) { toast.error("Non connecté"); return; }

        const fileKindLabel = (() => {
          if (useBackendParser) {
            const n = file.name.toLowerCase();
            if (n.endsWith(".xlsx")) return "xlsx";
            if (n.endsWith(".xls")) return "xls";
            return "csv";
          }
          return kind;
        })();

        const { data: imp, error: impErr } = await bff
          .from("border_imports")
          .insert({
            user_id: user.id,
            file_name: file.name,
            file_kind: fileKindLabel,
            status: "imported",
            line_count: reconciledRows.length,
          })
          .select("id")
          .single();

        if (impErr || !imp?.id) {
          toast.error("Erreur lors de la création de l'import", { description: (impErr as any)?.message });
          return;
        }

        const importId = imp.id as string;

        // 4. Save border_lines with reconciliation_status
        const rows = reconciledRows.map((r) => ({
          border_import_id: importId,
          policy_number: r.policy_number,
          insured_name: r.insured_name,
          product_code: r.product_code,
          insurer_name: r.insurer_name,
          effect_date: r.effect_date,
          termination_date: r.termination_date,
          gross_premium: r.gross_premium,
          gross_commission: r.gross_commission,
          commission_rate_pct: r.commission_rate_pct,
          line_type: r.line_type,
          cancellation_reason: r.cancellation_reason,
          reconciliation_status: r.reconciliation_status,
          confidence_score: 1,
          match_status: "UNMATCHED",
        }));

        const { error: linesErr } = await bff.from("border_lines").insert(rows);
        if (linesErr) {
          toast.error("Erreur lors de la sauvegarde des lignes", { description: (linesErr as any)?.message });
          return;
        }

        toast.success(`${reconciledRows.length} lignes importées`, {
          description: `${okCount} OK 100% · ${reviewCount} à vérifier · Encodage: ${result.detectedEncoding}`,
        });

        setSelectedImportId(importId);
        void refetchImports();
        void queryClient.invalidateQueries({ queryKey: ["border_lines", importId] });
      } catch (err: unknown) {
        toast.error("Erreur lors de l'import", { description: err instanceof Error ? err.message : "Erreur inconnue" });
      } finally {
        setIsUploading(false);
        setIsSaving(false);
      }
    },
    [commissionLines, refetchImports, queryClient]
  );

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragging(false);
      if (e.dataTransfer.files?.length) void handleFiles(e.dataTransfer.files);
    },
    [handleFiles]
  );

  const handleLineConfirmed = useCallback(() => {
    void refetchLines();
    setExpandedDeComId(null);
  }, [refetchLines]);

  // ── Stats ──────────────────────────────────────────────────────────────────
  const okCount = borderLines.filter((l) => l.reconciliation_status === "OK_100").length;
  const reviewCount = borderLines.filter((l) => l.reconciliation_status === "TO_REVIEW").length;
  const deComCount = borderLines.filter((l) => l.line_type === "DE-COMMISSION").length;
  const validatedTotal = borderLines
    .filter((l) => l.line_type === "COMMISSION" && l.decommission_confirmed_at !== undefined)
    .reduce((s, l) => s + (l.gross_commission ?? 0), 0);

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      {/* ── Drop Zone ── */}
      <div
        onDrop={handleDrop}
        onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
        onDragLeave={() => setIsDragging(false)}
        onClick={() => fileInputRef.current?.click()}
        className={`relative flex flex-col items-center justify-center gap-4 rounded-2xl border-2 border-dashed p-10 cursor-pointer transition-all ${
          isDragging
            ? "border-[#c9a96e] bg-[#c9a96e]/5"
            : "border-white/10 bg-[#0d0d0d] hover:border-[#c9a96e]/40 hover:bg-[#c9a96e]/5"
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          className="hidden"
          onChange={(e) => { if (e.target.files?.length) void handleFiles(e.target.files); e.target.value = ""; }}
        />
        {isUploading || isSaving ? (
          <Loader2 className="w-10 h-10 text-[#c9a96e] animate-spin" />
        ) : (
          <Upload className="w-10 h-10 text-[#c9a96e]/60" />
        )}
        <div className="text-center">
          <p className="text-sm font-black text-white uppercase tracking-widest">
            {isUploading ? "Analyse du fichier..." : isSaving ? "Sauvegarde..." : "Déposer un bordereau assureur"}
          </p>
          <p className="text-[10px] text-gray-500 font-bold mt-1 uppercase tracking-widest">
            Tous formats — PDF, images, CSV, Excel, XML — extraction IA · 10 Mo (tableurs) / 20 Mo (autres)
          </p>
        </div>
      </div>

      {/* ── Import History ── */}
      {imports.length > 0 && (
        <div className="bg-[#0d0d0d] border border-white/5 rounded-2xl overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-white/5">
            <div className="flex items-center gap-3">
              <History className="w-4 h-4 text-gray-500" />
              <span className="text-[10px] font-black uppercase tracking-widest text-gray-500">Historique des imports</span>
            </div>
            <button
              onClick={() => void refetchImports()}
              className="text-gray-600 hover:text-white transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="divide-y divide-white/5">
            {imports.map((imp) => (
              <button
                key={imp.id}
                onClick={() => setSelectedImportId(imp.id === selectedImportId ? null : imp.id)}
                className={`w-full flex items-center justify-between px-5 py-3 text-left hover:bg-white/[0.02] transition-colors ${
                  selectedImportId === imp.id ? "bg-[#c9a96e]/5 border-l-2 border-l-[#c9a96e]" : ""
                }`}
              >
                <div className="flex items-center gap-3">
                  <FileText className="w-4 h-4 text-gray-600 shrink-0" />
                  <div>
                    <p className="text-xs font-black text-white">{imp.file_name ?? "Fichier sans nom"}</p>
                    <p className="text-[10px] text-gray-500 font-bold uppercase mt-0.5">
                      {formatDate(imp.imported_at)} · {imp.line_count} lignes · {imp.file_kind.toUpperCase()}
                    </p>
                  </div>
                </div>
                <ChevronDown
                  className={`w-4 h-4 text-gray-600 transition-transform ${selectedImportId === imp.id ? "rotate-180" : ""}`}
                />
              </button>
            ))}
          </div>
        </div>
      )}

      {/* ── Lines Table ── */}
      {selectedImportId && (
        <div className="space-y-4">
          {/* Stats bar */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-[#0d0d0d] border border-white/5 rounded-2xl p-4">
              <p className="text-[10px] font-black text-gray-500 uppercase tracking-widest">Total lignes</p>
              <p className="text-2xl font-black text-white mt-1">{borderLines.length}</p>
            </div>
            <div className="bg-[#0d0d0d] border border-emerald-500/20 rounded-2xl p-4">
              <p className="text-[10px] font-black text-emerald-500 uppercase tracking-widest">OK 100%</p>
              <p className="text-2xl font-black text-emerald-400 mt-1">{okCount}</p>
            </div>
            <div className="bg-[#0d0d0d] border border-amber-500/20 rounded-2xl p-4">
              <p className="text-[10px] font-black text-amber-500 uppercase tracking-widest">À vérifier</p>
              <p className="text-2xl font-black text-amber-400 mt-1">{reviewCount}</p>
            </div>
            <div className="bg-[#0d0d0d] border border-red-500/20 rounded-2xl p-4">
              <p className="text-[10px] font-black text-red-500 uppercase tracking-widest">Dé-commission</p>
              <p className="text-2xl font-black text-red-400 mt-1">{deComCount}</p>
            </div>
          </div>

          {/* Total validated */}
          <div className="flex justify-end">
            <div className="bg-[#0d0d0d] border border-[#c9a96e]/20 rounded-2xl px-5 py-3 flex items-center gap-3">
              <p className="text-[10px] font-black text-[#c9a96e] uppercase tracking-widest">Total commissions</p>
              <p className="text-xl font-black text-[#c9a96e]">{formatCurrency(validatedTotal)}</p>
            </div>
          </div>

          {/* Table */}
          <div className="max-h-[65vh] overflow-auto rounded-2xl border border-white/10 bg-[#121212]">
            <table className="w-max min-w-full text-sm">
              <thead className="sticky top-0 z-10 bg-black/80 backdrop-blur">
                <tr className="border-b border-white/10">
                  <th className="h-12 px-5 text-left text-[10px] font-black uppercase tracking-widest text-gray-500">Statut</th>
                  <th className="h-12 px-5 text-left text-[10px] font-black uppercase tracking-widest text-gray-500">Type</th>
                  <th className="h-12 px-5 text-left text-[10px] font-black uppercase tracking-widest text-gray-500">N° Police</th>
                  <th className="h-12 px-5 text-left text-[10px] font-black uppercase tracking-widest text-gray-500">Client / Produit</th>
                  <th className="h-12 px-5 text-left text-[10px] font-black uppercase tracking-widest text-gray-500">Assureur</th>
                  <th className="h-12 px-5 text-right text-[10px] font-black uppercase tracking-widest text-gray-500">Prime</th>
                  <th className="h-12 px-5 text-right text-[10px] font-black uppercase tracking-widest text-gray-500">Commission</th>
                  <th className="h-12 px-5 text-center text-[10px] font-black uppercase tracking-widest text-gray-500">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {borderLines.map((line) => (
                  <>
                    <tr
                      key={line.id}
                      className={`transition-colors group hover:bg-white/[0.02] ${
                        line.line_type === "DE-COMMISSION" ? "bg-red-500/[0.02]" : ""
                      } ${expandedDeComId === line.id ? "bg-white/[0.03]" : ""}`}
                    >
                      <td className="px-5 py-4">
                        <ReconciliationBadge status={line.reconciliation_status} />
                      </td>
                      <td className="px-5 py-4">
                        <LineTypeBadge lineType={line.line_type} />
                      </td>
                      <td className="px-5 py-4">
                        <p className="font-black text-white text-xs">{line.policy_number ?? "—"}</p>
                      </td>
                      <td className="px-5 py-4">
                        <p className="font-black text-white text-xs">{line.insured_name ?? "—"}</p>
                        {line.product_code && (
                          <p className="text-[10px] text-gray-500 font-bold mt-0.5">{line.product_code}</p>
                        )}
                      </td>
                      <td className="px-5 py-4">
                        <p className="text-xs font-bold text-gray-400">{line.insurer_name ?? "—"}</p>
                      </td>
                      <td className="px-5 py-4 text-right">
                        <p className="font-black text-white tabular-nums">{formatCurrency(line.gross_premium)}</p>
                      </td>
                      <td className="px-5 py-4 text-right">
                        <p className={`font-black tabular-nums text-base ${line.line_type === "DE-COMMISSION" ? "text-red-400" : "text-[#c9a96e]"}`}>
                          {formatCurrency(line.gross_commission)}
                        </p>
                      </td>
                      <td className="px-5 py-4 text-center">
                        {line.line_type === "DE-COMMISSION" ? (
                          <button
                            onClick={() => setExpandedDeComId(expandedDeComId === line.id ? null : line.id)}
                            className={`px-4 py-1.5 rounded-xl text-[9px] font-black uppercase border transition-all flex items-center gap-1.5 mx-auto ${
                              line.decommission_confirmed_at
                                ? "bg-green-500/10 text-green-400 border-green-500/30"
                                : "bg-red-500/10 text-red-400 border-red-500/30 hover:bg-red-500/20"
                            }`}
                          >
                            {line.decommission_confirmed_at ? (
                              <><CheckCircle2 className="w-3 h-3" /> Confirmé</>
                            ) : (
                              <><AlertCircle className="w-3 h-3" /> Justifier</>
                            )}
                          </button>
                        ) : (
                          <button
                            onClick={() => setRedistributionLine(line)}
                            className="px-4 py-1.5 rounded-xl text-[9px] font-black uppercase border border-[#c9a96e]/30 bg-[#c9a96e]/10 text-[#c9a96e] hover:bg-[#c9a96e]/20 transition-all mx-auto flex items-center gap-1.5"
                          >
                            Répartir
                          </button>
                        )}
                      </td>
                    </tr>

                    {/* Inline DE-COMMISSION panel */}
                    {line.line_type === "DE-COMMISSION" && expandedDeComId === line.id && (
                      <tr key={`decom-${line.id}`} className="bg-red-500/[0.04]">
                        <td colSpan={8} className="px-5 py-0">
                          <DeCommissionPanel
                            borderLineId={line.id}
                            existingReason={line.cancellation_reason}
                            alreadyConfirmed={!!line.decommission_confirmed_at}
                            onConfirmed={handleLineConfirmed}
                            onClose={() => setExpandedDeComId(null)}
                          />
                        </td>
                      </tr>
                    )}
                  </>
                ))}
              </tbody>
            </table>

            {borderLines.length === 0 && (
              <div className="py-16 text-center text-gray-500 text-xs font-black uppercase tracking-widest">
                Sélectionnez un import pour voir les lignes
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── Redistribution Panel ── */}
      {redistributionLine && (
        <CommissionRedistributionPanel
          cabinetId={cabinetId}
          borderLine={redistributionLine}
          onClose={() => setRedistributionLine(null)}
          onSaved={() => {
            setRedistributionLine(null);
            void refetchLines();
          }}
        />
      )}
    </div>
  );
}
