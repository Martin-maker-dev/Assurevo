import { useState } from "react";
import { bff } from "@/lib/bff/client";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar as CalendarIcon, Loader2 } from "lucide-react";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { supabase } from "@/integrations/supabase/client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import type { BordereauWithRelations } from "@/lib/validations/bordereau";
import { BORDEREAU_STATUS_LABELS } from "@/lib/validations/bordereau";

interface EditBordereauDialogProps {
  bordereau: BordereauWithRelations;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export const EditBordereauDialog = ({
  bordereau,
  open,
  onOpenChange,
}: EditBordereauDialogProps) => {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState(bordereau.status);
  const [paymentDate, setPaymentDate] = useState<Date | undefined>(
    bordereau.payment_date ? new Date(bordereau.payment_date) : undefined
  );
  const [showCalendar, setShowCalendar] = useState(false);

  const updateMutation = useMutation({
    mutationFn: async () => {
      const { error } = await bff
        .from("bordereaux")
        .update({
          status,
          payment_date: status === "payee" && paymentDate
            ? paymentDate.toISOString().split('T')[0]
            : null,
        })
        .eq("id", bordereau.id);

      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Bordereau mis à jour avec succès");
      queryClient.invalidateQueries({ queryKey: ["bordereaux"] });
      queryClient.invalidateQueries({ queryKey: ["bordereaux-stats"] });
      onOpenChange(false);
    },
    onError: (error: Error) => {
      toast.error("Erreur lors de la mise à jour", {
        description: error.message,
      });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    updateMutation.mutate();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Modifier le bordereau</DialogTitle>
          <DialogDescription>
            Modifiez le statut et la date de paiement du bordereau
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit}>
          <div className="space-y-4 py-4">
            {/* Statut */}
            <div className="space-y-2">
              <Label htmlFor="status">Statut *</Label>
              <Select value={status} onValueChange={setStatus}>
                <SelectTrigger id="status">
                  <SelectValue placeholder="Sélectionner un statut" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="en_attente">
                    {BORDEREAU_STATUS_LABELS.en_attente}
                  </SelectItem>
                  <SelectItem value="payee">
                    {BORDEREAU_STATUS_LABELS.payee}
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Date de paiement (seulement si statut = payee) */}
            {status === "payee" && (
              <div className="space-y-2">
                <Label>Date de paiement</Label>
                <Popover open={showCalendar} onOpenChange={setShowCalendar}>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      className="w-full justify-start text-left font-normal"
                    >
                      <CalendarIcon className="mr-2 h-4 w-4" />
                      {paymentDate ? (
                        format(paymentDate, "PP", { locale: fr })
                      ) : (
                        <span className="text-muted-foreground">Sélectionner une date</span>
                      )}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar
                      mode="single"
                      selected={paymentDate}
                      onSelect={(date) => {
                        setPaymentDate(date);
                        setShowCalendar(false);
                      }}
                      locale={fr}
                      initialFocus
                    />
                  </PopoverContent>
                </Popover>
              </div>
            )}
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={updateMutation.isPending}
            >
              Annuler
            </Button>
            <Button type="submit" disabled={updateMutation.isPending}>
              {updateMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Enregistrer
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
