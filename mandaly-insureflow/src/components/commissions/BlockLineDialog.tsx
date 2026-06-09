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
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { Ban, Loader2 } from 'lucide-react';
import type { CommissionLine } from './CommissionLinesTable';

interface BlockLineDialogProps {
  line: CommissionLine | null;
  onClose: () => void;
  onSuccess: () => void;
}

export default function BlockLineDialog({ line, onClose, onSuccess }: BlockLineDialogProps) {
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async () => {
    if (!line || !reason.trim()) {
      toast.error('Veuillez indiquer une raison');
      return;
    }

    setLoading(true);
    try {
      const user = await getUser();

      const { error } = await bff
        .from('commission_lines')
        .update({
          status: 'bloquee',
          blocked_reason: reason.trim(),
          locked_at: new Date().toISOString(),
          locked_by: user?.id,
        } as any)
        .eq('id', line.id);

      if (error) throw error;

      // Audit log
      await bff.from('commission_audit_log').insert({
        commission_line_id: line.id,
        action: 'blocked',
        performed_by: user?.id,
        old_status: line.status,
        new_status: 'bloquee',
        metadata: { reason: reason.trim() },
      } as any);

      toast.success('Ligne bloquée');
      setReason('');
      onSuccess();
    } catch {
      toast.error('Erreur lors du blocage de la ligne');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={!!line} onOpenChange={() => onClose()}>
      <DialogContent className="bg-[#111] border border-white/10 text-white max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-sm font-black uppercase tracking-widest">
            <Ban className="w-4 h-4 text-orange-400" />
            Bloquer une ligne
          </DialogTitle>
        </DialogHeader>

        {line && (
          <div className="bg-white/[0.03] rounded-xl p-3 mb-2 border border-white/5">
            <div className="text-[9px] text-gray-500 uppercase tracking-widest font-black mb-1">Ligne concernée</div>
            <div className="text-[11px] font-black text-white">{line.client_name}</div>
            <div className="text-[10px] text-gray-400">{line.company_name} — {line.product_name}</div>
          </div>
        )}

        <div className="space-y-1.5">
          <Label className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Raison du blocage *</Label>
          <Textarea
            value={reason}
            onChange={e => setReason(e.target.value)}
            className="bg-white/5 border-white/10 text-white text-xs resize-none"
            rows={3}
            placeholder="Indiquez la raison du blocage..."
          />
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
            disabled={loading || !reason.trim()}
            className="bg-orange-500/20 text-orange-400 border border-orange-500/30 hover:bg-orange-500/30 text-xs font-black gap-2"
          >
            {loading ? <Loader2 className="w-3 h-3 animate-spin" /> : <Ban className="w-3 h-3" />}
            Bloquer la ligne
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
