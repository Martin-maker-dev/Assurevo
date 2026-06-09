import { useState } from 'react';
import { bff } from "@/lib/bff/client";
import { getUser } from "@/lib/auth";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { RotateCcw, Loader2 } from 'lucide-react';
import type { CommissionLine } from './CommissionLinesTable';

const RETRO_REASONS = [
  'Annulation du contrat',
  'Impayé',
  'Erreur de saisie',
  'Litige client',
  'Résiliation anticipée',
  'Autre',
];

interface RetroCommissionDialogProps {
  line: CommissionLine | null;
  onClose: () => void;
  onSuccess: () => void;
}

export default function RetroCommissionDialog({ line, onClose, onSuccess }: RetroCommissionDialogProps) {
  const [reason, setReason] = useState('');
  const [amount, setAmount] = useState('');
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);

  // Sync amount when line changes
  const displayAmount = amount || (line ? String(line.commission_amount) : '');

  const handleSubmit = async () => {
    if (!line || !reason) {
      toast.error('Veuillez sélectionner une raison');
      return;
    }
    const retroAmount = parseFloat(displayAmount);
    if (isNaN(retroAmount) || retroAmount <= 0) {
      toast.error('Montant invalide');
      return;
    }

    setLoading(true);
    try {
      const user = await getUser();

      // Insert retro record
      const { error: retroError } = await bff
        .from('retro_commissions')
        .insert({
          commission_line_id: line.id,
          reason,
          amount: retroAmount,
          applied_by: user?.id,
          notes: notes || null,
        });
      if (retroError) throw retroError;

      // Update the line status + lock
      const now = new Date().toISOString();
      const { error: lineError } = await bff
        .from('commission_lines')
        .update({
          status: 'retro',
          retro_reason: reason,
          retro_amount: retroAmount,
          locked_at: now,
          locked_by: user?.id,
        } as any)
        .eq('id', line.id);
      if (lineError) throw lineError;

      // Commission audit log
      await bff.from('commission_audit_log').insert({
        commission_line_id: line.id,
        action: 'retro_applied',
        performed_by: user?.id,
        old_status: line.status,
        new_status: 'retro',
        metadata: { reason, amount: retroAmount, notes: notes || null },
      } as any);

      // Legacy audit log
      await bff.from('audit_log').insert({
        user_id: user?.id,
        action: 'retro_commission_applied',
        resource_type: 'commission_line',
        resource_id: line.id,
        metadata: { reason, amount: retroAmount },
      });

      toast.success('Rétrocommission appliquée');
      setReason('');
      setAmount('');
      setNotes('');
      onSuccess();
    } catch {
      toast.error('Erreur lors de l\'application de la rétrocommission');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={!!line} onOpenChange={() => onClose()}>
      <DialogContent className="bg-[#111] border border-white/10 text-white max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-sm font-black uppercase tracking-widest">
            <RotateCcw className="w-4 h-4 text-red-400" />
            Appliquer une rétrocommission
          </DialogTitle>
        </DialogHeader>

        {line && (
          <div className="bg-white/[0.03] rounded-xl p-3 mb-2 border border-white/5">
            <div className="text-[9px] text-gray-500 uppercase tracking-widest font-black mb-1">Ligne concernée</div>
            <div className="text-[11px] font-black text-white">{line.client_name}</div>
            <div className="text-[10px] text-gray-400">{line.company_name} — {line.product_name}</div>
            <div className="text-[10px] text-[#c9a96e] font-bold mt-1">
              Commission : {new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(line.commission_amount)}
            </div>
          </div>
        )}

        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Raison *</Label>
            <Select value={reason} onValueChange={setReason}>
              <SelectTrigger className="bg-white/5 border-white/10 text-white h-9 text-xs">
                <SelectValue placeholder="Sélectionner une raison" />
              </SelectTrigger>
              <SelectContent className="bg-[#1a1a1a] border-white/10">
                {RETRO_REASONS.map(r => (
                  <SelectItem key={r} value={r} className="text-xs text-white hover:bg-white/10">{r}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label className="text-[10px] font-black text-gray-400 uppercase tracking-widest">
              Montant rétrocommission (€) *
            </Label>
            <Input
              type="number"
              step="0.01"
              min="0"
              value={displayAmount}
              onChange={e => setAmount(e.target.value)}
              className="bg-white/5 border-white/10 text-white h-9 text-xs"
              placeholder="0.00"
            />
          </div>

          <div className="space-y-1.5">
            <Label className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Notes (optionnel)</Label>
            <Textarea
              value={notes}
              onChange={e => setNotes(e.target.value)}
              className="bg-white/5 border-white/10 text-white text-xs resize-none"
              rows={3}
              placeholder="Précisions sur la rétrocommission..."
            />
          </div>
        </div>

        <DialogFooter className="gap-2">
          <Button
            variant="outline"
            onClick={onClose}
            className="border-white/10 text-gray-400 hover:text-white text-xs"
          >
            Annuler
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={loading || !reason}
            className="bg-red-500/20 text-red-400 border border-red-500/30 hover:bg-red-500/30 text-xs font-black gap-2"
          >
            {loading ? <Loader2 className="w-3 h-3 animate-spin" /> : <RotateCcw className="w-3 h-3" />}
            Appliquer la rétro
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
