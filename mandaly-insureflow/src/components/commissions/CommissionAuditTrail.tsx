import { useEffect, useState } from 'react';
import { bff } from "@/lib/bff/client";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { supabase } from '@/integrations/supabase/client';
import { ClipboardList, CheckCircle2, RotateCcw, Ban, XCircle, Lock, PenLine, Send, FileCheck } from 'lucide-react';

interface AuditEntry {
  id: string;
  action: string;
  performed_by: string | null;
  old_status: string | null;
  new_status: string | null;
  metadata: Record<string, any> | null;
  created_at: string;
  performer_name?: string;
}

interface CommissionAuditTrailProps {
  lineId: string | null;
  onClose: () => void;
}

const ACTION_CONFIG: Record<string, { label: string; icon: typeof CheckCircle2; color: string }> = {
  created: { label: 'Créée', icon: PenLine, color: 'text-blue-400' },
  certified: { label: 'Certifiée', icon: CheckCircle2, color: 'text-green-400' },
  retro_applied: { label: 'Rétro appliquée', icon: RotateCcw, color: 'text-red-400' },
  blocked: { label: 'Bloquée', icon: Ban, color: 'text-orange-400' },
  unblocked: { label: 'Débloquée', icon: CheckCircle2, color: 'text-blue-400' },
  cancelled: { label: 'Annulée', icon: XCircle, color: 'text-gray-400' },
  locked: { label: 'Verrouillée', icon: Lock, color: 'text-yellow-400' },
  rate_changed: { label: 'Taux modifié', icon: PenLine, color: 'text-purple-400' },
  signature_sent: { label: 'Signature envoyée', icon: Send, color: 'text-blue-400' },
  signature_completed: { label: 'Signature complétée', icon: FileCheck, color: 'text-green-400' },
};

const STATUS_LABELS: Record<string, string> = {
  en_attente: 'En attente',
  certifie: 'Certifiée',
  retro: 'Rétro',
  bloquee: 'Bloquée',
  annulee: 'Annulée',
};

const formatDate = (d: string) =>
  new Date(d).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' });

export default function CommissionAuditTrail({ lineId, onClose }: CommissionAuditTrailProps) {
  const [entries, setEntries] = useState<AuditEntry[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!lineId) return;
    setLoading(true);

    (async () => {
      const { data } = await bff
        .from('commission_audit_log')
        .select('*')
        .eq('commission_line_id', lineId)
        .order('created_at', { ascending: true });

      if (!data) { setEntries([]); setLoading(false); return; }

      // Fetch performer names
      const performerIds = [...new Set((data as any[]).map(e => e.performed_by).filter(Boolean))];
      let performerMap = new Map<string, string>();

      if (performerIds.length > 0) {
        const { data: profiles } = await bff
          .from('profiles')
          .select('user_id, first_name, last_name')
          .in('user_id', performerIds);

        profiles?.forEach(p => {
          performerMap.set(p.user_id, `${p.first_name || ''} ${p.last_name || ''}`.trim() || 'Utilisateur');
        });
      }

      setEntries((data as any[]).map(e => ({
        ...e,
        performer_name: e.performed_by ? performerMap.get(e.performed_by) || 'Utilisateur' : null,
      })));
      setLoading(false);
    })();
  }, [lineId]);

  return (
    <Dialog open={!!lineId} onOpenChange={() => onClose()}>
      <DialogContent className="bg-[#111] border border-white/10 text-white max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-sm font-black uppercase tracking-widest">
            <ClipboardList className="w-4 h-4 text-[#c9a96e]" />
            Historique de la ligne
          </DialogTitle>
        </DialogHeader>

        {loading ? (
          <div className="space-y-3 py-4">
            {[1, 2, 3].map(i => <div key={i} className="h-10 bg-white/5 rounded-lg animate-pulse" />)}
          </div>
        ) : entries.length === 0 ? (
          <div className="text-center py-8 text-gray-600 text-sm">
            Aucun historique pour cette ligne
          </div>
        ) : (
          <div className="relative pl-6 space-y-0 max-h-[400px] overflow-y-auto">
            {/* Timeline line */}
            <div className="absolute left-[11px] top-2 bottom-2 w-px bg-white/10" />

            {entries.map((entry, i) => {
              const config = ACTION_CONFIG[entry.action] || { label: entry.action, icon: PenLine, color: 'text-gray-400' };
              const Icon = config.icon;

              return (
                <div key={entry.id} className="relative pb-4">
                  {/* Timeline dot */}
                  <div className={`absolute -left-6 top-1 w-[22px] h-[22px] rounded-full bg-[#111] border border-white/10 flex items-center justify-center`}>
                    <Icon className={`w-3 h-3 ${config.color}`} />
                  </div>

                  <div className="bg-white/[0.03] rounded-lg p-3 border border-white/5">
                    <div className="flex items-center justify-between mb-1">
                      <span className={`text-[10px] font-black uppercase tracking-widest ${config.color}`}>
                        {config.label}
                      </span>
                      <span className="text-[9px] text-gray-600">{formatDate(entry.created_at)}</span>
                    </div>

                    {entry.performer_name && (
                      <div className="text-[10px] text-gray-400">
                        Par <span className="text-white font-bold">{entry.performer_name}</span>
                      </div>
                    )}

                    {entry.old_status && entry.new_status && (
                      <div className="text-[9px] text-gray-500 mt-1">
                        {STATUS_LABELS[entry.old_status] || entry.old_status} → {STATUS_LABELS[entry.new_status] || entry.new_status}
                      </div>
                    )}

                    {entry.metadata && Object.keys(entry.metadata).length > 0 && (
                      <div className="mt-1 text-[9px] text-gray-600">
                        {entry.metadata.reason && <span>Raison : {entry.metadata.reason}</span>}
                        {entry.metadata.amount && <span className="ml-2">Montant : {entry.metadata.amount}€</span>}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
