import { useState, useMemo, useCallback } from "react";
import { X, Plus, Trash2, Users, TrendingUp, AlertCircle, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useCommissionSplits, useCabinetMembers, useSaveCommissionSplits } from "@/hooks/useCommissionSplits";
import type { BorderLineRecord } from "./BordereauImportTab";

// ─── Types ────────────────────────────────────────────────────────────────────

const PCT_FIELDS = ["part_pct", "prec_pct", "vers_pct", "arb_pct", "gest_pct", "cie_pct"] as const;
type PctField = typeof PCT_FIELDS[number];

const PCT_LABELS: Record<PctField, string> = {
  part_pct: "PART",
  prec_pct: "PREC",
  vers_pct: "VERS",
  arb_pct: "ARB",
  gest_pct: "GEST",
  cie_pct: "CIE",
};

interface MemberRow {
  profileId: string;
  part_pct: string;
  prec_pct: string;
  vers_pct: string;
  arb_pct: string;
  gest_pct: string;
  cie_pct: string;
}

function emptyRow(profileId: string): MemberRow {
  return { profileId, part_pct: "0", prec_pct: "0", vers_pct: "0", arb_pct: "0", gest_pct: "0", cie_pct: "0" };
}

function parsePct(v: string): number {
  const n = parseFloat(v.replace(",", "."));
  return isFinite(n) ? Math.max(0, Math.min(100, n)) : 0;
}

function rowTotal(row: MemberRow): number {
  return PCT_FIELDS.reduce((s, f) => s + parsePct(row[f]), 0);
}

function formatCurrency(v: number): string {
  return new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 2 }).format(v);
}

// ─── Component ────────────────────────────────────────────────────────────────

interface Props {
  cabinetId: string;
  borderLine: BorderLineRecord;
  onClose: () => void;
  onSaved: () => void;
}

export default function CommissionRedistributionPanel({ cabinetId, borderLine, onClose, onSaved }: Props) {
  const totalCommission = borderLine.gross_commission ?? 0;

  const { data: existingSplits = [] } = useCommissionSplits(borderLine.id);
  const { data: members = [], isLoading: membersLoading } = useCabinetMembers(cabinetId);
  const saveCommissionSplits = useSaveCommissionSplits();

  const [rows, setRows] = useState<MemberRow[]>(() => {
    if (existingSplits.length > 0) {
      return existingSplits.map((s) => ({
        profileId: s.profile_id,
        part_pct: String(s.part_pct),
        prec_pct: String(s.prec_pct),
        vers_pct: String(s.vers_pct),
        arb_pct:  String(s.arb_pct),
        gest_pct: String(s.gest_pct),
        cie_pct:  String(s.cie_pct),
      }));
    }
    return [];
  });

  const [selectedProfileId, setSelectedProfileId] = useState<string>("");

  // ── Live counters ──────────────────────────────────────────────────────────
  const distributedPct = useMemo(() => rows.reduce((s, r) => s + rowTotal(r), 0), [rows]);
  const remainingPct = 100 - distributedPct;
  const distributedAmount = (distributedPct / 100) * totalCommission;
  const remainingAmount = totalCommission - distributedAmount;
  const isBalanced = Math.abs(remainingPct) < 0.001;

  const availableMembers = useMemo(
    () => members.filter((m) => !rows.some((r) => r.profileId === m.id)),
    [members, rows]
  );

  const getMemberLabel = useCallback(
    (profileId: string) => {
      const m = members.find((x) => x.id === profileId);
      if (!m) return profileId;
      const name = [m.first_name, m.last_name].filter(Boolean).join(" ").trim() || "Membre";
      const roleLabel = m.role === "mandataire" ? "Mandataire" : m.role === "manager" ? "Manager" : m.role ?? "Membre";
      return `${name} · ${roleLabel}`;
    },
    [members]
  );

  // ── Handlers ──────────────────────────────────────────────────────────────
  const handleAddMember = () => {
    if (!selectedProfileId) return;
    setRows((prev) => [...prev, emptyRow(selectedProfileId)]);
    setSelectedProfileId("");
  };

  const handleRemoveMember = (profileId: string) => {
    setRows((prev) => prev.filter((r) => r.profileId !== profileId));
  };

  const handlePctChange = (profileId: string, field: PctField, value: string) => {
    setRows((prev) =>
      prev.map((r) => (r.profileId === profileId ? { ...r, [field]: value } : r))
    );
  };

  const handleSave = async () => {
    if (!isBalanced) {
      toast.error("La répartition doit totaliser 100%", {
        description: `Il reste ${remainingPct.toFixed(2)}% à répartir`,
      });
      return;
    }
    if (rows.length === 0) {
      toast.error("Ajoutez au moins un membre avant de sauvegarder");
      return;
    }

    const payload = rows.map((r) => ({
      border_line_id: borderLine.id,
      profile_id: r.profileId,
      cabinet_id: cabinetId,
      part_pct: parsePct(r.part_pct),
      prec_pct: parsePct(r.prec_pct),
      vers_pct: parsePct(r.vers_pct),
      arb_pct:  parsePct(r.arb_pct),
      gest_pct: parsePct(r.gest_pct),
      cie_pct:  parsePct(r.cie_pct),
      amount: (rowTotal(r) / 100) * totalCommission,
      confirmed_at: new Date().toISOString(),
    }));

    try {
      await saveCommissionSplits.mutateAsync(payload);
      toast.success("Répartition sauvegardée", {
        description: `${rows.length} membre(s) — ${formatCurrency(totalCommission)} distribué`,
      });
      onSaved();
    } catch (err: unknown) {
      toast.error("Erreur lors de la sauvegarde", {
        description: err instanceof Error ? err.message : "Erreur inconnue",
      });
    }
  };

  return (
    <Sheet open onOpenChange={(open) => { if (!open) onClose(); }}>
      <SheetContent
        side="right"
        className="w-full max-w-2xl bg-[#0a0a0a] border-l border-white/10 p-0 overflow-y-auto"
      >
        {/* Header */}
        <SheetHeader className="px-6 pt-6 pb-4 border-b border-white/10">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#c9a96e]/10 flex items-center justify-center">
                <TrendingUp className="w-5 h-5 text-[#c9a96e]" />
              </div>
              <div>
                <SheetTitle className="text-sm font-black text-white uppercase tracking-widest">
                  Répartition Commission
                </SheetTitle>
                <p className="text-[10px] text-gray-500 font-bold mt-0.5">
                  {borderLine.policy_number ?? "—"} · {borderLine.insured_name ?? "—"}
                </p>
              </div>
            </div>
            <button onClick={onClose} className="text-gray-600 hover:text-white transition-colors">
              <X className="w-5 h-5" />
            </button>
          </div>
        </SheetHeader>

        <div className="px-6 py-6 space-y-6">
          {/* Commission amount */}
          <div className="bg-[#111] border border-[#c9a96e]/20 rounded-2xl px-5 py-4 flex items-center justify-between">
            <div>
              <p className="text-[10px] font-black text-[#c9a96e] uppercase tracking-widest">Commission totale</p>
              <p className="text-2xl font-black text-white mt-0.5">{formatCurrency(totalCommission)}</p>
              {borderLine.insurer_name && (
                <p className="text-[10px] text-gray-500 font-bold mt-1">{borderLine.insurer_name}</p>
              )}
            </div>
            <div className="text-right">
              <p className="text-[10px] font-black text-gray-500 uppercase tracking-widest">Taux</p>
              <p className="text-lg font-black text-gray-300">
                {borderLine.commission_rate_pct != null ? `${borderLine.commission_rate_pct}%` : "—"}
              </p>
            </div>
          </div>

          {/* Distributed / Remaining counters */}
          <div className="grid grid-cols-2 gap-4">
            <div className={`rounded-2xl p-4 border ${distributedPct > 0 ? "border-emerald-500/20 bg-emerald-500/5" : "border-white/5 bg-[#0d0d0d]"}`}>
              <p className="text-[10px] font-black uppercase tracking-widest text-gray-500">Distribué</p>
              <p className={`text-xl font-black mt-1 ${distributedPct > 0 ? "text-emerald-400" : "text-gray-600"}`}>
                {distributedPct.toFixed(2)}%
              </p>
              <p className="text-[10px] font-bold text-gray-600 tabular-nums mt-0.5">{formatCurrency(distributedAmount)}</p>
            </div>
            <div className={`rounded-2xl p-4 border ${isBalanced ? "border-emerald-500/20 bg-emerald-500/5" : Math.abs(remainingPct) > 0 ? "border-amber-500/20 bg-amber-500/5" : "border-white/5 bg-[#0d0d0d]"}`}>
              <p className="text-[10px] font-black uppercase tracking-widest text-gray-500">Restant</p>
              <p className={`text-xl font-black mt-1 ${isBalanced ? "text-emerald-400" : "text-amber-400"}`}>
                {remainingPct.toFixed(2)}%
              </p>
              <p className="text-[10px] font-bold text-gray-600 tabular-nums mt-0.5">{formatCurrency(remainingAmount)}</p>
            </div>
          </div>

          {!isBalanced && rows.length > 0 && (
            <div className="flex items-center gap-2 bg-amber-500/10 border border-amber-500/20 rounded-xl px-4 py-3">
              <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
              <p className="text-[10px] font-black text-amber-400 uppercase">
                La répartition doit totaliser exactement 100% pour pouvoir sauvegarder
              </p>
            </div>
          )}

          {isBalanced && rows.length > 0 && (
            <div className="flex items-center gap-2 bg-emerald-500/10 border border-emerald-500/20 rounded-xl px-4 py-3">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <p className="text-[10px] font-black text-emerald-400 uppercase">
                Répartition complète — prêt à sauvegarder
              </p>
            </div>
          )}

          {/* Add member */}
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-gray-500" />
              <span className="text-[10px] font-black uppercase tracking-widest text-gray-500">Ajouter un membre</span>
            </div>
            <div className="flex gap-3">
              <Select
                value={selectedProfileId}
                onValueChange={setSelectedProfileId}
                disabled={membersLoading || availableMembers.length === 0}
              >
                <SelectTrigger className="flex-1 bg-[#050505] border-white/10 text-white text-xs font-bold">
                  <SelectValue
                    placeholder={
                      membersLoading
                        ? "Chargement..."
                        : availableMembers.length === 0
                        ? "Tous les membres ajoutés"
                        : "Sélectionner un profil..."
                    }
                  />
                </SelectTrigger>
                <SelectContent className="bg-[#111] border-white/10">
                  {availableMembers.map((m) => (
                    <SelectItem key={m.id} value={m.id} className="text-white text-xs font-bold">
                      {[m.first_name, m.last_name].filter(Boolean).join(" ") || "Membre sans nom"}
                      {m.role && <span className="ml-2 text-gray-500 text-[10px]">· {m.role}</span>}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button
                onClick={handleAddMember}
                disabled={!selectedProfileId}
                size="sm"
                className="bg-[#c9a96e]/20 text-[#c9a96e] border border-[#c9a96e]/30 hover:bg-[#c9a96e]/30 font-black text-[10px] uppercase"
              >
                <Plus className="w-4 h-4" />
              </Button>
            </div>
          </div>

          {/* Member rows */}
          {rows.length > 0 && (
            <div className="space-y-3">
              {/* Column headers */}
              <div className="grid grid-cols-[1fr_repeat(6,_52px)_32px] gap-2 px-1">
                <div />
                {PCT_FIELDS.map((f) => (
                  <div key={f} className="text-[9px] font-black uppercase tracking-widest text-gray-600 text-center">
                    {PCT_LABELS[f]}
                  </div>
                ))}
                <div />
              </div>

              {rows.map((row) => {
                const total = rowTotal(row);
                const amount = (total / 100) * totalCommission;
                return (
                  <div
                    key={row.profileId}
                    className="bg-[#0d0d0d] border border-white/5 rounded-2xl p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-xs font-black text-white">{getMemberLabel(row.profileId)}</p>
                        <p className="text-[10px] text-gray-500 font-bold tabular-nums mt-0.5">
                          {total.toFixed(2)}% · {formatCurrency(amount)}
                        </p>
                      </div>
                      <button
                        onClick={() => handleRemoveMember(row.profileId)}
                        className="text-gray-600 hover:text-red-400 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    {/* 6 % inputs */}
                    <div className="grid grid-cols-6 gap-2">
                      {PCT_FIELDS.map((field) => (
                        <div key={field} className="space-y-1">
                          <label className="text-[9px] font-black uppercase tracking-widest text-gray-600 block text-center">
                            {PCT_LABELS[field]}
                          </label>
                          <Input
                            type="text"
                            inputMode="decimal"
                            value={row[field]}
                            onChange={(e) => handlePctChange(row.profileId, field, e.target.value)}
                            className="h-9 text-center bg-[#050505] border-white/10 text-white text-xs font-black tabular-nums focus:border-[#c9a96e]/40 px-2"
                            placeholder="0"
                          />
                        </div>
                      ))}
                    </div>

                    {/* Live % amount preview */}
                    <div className="flex flex-wrap gap-2">
                      {PCT_FIELDS.map((field) => {
                        const pct = parsePct(row[field]);
                        if (pct <= 0) return null;
                        const amt = (pct / 100) * totalCommission;
                        return (
                          <span
                            key={field}
                            className="text-[9px] font-bold text-gray-500 bg-[#050505] border border-white/5 rounded-lg px-2 py-1"
                          >
                            {PCT_LABELS[field]}: {formatCurrency(amt)}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {rows.length === 0 && (
            <div className="py-10 text-center border border-dashed border-white/10 rounded-2xl">
              <Users className="w-8 h-8 text-gray-700 mx-auto mb-3" />
              <p className="text-xs font-black uppercase tracking-widest text-gray-600">
                Ajoutez des membres pour distribuer la commission
              </p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="sticky bottom-0 px-6 py-4 border-t border-white/10 bg-[#0a0a0a] flex gap-3 justify-end">
          <Button
            variant="ghost"
            onClick={onClose}
            className="text-[10px] font-black uppercase text-gray-500 hover:text-white"
          >
            Annuler
          </Button>
          <Button
            onClick={() => void handleSave()}
            disabled={!isBalanced || rows.length === 0 || saveCommissionSplits.isPending}
            className={`text-[10px] font-black uppercase tracking-widest transition-all ${
              isBalanced && rows.length > 0
                ? "bg-[#c9a96e] hover:bg-[#b8966b] text-black"
                : "bg-gray-800 text-gray-500 cursor-not-allowed"
            }`}
          >
            {saveCommissionSplits.isPending ? (
              <span className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-full border-2 border-black/30 border-t-black animate-spin" />
                Sauvegarde...
              </span>
            ) : (
              <span className="flex items-center gap-2">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Sauvegarder la répartition
              </span>
            )}
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
