import { CheckCircle2, Clock, XCircle, BadgeCheck, RotateCcw, Loader2, Ban, Lock, ClipboardList, Trash2 } from 'lucide-react';
import { bff } from "@/lib/bff/client";
import { getUser } from "@/lib/auth";
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { useState } from 'react';

export interface CommissionLine {
  id: string;
  client_name: string;
  company_name: string;
  product_name: string;
  date_signature: string | null;
  base_ht: number;
  commission_rate: number;
  commission_amount: number;
  status: 'en_attente' | 'certifie' | 'retro' | 'bloquee' | 'annulee';
  certified_at: string | null;
  retro_reason: string | null;
  retro_amount: number | null;
  locked_at: string | null;
  locked_by: string | null;
  blocked_reason: string | null;
}

interface CommissionLinesTableProps {
  lines: CommissionLine[];
  onRetro: (line: CommissionLine) => void;
  onBlock: (line: CommissionLine) => void;
  onAudit: (lineId: string) => void;
  onRefresh: () => void;
}

const formatCurrency = (v: number) =>
  new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 2 }).format(v);

const formatDate = (d: string | null) => {
  if (!d) return '—';
  return new Date(d).toLocaleDateString('fr-FR');
};

const StatusBadge = ({ status }: { status: CommissionLine['status'] }) => {
  if (status === 'certifie') return (
    <Badge className="bg-green-500/15 text-green-400 border-green-500/20 text-[9px] font-black gap-1">
      <CheckCircle2 className="w-3 h-3" /> Certifié
    </Badge>
  );
  if (status === 'retro') return (
    <Badge className="bg-red-500/15 text-red-400 border-red-500/20 text-[9px] font-black gap-1">
      <XCircle className="w-3 h-3" /> Rétro
    </Badge>
  );
  if (status === 'bloquee') return (
    <Badge className="bg-orange-500/15 text-orange-400 border-orange-500/20 text-[9px] font-black gap-1">
      <Ban className="w-3 h-3" /> Bloquée
    </Badge>
  );
  if (status === 'annulee') return (
    <Badge className="bg-gray-500/15 text-gray-400 border-gray-500/20 text-[9px] font-black gap-1">
      <Trash2 className="w-3 h-3" /> Annulée
    </Badge>
  );
  return (
    <Badge className="bg-yellow-500/15 text-yellow-400 border-yellow-500/20 text-[9px] font-black gap-1">
      <Clock className="w-3 h-3" /> En attente
    </Badge>
  );
};

export default function CommissionLinesTable({ lines, onRetro, onBlock, onAudit, onRefresh }: CommissionLinesTableProps) {
  const [certifying, setCertifying] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState<string | null>(null);

  const handleCertify = async (line: CommissionLine) => {
    setCertifying(line.id);
    try {
      const user = await getUser();
      const now = new Date().toISOString();

      const { error } = await bff
        .from('commission_lines')
        .update({
          status: 'certifie',
          certified_by: user?.id,
          certified_at: now,
          locked_at: now,
          locked_by: user?.id,
        } as any)
        .eq('id', line.id);

      if (error) throw error;

      // Audit log
      await bff.from('commission_audit_log').insert({
        commission_line_id: line.id,
        action: 'certified',
        performed_by: user?.id,
        old_status: line.status,
        new_status: 'certifie',
      } as any);

      toast.success('Ligne certifiée et verrouillée');
      onRefresh();
    } catch {
      toast.error('Erreur lors de la certification');
    } finally {
      setCertifying(null);
    }
  };

  const handleCancel = async (line: CommissionLine) => {
    setCancelling(line.id);
    try {
      const user = await getUser();
      const now = new Date().toISOString();

      const { error } = await bff
        .from('commission_lines')
        .update({
          status: 'annulee',
          locked_at: now,
          locked_by: user?.id,
        } as any)
        .eq('id', line.id);

      if (error) throw error;

      // Audit log
      await bff.from('commission_audit_log').insert({
        commission_line_id: line.id,
        action: 'cancelled',
        performed_by: user?.id,
        old_status: line.status,
        new_status: 'annulee',
      } as any);

      toast.success('Ligne annulée');
      onRefresh();
    } catch {
      toast.error("Erreur lors de l'annulation");
    } finally {
      setCancelling(null);
    }
  };

  if (lines.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 gap-2 text-gray-600">
        <CheckCircle2 className="w-8 h-8 opacity-30" />
        <p className="text-sm">Aucune ligne de commission</p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left">
        <thead>
          <tr className="border-b border-white/5">
            {['Date sig.', 'Client', 'Compagnie', 'Produit', 'Base HT/mois', 'Commission', 'Statut', 'Actions'].map(h => (
              <th key={h} className="pb-3 text-[9px] font-black text-gray-500 uppercase tracking-widest pr-4 whitespace-nowrap">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-white/[0.04]">
          {lines.map(line => {
            const isLocked = !!line.locked_at;
            const canAct = line.status === 'en_attente';
            const canCancel = line.status === 'en_attente' || line.status === 'bloquee';

            return (
              <tr key={line.id} className="group hover:bg-white/[0.02] transition-colors">
                <td className="py-3 pr-4 text-[11px] text-gray-300 whitespace-nowrap">{formatDate(line.date_signature)}</td>
                <td className="py-3 pr-4 text-[11px] font-black text-white max-w-[120px] truncate">{line.client_name || '—'}</td>
                <td className="py-3 pr-4 text-[11px] text-gray-300 whitespace-nowrap">{line.company_name || '—'}</td>
                <td className="py-3 pr-4 text-[11px] text-gray-400 max-w-[100px] truncate">{line.product_name || '—'}</td>
                <td className="py-3 pr-4 text-[11px] text-white font-bold whitespace-nowrap">{formatCurrency(line.base_ht)}</td>
                <td className="py-3 pr-4 whitespace-nowrap">
                  <span className="text-[11px] font-black text-[#c9a96e]">{formatCurrency(line.commission_amount)}</span>
                  <span className="text-[9px] text-gray-600 ml-1">({line.commission_rate}%)</span>
                  {line.status === 'retro' && line.retro_amount && (
                    <div className="text-[9px] text-red-400 font-bold">-{formatCurrency(line.retro_amount)}</div>
                  )}
                </td>
                <td className="py-3 pr-4">
                  <div className="flex items-center gap-1.5">
                    <StatusBadge status={line.status} />
                    {isLocked && (
                      <Lock className="w-3 h-3 text-gray-600" title="Verrouillée" />
                    )}
                  </div>
                </td>
                <td className="py-3">
                  <div className="flex items-center gap-1.5">
                    {/* Audit trail button — always visible */}
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-7 w-7 p-0 text-gray-600 hover:text-white"
                      onClick={() => onAudit(line.id)}
                      title="Historique"
                    >
                      <ClipboardList className="w-3.5 h-3.5" />
                    </Button>

                    {canAct && (
                      <>
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7 text-[9px] font-black border-green-500/30 text-green-400 hover:bg-green-500/10 hover:text-green-300 gap-1 px-2"
                          onClick={() => handleCertify(line)}
                          disabled={certifying === line.id}
                        >
                          {certifying === line.id
                            ? <Loader2 className="w-3 h-3 animate-spin" />
                            : <BadgeCheck className="w-3 h-3" />
                          }
                          Certifier
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7 text-[9px] font-black border-red-500/30 text-red-400 hover:bg-red-500/10 hover:text-red-300 gap-1 px-2"
                          onClick={() => onRetro(line)}
                        >
                          <RotateCcw className="w-3 h-3" />
                          Rétro
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7 text-[9px] font-black border-orange-500/30 text-orange-400 hover:bg-orange-500/10 hover:text-orange-300 gap-1 px-2"
                          onClick={() => onBlock(line)}
                        >
                          <Ban className="w-3 h-3" />
                          Bloquer
                        </Button>
                      </>
                    )}

                    {canCancel && !isLocked && (
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 text-[9px] font-black border-gray-500/30 text-gray-400 hover:bg-gray-500/10 hover:text-gray-300 gap-1 px-2"
                        onClick={() => handleCancel(line)}
                        disabled={cancelling === line.id}
                      >
                        {cancelling === line.id
                          ? <Loader2 className="w-3 h-3 animate-spin" />
                          : <Trash2 className="w-3 h-3" />
                        }
                        Annuler
                      </Button>
                    )}

                    {/* Info display for resolved lines */}
                    {line.status === 'certifie' && (
                      <span className="text-[9px] text-gray-600">
                        {line.certified_at ? formatDate(line.certified_at) : ''}
                      </span>
                    )}
                    {line.status === 'retro' && line.retro_reason && (
                      <span className="text-[9px] text-red-400/70 italic truncate max-w-[100px] block">{line.retro_reason}</span>
                    )}
                    {line.status === 'bloquee' && line.blocked_reason && (
                      <span className="text-[9px] text-orange-400/70 italic truncate max-w-[100px] block">{line.blocked_reason}</span>
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
