import { useCallback, useEffect, useMemo, useState } from "react";
import { bff } from "@/lib/bff/client";
import { Loader2, Search } from "lucide-react";
import { getUser } from "@/lib/auth";
import { getVisibleContractOwnerIds } from "@/lib/getVisibleContractOwnerIds";
import { updateBorderLineMatch } from "@/lib/saveBorderLines";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { toast } from "sonner";

export type PickerBorderLine = {
  id: string;
  policy_number: string | null;
  insured_name: string | null;
};

type ContractRow = {
  id: string;
  contract_number: string | null;
  start_date: string | null;
  lead: { first_name: string | null; last_name: string | null } | null;
  product: { name: string | null } | null;
  company: { name: string | null } | null;
};

function leadName(c: ContractRow): string {
  const fn = c.lead?.first_name?.trim() ?? "";
  const ln = c.lead?.last_name?.trim() ?? "";
  return [fn, ln].filter(Boolean).join(" ") || "—";
}

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  borderLine: PickerBorderLine | null;
  onLinked: () => void;
};

export function ContractPickerDialog({ open, onOpenChange, borderLine, onLinked }: Props) {
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [loading, setLoading] = useState(false);
  const [allContracts, setAllContracts] = useState<ContractRow[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search), 300);
    return () => clearTimeout(t);
  }, [search]);

  const loadContracts = useCallback(async () => {
    setLoading(true);
    try {
      const user = await getUser();
      if (!user) return;
      const ownerIds = await getVisibleContractOwnerIds(bff, user.id);
      if (!ownerIds.length) {
        setAllContracts([]);
        return;
      }
      const { data, error } = await bff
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
        .in("owner_id", ownerIds)
        .order("created_at", { ascending: false })
        .limit(500);

      if (error) throw error;
      setAllContracts((data ?? []) as ContractRow[]);
    } catch (e) {
      console.error("[ContractPickerDialog]", e);
      toast.error("Impossible de charger les contrats");
      setAllContracts([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!open) {
      setSearch("");
      setDebounced("");
      setSelectedId(null);
      return;
    }
    void loadContracts();
  }, [open, loadContracts]);

  const filtered = useMemo(() => {
    const t = debounced.trim().toLowerCase();
    if (!t) return allContracts.slice(0, 80);
    return allContracts.filter((c) => {
      const num = (c.contract_number ?? "").toLowerCase();
      const name = leadName(c).toLowerCase();
      const prod = (c.product?.name ?? "").toLowerCase();
      const comp = (c.company?.name ?? "").toLowerCase();
      return num.includes(t) || name.includes(t) || prod.includes(t) || comp.includes(t);
    }).slice(0, 80);
  }, [allContracts, debounced]);

  const handleConfirm = async () => {
    if (!borderLine || !selectedId) return;
    setSaving(true);
    try {
      const res = await updateBorderLineMatch(borderLine.id, selectedId, "MATCHED");
      if (!res.ok) {
        toast.error("Échec du lien", { description: res.error });
        return;
      }
      toast.success("Ligne liée au contrat");
      onOpenChange(false);
      onLinked();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[85vh] flex flex-col">
        <DialogHeader>
          <DialogTitle>Lier à un contrat Assurevo</DialogTitle>
          <DialogDescription>
            {borderLine && (
              <>
                Ligne : police <strong>{borderLine.policy_number ?? "—"}</strong> —{" "}
                <strong>{borderLine.insured_name ?? "—"}</strong>
              </>
            )}
          </DialogDescription>
        </DialogHeader>

        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            className="pl-9"
            placeholder="N° contrat, assuré, produit, assureur…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className="flex-1 min-h-[200px] max-h-[45vh] overflow-auto rounded-md border">
          {loading ? (
            <div className="flex items-center justify-center py-16 text-muted-foreground gap-2">
              <Loader2 className="h-5 w-5 animate-spin" />
              Chargement…
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-10" />
                  <TableHead>N° contrat</TableHead>
                  <TableHead>Assuré</TableHead>
                  <TableHead>Produit</TableHead>
                  <TableHead>Assureur</TableHead>
                  <TableHead>Effet</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center text-muted-foreground py-8">
                      Aucun contrat trouvé
                    </TableCell>
                  </TableRow>
                ) : (
                  filtered.map((c) => (
                    <TableRow
                      key={c.id}
                      className={selectedId === c.id ? "bg-primary/10" : "cursor-pointer"}
                      onClick={() => setSelectedId(c.id)}
                    >
                      <TableCell>
                        <input
                          type="radio"
                          checked={selectedId === c.id}
                          onChange={() => setSelectedId(c.id)}
                          className="accent-primary"
                        />
                      </TableCell>
                      <TableCell className="font-medium">{c.contract_number ?? "—"}</TableCell>
                      <TableCell>{leadName(c)}</TableCell>
                      <TableCell className="text-muted-foreground text-sm">
                        {c.product?.name ?? "—"}
                      </TableCell>
                      <TableCell className="text-muted-foreground text-sm">
                        {c.company?.name ?? "—"}
                      </TableCell>
                      <TableCell className="text-sm whitespace-nowrap">
                        {c.start_date
                          ? new Date(c.start_date).toLocaleDateString("fr-FR")
                          : "—"}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          )}
        </div>

        <DialogFooter className="gap-2 sm:gap-0">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Annuler
          </Button>
          <Button type="button" disabled={!selectedId || saving} onClick={() => void handleConfirm()}>
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            Confirmer le lien
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
