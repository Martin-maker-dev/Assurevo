import { useState } from "react";
import { CheckCircle2, X, AlertTriangle } from "lucide-react";
import { toast } from "sonner";
import { bff } from "@/lib/bff/client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";

interface Props {
  borderLineId: string;
  existingReason: string | null;
  alreadyConfirmed: boolean;
  onConfirmed: () => void;
  onClose: () => void;
}

export default function DeCommissionPanel({
  borderLineId,
  existingReason,
  alreadyConfirmed,
  onConfirmed,
  onClose,
}: Props) {
  const [reason, setReason] = useState(existingReason ?? "");
  const [isSaving, setIsSaving] = useState(false);

  const canConfirm = reason.trim().length > 0 && !alreadyConfirmed;

  const handleConfirm = async () => {
    if (!canConfirm) return;
    setIsSaving(true);
    try {
      const { error } = await bff
        .from("border_lines")
        .update({
          cancellation_reason: reason.trim(),
          decommission_confirmed_at: new Date().toISOString(),
        } as never)
        .eq("id", borderLineId);

      if (error) throw error;

      toast.success("Dé-commission confirmée", {
        description: "Le motif a été enregistré.",
      });
      onConfirmed();
    } catch (err: unknown) {
      toast.error("Erreur lors de la confirmation", {
        description: err instanceof Error ? err.message : "Erreur inconnue",
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="py-4 px-2 animate-in slide-in-from-top duration-200">
      <div className="rounded-2xl border border-red-500/20 bg-[#0a0a0a] p-5 space-y-4">
        {/* Header */}
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-xl bg-red-500/10 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-4 h-4 text-red-400" />
            </div>
            <div>
              <h4 className="text-xs font-black text-white uppercase tracking-widest">
                Justification Dé-Commission
              </h4>
              <p className="text-[10px] text-gray-500 font-bold mt-0.5">
                Le motif est obligatoire pour confirmer cette ligne
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-gray-600 hover:text-white transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Already confirmed state */}
        {alreadyConfirmed && (
          <div className="flex items-center gap-2 bg-green-500/10 border border-green-500/20 rounded-xl px-4 py-3">
            <CheckCircle2 className="w-4 h-4 text-green-400 shrink-0" />
            <p className="text-xs font-black text-green-400 uppercase tracking-widest">
              Dé-commission déjà confirmée
            </p>
          </div>
        )}

        {/* Reason field */}
        <div className="space-y-2">
          <Label className="text-[10px] font-black uppercase tracking-widest text-gray-400">
            Motif de dé-commission <span className="text-red-400">*</span>
          </Label>
          <Textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            disabled={alreadyConfirmed}
            placeholder="Ex: Résiliation à l'échéance, annulation pour non-paiement, décès de l'assuré..."
            rows={3}
            className="bg-[#050505] border-white/10 text-white placeholder:text-gray-600 text-sm font-bold focus:border-red-500/40 resize-none disabled:opacity-60"
          />
          {!alreadyConfirmed && reason.trim().length === 0 && (
            <p className="text-[10px] text-red-400 font-bold">
              Ce champ est obligatoire avant de pouvoir confirmer
            </p>
          )}
        </div>

        {/* Action */}
        {!alreadyConfirmed && (
          <div className="flex justify-end gap-3">
            <Button
              variant="ghost"
              size="sm"
              onClick={onClose}
              className="text-[10px] font-black uppercase text-gray-500 hover:text-white"
            >
              Annuler
            </Button>
            <Button
              size="sm"
              onClick={() => void handleConfirm()}
              disabled={!canConfirm || isSaving}
              className={`text-[10px] font-black uppercase tracking-widest transition-all ${
                canConfirm
                  ? "bg-red-500 hover:bg-red-400 text-white"
                  : "bg-gray-800 text-gray-500 cursor-not-allowed"
              }`}
            >
              {isSaving ? (
                <span className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                  Confirmation...
                </span>
              ) : (
                <span className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Confirmer la dé-commission
                </span>
              )}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
