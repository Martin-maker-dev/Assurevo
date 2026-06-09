import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import type { BordereauWithRelations } from "@/lib/validations/bordereau";
import { BORDEREAU_STATUS_LABELS, BORDEREAU_STATUS_COLORS } from "@/lib/validations/bordereau";
import { format } from "date-fns";
import { fr } from "date-fns/locale";

interface BordereauDetailsDialogProps {
  bordereau: BordereauWithRelations;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export const BordereauDetailsDialog = ({
  bordereau,
  open,
  onOpenChange,
}: BordereauDetailsDialogProps) => {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[90vw] max-h-[90vh] overflow-auto">
        <DialogHeader>
          <div className="flex items-center justify-between">
            <DialogTitle>Détails du bordereau</DialogTitle>
            <Badge className={BORDEREAU_STATUS_COLORS[bordereau.status]}>
              {BORDEREAU_STATUS_LABELS[bordereau.status]}
            </Badge>
          </div>
        </DialogHeader>

        <div className="space-y-6">
          {/* Informations générales */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div>
              <p className="text-sm text-muted-foreground">Numéro</p>
              <p className="font-medium">{bordereau.bordereau_number}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Période</p>
              <p className="font-medium">
                {format(new Date(bordereau.period_start), "dd/MM/yyyy")} -{" "}
                {format(new Date(bordereau.period_end), "dd/MM/yyyy")}
              </p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Total commissions</p>
              <p className="text-lg font-bold bg-gradient-primary bg-clip-text text-transparent">
                {bordereau.total_commission.toFixed(2)} €
              </p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Contrats</p>
              <p className="font-medium">{bordereau.line_items?.length || 0}</p>
            </div>
          </div>

          {/* Table des line items */}
          {bordereau.line_items && bordereau.line_items.length > 0 && (
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[50px]">N°</TableHead>
                    <TableHead>Date Sig.</TableHead>
                    <TableHead>Date Effet</TableHead>
                    <TableHead>N° Police</TableHead>
                    <TableHead>Compagnie</TableHead>
                    <TableHead>Client</TableHead>
                    <TableHead className="text-right">Base HT</TableHead>
                    <TableHead className="text-right">Base HT/An</TableHead>
                    <TableHead className="text-right">Taux</TableHead>
                    <TableHead className="text-right">Commission</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {bordereau.line_items.map((item, index) => (
                    <TableRow key={item.id}>
                      <TableCell>{index + 1}</TableCell>
                      <TableCell>
                        {item.date_signature
                          ? format(new Date(item.date_signature), "dd/MM/yyyy")
                          : "-"}
                      </TableCell>
                      <TableCell>
                        {item.date_effet
                          ? format(new Date(item.date_effet), "dd/MM/yyyy")
                          : "-"}
                      </TableCell>
                      <TableCell className="font-mono text-sm">
                        {item.police_number || "-"}
                      </TableCell>
                      <TableCell>{item.company_name || "-"}</TableCell>
                      <TableCell>{item.client_name || "-"}</TableCell>
                      <TableCell className="text-right">
                        {item.base_ht?.toFixed(2)} €
                      </TableCell>
                      <TableCell className="text-right">
                        {item.base_ht_annuelle?.toFixed(2)} €
                      </TableCell>
                      <TableCell className="text-right">
                        {item.commission_rate?.toFixed(2)}%
                      </TableCell>
                      <TableCell className="text-right font-semibold">
                        {item.commission_amount?.toFixed(2)} €
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};
