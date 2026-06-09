import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Download, Eye, CheckCircle, Clock, MoreVertical, Trash2, Edit } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import type { BordereauWithRelations } from "@/lib/validations/bordereau";
import { BORDEREAU_STATUS_LABELS, BORDEREAU_STATUS_COLORS } from "@/lib/validations/bordereau";

interface BordereauCardProps {
  bordereau: BordereauWithRelations;
  onDownload: (bordereau: BordereauWithRelations) => void;
  onViewDetails: (bordereau: BordereauWithRelations) => void;
  onEdit?: (bordereau: BordereauWithRelations) => void;
  onDelete?: (bordereau: BordereauWithRelations) => void;
}

export const BordereauCard = ({
  bordereau,
  onDownload,
  onViewDetails,
  onEdit,
  onDelete,
}: BordereauCardProps) => {
  const periodStart = new Date(bordereau.period_start);
  const periodEnd = new Date(bordereau.period_end);

  const lineItemsCount = bordereau.line_items?.length || 0;

  return (
    <Card className="glass-card hover:shadow-lg transition-all group">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between">
          <div className="space-y-1 flex-1">
            <h3 className="font-semibold text-lg">
              {format(periodStart, "MMMM yyyy", { locale: fr })}
            </h3>
            <p className="text-sm text-muted-foreground">
              {format(periodStart, "dd/MM/yyyy")} - {format(periodEnd, "dd/MM/yyyy")}
            </p>
            <p className="text-xs text-muted-foreground">
              N° {bordereau.bordereau_number}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Badge className={BORDEREAU_STATUS_COLORS[bordereau.status]}>
              {BORDEREAU_STATUS_LABELS[bordereau.status]}
            </Badge>

            {/* Menu actions */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="h-8 w-8">
                  <MoreVertical className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {onEdit && (
                  <DropdownMenuItem onClick={() => onEdit(bordereau)}>
                    <Edit className="h-4 w-4 mr-2" />
                    Modifier le statut
                  </DropdownMenuItem>
                )}
                {onDelete && (
                  <DropdownMenuItem
                    onClick={() => onDelete(bordereau)}
                    className="text-destructive"
                  >
                    <Trash2 className="h-4 w-4 mr-2" />
                    Supprimer
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-3">
        {/* Montant total */}
        <div className="flex items-baseline justify-between">
          <span className="text-sm text-muted-foreground">Total commissions</span>
          <span className="text-2xl font-bold bg-gradient-primary bg-clip-text text-transparent">
            {bordereau.total_commission.toFixed(2)} €
          </span>
        </div>

        {/* Nombre de contrats */}
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground">Contrats inclus</span>
          <span className="font-medium">{lineItemsCount}</span>
        </div>

        {/* Date de paiement si payé */}
        {/* {bordereau.status === "payee" && bordereau.payment_date && (
          <div className="flex items-center gap-2 text-sm text-green-600 dark:text-green-400">
            <CheckCircle className="h-4 w-4" />
            <span>Payé le {format(new Date(bordereau.payment_date), "dd/MM/yyyy")}</span>
          </div>
        )} */}

        {/* Badge manuel */}
        {bordereau.is_manual && (
          <Badge variant="outline" className="text-xs">
            <Clock className="h-3 w-3 mr-1" />
            Uploadé manuellement
          </Badge>
        )}
      </CardContent>

      <CardFooter className="pt-3 gap-2">
        {/* Voir détails */}
        <Button
          variant="outline"
          size="sm"
          className="flex-1"
          onClick={() => onViewDetails(bordereau)}
        >
          <Eye className="h-4 w-4 mr-2" />
          Détails
        </Button>

        {/* Télécharger PDF */}
        <Button
          variant="default"
          size="sm"
          className="flex-1"
          onClick={() => onDownload(bordereau)}
          disabled={!bordereau.pdf_url}
        >
          <Download className="h-4 w-4 mr-2" />
          PDF
        </Button>
      </CardFooter>
    </Card>
  );
};
