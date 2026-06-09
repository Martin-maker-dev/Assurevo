import { FileDown, Send, Loader2, CheckCircle2, AlertTriangle, PenLine } from 'lucide-react';
import { bff } from "@/lib/bff/client";
import { getUser } from "@/lib/auth";
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { apiPost } from '@/lib/apiClient';
import { toast } from 'sonner';
import { useState, useEffect } from 'react';
import type { CommissionLine } from './CommissionLinesTable';
import BordereauSignatureStatus from './BordereauSignatureStatus';

interface BordereauCertificationWorkflowProps {
  lines: CommissionLine[];
  agentId: string;
  bordereauId: string | null;
  onRefresh: () => void;
}

const formatCurrency = (v: number) =>
  new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 2 }).format(v);

export default function BordereauCertificationWorkflow({
  lines,
  agentId,
  bordereauId,
  onRefresh,
}: BordereauCertificationWorkflowProps) {
  const [generating, setGenerating] = useState(false);
  const [signing, setSigning] = useState(false);
  const [transmitting, setTransmitting] = useState(false);
  const [signatureStatus, setSignatureStatus] = useState<string>('none');
  const [pdfCertifiedUrl, setPdfCertifiedUrl] = useState<string | null>(null);

  // Load bordereau signature status
  useEffect(() => {
    if (!bordereauId) return;
    (async () => {
      const { data } = await bff
        .from('bordereaux')
        .select('signature_status, pdf_certified_url')
        .eq('id', bordereauId)
        .single();
      if (data) {
        setSignatureStatus((data as any).signature_status || 'none');
        setPdfCertifiedUrl((data as any).pdf_certified_url || null);
      }
    })();
  }, [bordereauId]);

  const totalBrut = lines.reduce((s, l) => s + l.commission_amount, 0);
  const totalRetros = lines.reduce((s, l) => s + (l.retro_amount || 0), 0);
  const netAPayer = totalBrut - totalRetros;
  const pendingLines = lines.filter(l => l.status === 'en_attente').length;
  const allResolved = pendingLines === 0 && lines.length > 0;

  const handleGenerate = async () => {
    if (!bordereauId) {
      toast.error("Aucun bordereau associé. Générez d'abord un bordereau depuis la page Bordereaux.");
      return;
    }
    setGenerating(true);
    try {
      const res = await apiPost<{ pdfUrl: string }>('/bordereaux/generate-certified', {
        bordereauId,
        agentId,
      });

      const { pdfUrl } = res;
      setPdfCertifiedUrl(pdfUrl);
      window.open(pdfUrl, '_blank');
      toast.success('Bordereau certifié généré');
      onRefresh();
    } catch (e: any) {
      toast.error(e?.message || 'Erreur lors de la génération du PDF');
    } finally {
      setGenerating(false);
    }
  };

  const handleSign = async () => {
    if (!bordereauId) return;
    setSigning(true);
    try {
      const user = await getUser();
      if (!user) throw new Error('Non authentifié');

      // Get cabinet user info (signer)
      const { data: cabinetProfile } = await bff
        .from('profiles')
        .select('first_name, last_name, email')
        .eq('user_id', user.id)
        .single();

      if (!cabinetProfile?.email) throw new Error('Profil cabinet incomplet');

      // Get mandataire info
      const { data: agentProfile } = await bff
        .from('profiles')
        .select('first_name, last_name, email')
        .eq('user_id', agentId)
        .single();

      if (!agentProfile?.email) throw new Error('Email du mandataire introuvable');

      await apiPost('/bordereaux/send-signature', {
        bordereauId,
        cabinetEmail: cabinetProfile.email,
        cabinetName: `${cabinetProfile.first_name || ''} ${cabinetProfile.last_name || ''}`.trim(),
        mandataireEmail: agentProfile.email,
        mandataireName: `${agentProfile.first_name || ''} ${agentProfile.last_name || ''}`.trim(),
      });

      setSignatureStatus('pending_cabinet');
      toast.success('Bordereau envoyé en signature');
      onRefresh();
    } catch (e: any) {
      toast.error(e?.message || 'Erreur lors de l\'envoi en signature');
    } finally {
      setSigning(false);
    }
  };

  const handleTransmit = async () => {
    if (!bordereauId) return;
    setTransmitting(true);
    try {
      const { error } = await bff
        .from('bordereaux')
        .update({ transmitted_to_accounting_at: new Date().toISOString() })
        .eq('id', bordereauId);
      if (error) throw error;
      toast.success('Bordereau transmis à la comptabilité');
      onRefresh();
    } catch {
      toast.error('Erreur lors de la transmission');
    } finally {
      setTransmitting(false);
    }
  };

  if (lines.length === 0) return null;

  const canSign = allResolved && pdfCertifiedUrl && (signatureStatus === 'none' || signatureStatus === 'declined');
  const canTransmit = signatureStatus === 'completed';

  return (
    <div className="bg-[#111] border border-white/10 rounded-2xl p-4 space-y-4">
      {/* Totals row */}
      <div className="flex items-center gap-6 flex-wrap">
        <div>
          <div className="text-[9px] font-black text-gray-500 uppercase tracking-widest">Total brut</div>
          <div className="text-sm font-black text-white">{formatCurrency(totalBrut)}</div>
        </div>
        {totalRetros > 0 && (
          <div>
            <div className="text-[9px] font-black text-gray-500 uppercase tracking-widest">Total rétros</div>
            <div className="text-sm font-black text-red-400">-{formatCurrency(totalRetros)}</div>
          </div>
        )}
        <div>
          <div className="text-[9px] font-black text-gray-500 uppercase tracking-widest">Net à payer</div>
          <div className="text-sm font-black text-[#c9a96e]">{formatCurrency(netAPayer)}</div>
        </div>
        {!allResolved && (
          <div className="flex items-center gap-1.5 text-yellow-400 bg-yellow-500/10 px-3 py-1.5 rounded-lg">
            <AlertTriangle className="w-3 h-3" />
            <span className="text-[9px] font-black">{pendingLines} ligne{pendingLines > 1 ? 's' : ''} en attente</span>
          </div>
        )}
        {allResolved && (
          <div className="flex items-center gap-1.5 text-green-400 bg-green-500/10 px-3 py-1.5 rounded-lg">
            <CheckCircle2 className="w-3 h-3" />
            <span className="text-[9px] font-black">Toutes les lignes traitées</span>
          </div>
        )}
      </div>

      {/* Workflow actions */}
      <div className="flex items-center gap-2 flex-wrap">
        {/* Step 1: Generate certified PDF */}
        <Button
          onClick={handleGenerate}
          disabled={!allResolved || generating}
          className="bg-[#c9a96e]/20 text-[#c9a96e] border border-[#c9a96e]/30 hover:bg-[#c9a96e]/30 text-[10px] font-black gap-2 h-9"
        >
          {generating ? <Loader2 className="w-3 h-3 animate-spin" /> : <FileDown className="w-3 h-3" />}
          Générer bordereau certifié
        </Button>

        {/* Step 2: Sign (cabinet first, then auto-send to mandataire) */}
        <Button
          onClick={handleSign}
          disabled={!canSign || signing}
          className="bg-blue-500/20 text-blue-400 border border-blue-500/30 hover:bg-blue-500/30 text-[10px] font-black gap-2 h-9"
        >
          {signing ? <Loader2 className="w-3 h-3 animate-spin" /> : <PenLine className="w-3 h-3" />}
          Signer le bordereau
        </Button>

        {/* Step 3: Transmit to accounting (only after both signatures) */}
        <Button
          onClick={handleTransmit}
          disabled={!canTransmit || transmitting}
          variant="outline"
          className="border-white/10 text-gray-400 hover:text-white text-[10px] font-black gap-2 h-9"
        >
          {transmitting ? <Loader2 className="w-3 h-3 animate-spin" /> : <Send className="w-3 h-3" />}
          Transmettre compta
        </Button>

        {/* Signature status badge */}
        {signatureStatus !== 'none' && (
          <BordereauSignatureStatus status={signatureStatus} />
        )}
      </div>

      {/* Workflow progress indicator */}
      {signatureStatus !== 'none' && (
        <div className="flex items-center gap-2 text-[9px] text-gray-600">
          <span className={signatureStatus === 'completed' ? 'text-green-400' : 'text-gray-500'}>
            1. PDF certifié
          </span>
          <span className="text-gray-700">→</span>
          <span className={
            signatureStatus === 'cabinet_signed' || signatureStatus === 'completed'
              ? 'text-green-400'
              : signatureStatus === 'pending_cabinet' ? 'text-yellow-400' : 'text-gray-500'
          }>
            2. Signature cabinet
          </span>
          <span className="text-gray-700">→</span>
          <span className={
            signatureStatus === 'completed'
              ? 'text-green-400'
              : signatureStatus === 'pending_mandataire' || signatureStatus === 'cabinet_signed'
                ? 'text-yellow-400' : 'text-gray-500'
          }>
            3. Signature mandataire
          </span>
          <span className="text-gray-700">→</span>
          <span className="text-gray-500">4. Comptabilité</span>
        </div>
      )}
    </div>
  );
}
