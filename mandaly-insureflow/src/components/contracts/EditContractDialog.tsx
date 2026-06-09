import { useState } from "react";
import { bff } from "@/lib/bff/client";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "sonner";

interface EditContractDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  contract: any;
  onSuccess: () => void;
}

const EditContractDialog = ({ open, onOpenChange, contract, onSuccess }: EditContractDialogProps) => {
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    contract_number: contract.contract_number,
    premium_amount: contract.premium_amount,
    commission_rate: contract.commission_rate,
    start_date: contract.start_date,
    end_date: contract.end_date || "",
    notes: contract.notes || "",
  });

  const commissionAmount = formData.premium_amount && formData.commission_rate
    ? (parseFloat(formData.premium_amount.toString()) * parseFloat(formData.commission_rate.toString())) / 100
    : 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const { error } = await bff
        .from("contracts")
        .update({
          contract_number: formData.contract_number.trim(),
          premium_amount: parseFloat(formData.premium_amount.toString()),
          commission_rate: parseFloat(formData.commission_rate.toString()),
          commission_amount: commissionAmount,
          start_date: formData.start_date,
          end_date: formData.end_date || null,
          notes: formData.notes,
        })
        .eq("id", contract.id);

      if (error) {
        if ((error as any).code === '23505' || error.message?.includes('contracts_contract_number_key')) {
          toast.error("Ce numéro de contrat est déjà utilisé. Saisissez un autre texte.");
          setLoading(false);
          return;
        }
        throw error;
      }

      toast.success("Contrat modifié avec succès !");
      onSuccess();
      onOpenChange(false);
    } catch (error: any) {
      toast.error(error.message || "Erreur lors de la modification");
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Modifier le contrat</DialogTitle>
          <DialogDescription>
            Modifiez les informations du contrat #{contract.contract_number}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="contract_number">Numéro de contrat *</Label>
              <Input
                id="contract_number"
                value={formData.contract_number}
                onChange={(e) => setFormData({ ...formData, contract_number: e.target.value })}
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="premium_amount">Montant (€) *</Label>
                <Input
                  id="premium_amount"
                  type="number"
                  step="0.01"
                  value={formData.premium_amount}
                  onChange={(e) => setFormData({ ...formData, premium_amount: e.target.value })}
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="commission_rate">Taux de commission (%) *</Label>
                <Input
                  id="commission_rate"
                  type="number"
                  step="0.01"
                  value={formData.commission_rate}
                  onChange={(e) => setFormData({ ...formData, commission_rate: e.target.value })}
                  required
                />
              </div>
            </div>

            {commissionAmount > 0 && (
              <div className="p-4 bg-success/10 border border-success/20 rounded-lg">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium">Commission totale :</span>
                  <span className="text-lg font-bold text-success">
                    {new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(commissionAmount)}
                  </span>
                </div>
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="start_date">Date de début *</Label>
              <Input
                id="start_date"
                type="date"
                value={formData.start_date}
                onChange={(e) => setFormData({ ...formData, start_date: e.target.value })}
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="end_date">Date d'échéance</Label>
              <Input
                id="end_date"
                type="date"
                value={formData.end_date}
                onChange={(e) => setFormData({ ...formData, end_date: e.target.value })}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="notes">Notes</Label>
              <Textarea
                id="notes"
                value={formData.notes}
                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                placeholder="Informations complémentaires..."
                rows={3}
              />
            </div>
          </div>

          <div className="flex gap-4">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} className="flex-1">
              Annuler
            </Button>
            <Button type="submit" disabled={loading} className="flex-1">
              {loading ? "Modification..." : "Enregistrer"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default EditContractDialog;