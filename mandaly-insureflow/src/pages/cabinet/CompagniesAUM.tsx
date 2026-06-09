import { useEffect, useState } from "react";
import { bff } from "@/lib/bff/client";
import { getUser } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ChevronLeft, ChevronRight, Pencil, TrendingUp, Target, Euro } from "lucide-react";
import { toast } from "sonner";

interface InsuranceCompany {
  id: string;
  name: string;
  logo_url: string | null;
}

interface AumEntry {
  id: string;
  company_id: string;
  year: number;
  aum_amount: number;
  objective_amount: number | null;
}

interface CompanyRow {
  company: InsuranceCompany;
  entry: AumEntry | null;
}

interface EditState {
  company: InsuranceCompany;
  aum_amount: string;
  objective_amount: string;
}

const formatCurrency = (v: number) =>
  new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(v);

const progressColor = (pct: number) => {
  if (pct >= 66) return "bg-green-500";
  if (pct >= 33) return "bg-yellow-500";
  return "bg-red-500";
};

export default function CompagniesAUM() {
  const [year, setYear] = useState(new Date().getFullYear());
  const [companies, setCompanies] = useState<InsuranceCompany[]>([]);
  const [entries, setEntries] = useState<AumEntry[]>([]);
  const [cabinetId, setCabinetId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [editState, setEditState] = useState<EditState | null>(null);
  const [saving, setSaving] = useState(false);

  // Load cabinet_id for the current user once
  useEffect(() => {
    (async () => {
      const user = await getUser();
      if (!user) return;
      const { data: profile } = await bff
        .from("profiles")
        .select("cabinet_id")
        .eq("user_id", user.id)
        .maybeSingle() as { data: { cabinet_id: string | null } | null; error: unknown };
      setCabinetId(profile?.cabinet_id ?? null);
    })();
  }, []);

  // Load companies + entries whenever year changes
  useEffect(() => {
    loadData();
  }, [year]);

  const loadData = async () => {
    setLoading(true);
    try {
      const [companiesRes, entriesRes] = await Promise.all([
        bff.from("insurance_companies").select("id, name, logo_url").order("name", { ascending: true }),
        bff.from("company_aum_entries").select("id, company_id, year, aum_amount, objective_amount").eq("year", year),
      ]);

      if (companiesRes.error) throw new Error(companiesRes.error.message);
      if (entriesRes.error) throw new Error(entriesRes.error.message);

      setCompanies((companiesRes.data as InsuranceCompany[]) ?? []);
      setEntries((entriesRes.data as AumEntry[]) ?? []);
    } catch (e: unknown) {
      toast.error("Impossible de charger les données");
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const rows: CompanyRow[] = companies.map((company) => ({
    company,
    entry: entries.find((e) => e.company_id === company.id) ?? null,
  }));

  const totalAum = rows.reduce((sum, r) => sum + (r.entry?.aum_amount ?? 0), 0);
  const totalObjective = rows.reduce((sum, r) => sum + (r.entry?.objective_amount ?? 0), 0);
  const globalPct = totalObjective > 0 ? Math.min(100, Math.round((totalAum / totalObjective) * 100)) : 0;

  const openEdit = (company: InsuranceCompany, entry: AumEntry | null) => {
    setEditState({
      company,
      aum_amount: entry ? String(entry.aum_amount) : "",
      objective_amount: entry?.objective_amount != null ? String(entry.objective_amount) : "",
    });
  };

  const handleSave = async () => {
    if (!editState || !cabinetId) return;

    const aumVal = parseFloat(editState.aum_amount);
    const objVal = editState.objective_amount !== "" ? parseFloat(editState.objective_amount) : null;

    if (isNaN(aumVal) || aumVal < 0) {
      toast.error("Montant d'encours invalide");
      return;
    }
    if (objVal !== null && (isNaN(objVal) || objVal < 0)) {
      toast.error("Montant d'objectif invalide");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        cabinet_id: cabinetId,
        company_id: editState.company.id,
        year,
        aum_amount: aumVal,
        objective_amount: objVal,
        updated_at: new Date().toISOString(),
      };

      const { error } = await bff
        .from("company_aum_entries")
        .upsert(payload, { onConflict: "cabinet_id,company_id,year" });

      if (error) throw new Error(error.message);

      toast.success("Encours mis à jour");
      setEditState(null);
      await loadData();
    } catch (e: unknown) {
      toast.error("Erreur lors de la sauvegarde");
      console.error(e);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <PageHeader
          title="Encours par Compagnie"
          subtitle="Suivi annuel des encours et objectifs par assureur"
        />
        {/* Year selector */}
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="icon"
            className="h-8 w-8 border-white/10 bg-transparent hover:bg-white/5"
            onClick={() => setYear((y) => y - 1)}
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <span className="text-white font-bold text-lg w-16 text-center">{year}</span>
          <Button
            variant="outline"
            size="icon"
            className="h-8 w-8 border-white/10 bg-transparent hover:bg-white/5"
            onClick={() => setYear((y) => y + 1)}
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-xl border border-white/10 bg-white/5 p-4 space-y-1">
          <div className="flex items-center gap-2 text-gray-400 text-xs font-semibold uppercase tracking-widest">
            <Euro className="h-3.5 w-3.5" />
            Total Encours {year}
          </div>
          <div className="text-2xl font-black text-white">{formatCurrency(totalAum)}</div>
        </div>
        <div className="rounded-xl border border-white/10 bg-white/5 p-4 space-y-1">
          <div className="flex items-center gap-2 text-gray-400 text-xs font-semibold uppercase tracking-widest">
            <Target className="h-3.5 w-3.5" />
            Total Objectif
          </div>
          <div className="text-2xl font-black text-white">
            {totalObjective > 0 ? formatCurrency(totalObjective) : "—"}
          </div>
        </div>
        <div className="rounded-xl border border-white/10 bg-white/5 p-4 space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-gray-400 text-xs font-semibold uppercase tracking-widest">
              <TrendingUp className="h-3.5 w-3.5" />
              Progression globale
            </div>
            <span className="text-white font-bold text-sm">{globalPct}%</span>
          </div>
          <Progress
            value={globalPct}
            className="h-2 bg-white/10"
          />
        </div>
      </div>

      {/* Table */}
      <div className="rounded-xl border border-white/10 overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="border-white/10 hover:bg-transparent">
              <TableHead className="text-gray-400 font-semibold uppercase text-xs tracking-widest">
                Compagnie
              </TableHead>
              <TableHead className="text-gray-400 font-semibold uppercase text-xs tracking-widest text-right">
                Encours {year}
              </TableHead>
              <TableHead className="text-gray-400 font-semibold uppercase text-xs tracking-widest text-right">
                Objectif
              </TableHead>
              <TableHead className="text-gray-400 font-semibold uppercase text-xs tracking-widest">
                Progression
              </TableHead>
              <TableHead className="w-12" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={5} className="text-center text-gray-500 py-12">
                  Chargement…
                </TableCell>
              </TableRow>
            ) : rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="text-center text-gray-500 py-12">
                  Aucune compagnie trouvée
                </TableCell>
              </TableRow>
            ) : (
              rows.map(({ company, entry }) => {
                const aum = entry?.aum_amount ?? 0;
                const obj = entry?.objective_amount ?? null;
                const pct = obj && obj > 0 ? Math.min(100, Math.round((aum / obj) * 100)) : null;

                return (
                  <TableRow
                    key={company.id}
                    className="border-white/5 hover:bg-white/5 transition-colors"
                  >
                    {/* Company */}
                    <TableCell className="font-medium text-white">
                      <div className="flex items-center gap-3">
                        {company.logo_url ? (
                          <img
                            src={company.logo_url}
                            alt={company.name}
                            className="h-6 w-6 object-contain rounded"
                          />
                        ) : (
                          <div className="h-6 w-6 rounded bg-white/10 flex items-center justify-center text-[10px] text-gray-400 font-bold">
                            {company.name.slice(0, 2).toUpperCase()}
                          </div>
                        )}
                        {company.name}
                      </div>
                    </TableCell>

                    {/* AUM amount */}
                    <TableCell className="text-right text-white font-semibold">
                      {entry ? formatCurrency(aum) : <span className="text-gray-600">—</span>}
                    </TableCell>

                    {/* Objective */}
                    <TableCell className="text-right text-gray-400">
                      {obj != null ? formatCurrency(obj) : <span className="text-gray-600">—</span>}
                    </TableCell>

                    {/* Progress */}
                    <TableCell className="min-w-[160px]">
                      {pct !== null ? (
                        <div className="flex items-center gap-2">
                          <div className="relative flex-1 h-2 rounded-full bg-white/10 overflow-hidden">
                            <div
                              className={`absolute inset-y-0 left-0 rounded-full transition-all ${progressColor(pct)}`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <span className="text-xs text-gray-400 w-9 text-right shrink-0">{pct}%</span>
                        </div>
                      ) : (
                        <span className="text-gray-600 text-xs">Objectif non défini</span>
                      )}
                    </TableCell>

                    {/* Actions */}
                    <TableCell>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-gray-500 hover:text-white hover:bg-white/10"
                        onClick={() => openEdit(company, entry)}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>

      {/* Edit dialog */}
      <Dialog open={editState !== null} onOpenChange={(open) => { if (!open) setEditState(null); }}>
        <DialogContent className="bg-[#1a1a1a] border-white/10 text-white sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-white">
              {editState?.company.name} — {year}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label className="text-gray-400 text-xs font-semibold uppercase tracking-widest">
                Encours {year} (€)
              </Label>
              <Input
                type="number"
                min="0"
                step="0.01"
                placeholder="Ex: 250000"
                value={editState?.aum_amount ?? ""}
                onChange={(e) =>
                  setEditState((s) => s ? { ...s, aum_amount: e.target.value } : s)
                }
                className="bg-white/5 border-white/10 text-white placeholder:text-gray-600 focus-visible:ring-[#c9a96e]"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-gray-400 text-xs font-semibold uppercase tracking-widest">
                Objectif {year} (€)
              </Label>
              <Input
                type="number"
                min="0"
                step="0.01"
                placeholder="Ex: 400000"
                value={editState?.objective_amount ?? ""}
                onChange={(e) =>
                  setEditState((s) => s ? { ...s, objective_amount: e.target.value } : s)
                }
                className="bg-white/5 border-white/10 text-white placeholder:text-gray-600 focus-visible:ring-[#c9a96e]"
              />
              <p className="text-[11px] text-gray-600">Laisser vide si aucun objectif défini</p>
            </div>

            {/* Preview progress */}
            {editState && editState.aum_amount !== "" && editState.objective_amount !== "" && (
              (() => {
                const a = parseFloat(editState.aum_amount);
                const o = parseFloat(editState.objective_amount);
                if (!isNaN(a) && !isNaN(o) && o > 0) {
                  const p = Math.min(100, Math.round((a / o) * 100));
                  return (
                    <div className="space-y-1.5 pt-1">
                      <div className="flex justify-between text-xs text-gray-500">
                        <span>Progression</span>
                        <span className="font-semibold text-white">{p}%</span>
                      </div>
                      <div className="relative h-2 rounded-full bg-white/10 overflow-hidden">
                        <div
                          className={`absolute inset-y-0 left-0 rounded-full transition-all ${progressColor(p)}`}
                          style={{ width: `${p}%` }}
                        />
                      </div>
                    </div>
                  );
                }
                return null;
              })()
            )}
          </div>

          <DialogFooter className="gap-2">
            <Button
              variant="outline"
              className="border-white/10 bg-transparent hover:bg-white/5 text-gray-400"
              onClick={() => setEditState(null)}
              disabled={saving}
            >
              Annuler
            </Button>
            <Button
              className="bg-[#c9a96e] hover:bg-[#b8964f] text-black font-semibold"
              onClick={handleSave}
              disabled={saving}
            >
              {saving ? "Enregistrement…" : "Enregistrer"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
