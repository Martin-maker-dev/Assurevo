import { useState, useEffect } from 'react';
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
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Loader2, Percent, Plus } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

interface Product { id: string; name: string; }
interface Team { id: string; name: string; }
interface Agent { id: string; user_id: string; name: string; }

interface RateOverrideDialogProps {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
  cabinetId: string;
}

export default function RateOverrideDialog({ open, onClose, onSuccess, cabinetId }: RateOverrideDialogProps) {
  const [scope, setScope] = useState<'product' | 'team' | 'user'>('product');
  const [productId, setProductId] = useState('');
  const [teamId, setTeamId] = useState('');
  const [userId, setUserId] = useState('');
  const [initialRate, setInitialRate] = useState('');
  const [recurringRate, setRecurringRate] = useState('');
  const [effectiveFrom, setEffectiveFrom] = useState(new Date().toISOString().split('T')[0]);
  const [effectiveTo, setEffectiveTo] = useState('');
  const [isDefault, setIsDefault] = useState(false);
  const [loading, setLoading] = useState(false);

  const [products, setProducts] = useState<Product[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [agents, setAgents] = useState<Agent[]>([]);

  useEffect(() => {
    if (!open) return;
    // Load products
    bff.from('insurance_products').select('id, name').eq('is_active', true).order('name')
      .then(({ data }) => setProducts((data || []) as Product[]));

    // Load teams for cabinet
    bff.from('teams').select('id, name').eq('cabinet_id', cabinetId).order('name')
      .then(({ data }) => setTeams((data || []) as Team[]));

    // Load agents for cabinet
    bff.from('profile_memberships').select('profile_id').eq('cabinet_id', cabinetId)
      .then(async ({ data: memberships }) => {
        if (!memberships?.length) return;
        const { data: profiles } = await bff
          .from('profiles')
          .select('id, user_id, first_name, last_name')
          .in('id', memberships.map(m => m.profile_id));
        setAgents((profiles || []).map(p => ({
          id: p.id,
          user_id: p.user_id,
          name: `${p.first_name || ''} ${p.last_name || ''}`.trim() || 'Agent',
        })));
      });
  }, [open, cabinetId]);

  const resetForm = () => {
    setScope('product');
    setProductId('');
    setTeamId('');
    setUserId('');
    setInitialRate('');
    setRecurringRate('');
    setEffectiveFrom(new Date().toISOString().split('T')[0]);
    setEffectiveTo('');
    setIsDefault(false);
  };

  const handleSubmit = async () => {
    if (!productId) { toast.error('Sélectionnez un produit'); return; }
    if (scope === 'team' && !teamId) { toast.error('Sélectionnez une équipe'); return; }
    if (scope === 'user' && !userId) { toast.error('Sélectionnez un agent'); return; }

    const initial = parseFloat(initialRate);
    const recurring = parseFloat(recurringRate);
    if (isNaN(initial) || isNaN(recurring) || initial < 0 || recurring < 0) {
      toast.error('Taux invalide');
      return;
    }

    setLoading(true);
    try {
      const user = await getUser();

      const { error } = await bff
        .from('commission_rate_templates')
        .insert({
          cabinet_id: cabinetId,
          product_id: productId,
          team_id: scope === 'team' ? teamId : null,
          user_id: scope === 'user' ? userId : null,
          initial_rate: initial,
          recurring_rate: recurring,
          effective_from: effectiveFrom,
          effective_to: effectiveTo || null,
          is_default: isDefault,
          created_by: user?.id,
        } as any);

      if (error) throw error;

      toast.success('Barème créé');
      resetForm();
      onSuccess();
    } catch (e: any) {
      if (e?.code === '23505') {
        toast.error('Un barème existe déjà pour cette combinaison et cette date');
      } else {
        toast.error('Erreur lors de la création du barème');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={() => { resetForm(); onClose(); }}>
      <DialogContent className="bg-[#111] border border-white/10 text-white max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-sm font-black uppercase tracking-widest">
            <Plus className="w-4 h-4 text-[#c9a96e]" />
            Nouveau barème de commission
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* Scope selector */}
          <div className="space-y-1.5">
            <Label className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Niveau *</Label>
            <Select value={scope} onValueChange={v => setScope(v as any)}>
              <SelectTrigger className="bg-white/5 border-white/10 text-white h-9 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-[#1a1a1a] border-white/10">
                <SelectItem value="product" className="text-xs text-white hover:bg-white/10">Produit (défaut)</SelectItem>
                <SelectItem value="team" className="text-xs text-white hover:bg-white/10">Équipe</SelectItem>
                <SelectItem value="user" className="text-xs text-white hover:bg-white/10">Agent</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Product selector */}
          <div className="space-y-1.5">
            <Label className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Produit *</Label>
            <Select value={productId} onValueChange={setProductId}>
              <SelectTrigger className="bg-white/5 border-white/10 text-white h-9 text-xs">
                <SelectValue placeholder="Choisir un produit" />
              </SelectTrigger>
              <SelectContent className="bg-[#1a1a1a] border-white/10 max-h-[200px]">
                {products.map(p => (
                  <SelectItem key={p.id} value={p.id} className="text-xs text-white hover:bg-white/10">{p.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Team selector */}
          {scope === 'team' && (
            <div className="space-y-1.5">
              <Label className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Équipe *</Label>
              <Select value={teamId} onValueChange={setTeamId}>
                <SelectTrigger className="bg-white/5 border-white/10 text-white h-9 text-xs">
                  <SelectValue placeholder="Choisir une équipe" />
                </SelectTrigger>
                <SelectContent className="bg-[#1a1a1a] border-white/10">
                  {teams.map(t => (
                    <SelectItem key={t.id} value={t.id} className="text-xs text-white hover:bg-white/10">{t.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {/* Agent selector */}
          {scope === 'user' && (
            <div className="space-y-1.5">
              <Label className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Agent *</Label>
              <Select value={userId} onValueChange={setUserId}>
                <SelectTrigger className="bg-white/5 border-white/10 text-white h-9 text-xs">
                  <SelectValue placeholder="Choisir un agent" />
                </SelectTrigger>
                <SelectContent className="bg-[#1a1a1a] border-white/10 max-h-[200px]">
                  {agents.map(a => (
                    <SelectItem key={a.user_id} value={a.user_id} className="text-xs text-white hover:bg-white/10">{a.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {/* Rates */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Taux initial (%) *</Label>
              <div className="relative">
                <Input
                  type="number"
                  step="0.01"
                  min="0"
                  max="100"
                  value={initialRate}
                  onChange={e => setInitialRate(e.target.value)}
                  className="bg-white/5 border-white/10 text-white h-9 text-xs pr-8"
                  placeholder="0.00"
                />
                <Percent className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3 h-3 text-gray-500" />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Taux récurrent (%) *</Label>
              <div className="relative">
                <Input
                  type="number"
                  step="0.01"
                  min="0"
                  max="100"
                  value={recurringRate}
                  onChange={e => setRecurringRate(e.target.value)}
                  className="bg-white/5 border-white/10 text-white h-9 text-xs pr-8"
                  placeholder="0.00"
                />
                <Percent className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3 h-3 text-gray-500" />
              </div>
            </div>
          </div>

          {/* Dates */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Effectif depuis</Label>
              <Input
                type="date"
                value={effectiveFrom}
                onChange={e => setEffectiveFrom(e.target.value)}
                className="bg-white/5 border-white/10 text-white h-9 text-xs"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Jusqu'au (optionnel)</Label>
              <Input
                type="date"
                value={effectiveTo}
                onChange={e => setEffectiveTo(e.target.value)}
                className="bg-white/5 border-white/10 text-white h-9 text-xs"
              />
            </div>
          </div>

          {/* Default toggle */}
          <div className="flex items-center justify-between bg-white/[0.03] rounded-xl p-3 border border-white/5">
            <div>
              <div className="text-[10px] font-black text-white">Modèle par défaut</div>
              <div className="text-[9px] text-gray-500">S'applique automatiquement aux nouveaux mandataires</div>
            </div>
            <Switch checked={isDefault} onCheckedChange={setIsDefault} />
          </div>
        </div>

        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => { resetForm(); onClose(); }}
            className="border-white/10 text-gray-400 hover:text-white text-xs">
            Annuler
          </Button>
          <Button onClick={handleSubmit} disabled={loading}
            className="bg-[#c9a96e]/20 text-[#c9a96e] border border-[#c9a96e]/30 hover:bg-[#c9a96e]/30 text-xs font-black gap-2">
            {loading ? <Loader2 className="w-3 h-3 animate-spin" /> : <Plus className="w-3 h-3" />}
            Créer le barème
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
