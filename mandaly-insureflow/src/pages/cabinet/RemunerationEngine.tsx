import { useEffect, useState } from 'react';
import { bff } from "@/lib/bff/client";
import { getUser } from "@/lib/auth";
import { supabase } from '@/integrations/supabase/client';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Settings2, Package, Users, UserCircle, Plus } from 'lucide-react';
import { PageHeader } from '@/components/PageHeader';
import { useCommissionRates } from '@/hooks/useCommissionRates';
import RateConfigurationTable from '@/components/commissions/RateConfigurationTable';
import RateOverrideDialog from '@/components/commissions/RateOverrideDialog';

interface ProductInfo { id: string; name: string; }
interface TeamInfo { id: string; name: string; }
interface AgentInfo { user_id: string; name: string; }

export default function RemunerationEngine() {
  const [cabinetId, setCabinetId] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [products, setProducts] = useState<ProductInfo[]>([]);
  const [teams, setTeams] = useState<TeamInfo[]>([]);
  const [agents, setAgents] = useState<AgentInfo[]>([]);

  const { productTemplates, teamTemplates, userTemplates, isLoading, updateTemplate, deleteTemplate } = useCommissionRates(cabinetId);

  // Load cabinet ID
  useEffect(() => {
    (async () => {
      const user = await getUser();
      if (!user) return;

      const { data: profile } = await bff.from('profiles').select('id').eq('user_id', user.id).single();
      if (!profile) return;

      const { data: membership } = await bff.from('profile_memberships')
        .select('cabinet_id').eq('profile_id', profile.id).maybeSingle();
      if (!membership?.cabinet_id) return;

      setCabinetId(membership.cabinet_id);

      // Load reference data
      const { data: prods } = await bff.from('insurance_products')
        .select('id, name').eq('is_active', true).order('name');
      setProducts((prods || []) as ProductInfo[]);

      const { data: tms } = await bff.from('teams')
        .select('id, name').eq('cabinet_id', membership.cabinet_id).order('name');
      setTeams((tms || []) as TeamInfo[]);

      const { data: memberships } = await bff.from('profile_memberships')
        .select('profile_id').eq('cabinet_id', membership.cabinet_id);
      if (memberships?.length) {
        const { data: profiles } = await bff.from('profiles')
          .select('user_id, first_name, last_name').in('id', memberships.map(m => m.profile_id));
        setAgents((profiles || []).map(p => ({
          user_id: p.user_id,
          name: `${p.first_name || ''} ${p.last_name || ''}`.trim() || 'Agent',
        })));
      }
    })();
  }, []);

  const productMap = new Map(products.map(p => [p.id, p.name]));
  const teamMap = new Map(teams.map(t => [t.id, t.name]));
  const agentMap = new Map(agents.map(a => [a.user_id, a.name]));

  const handleUpdate = async (id: string, initial_rate: number, recurring_rate: number) => {
    await updateTemplate.mutateAsync({ id, initial_rate, recurring_rate });
  };

  const handleDelete = async (id: string) => {
    await deleteTemplate.mutateAsync(id);
  };

  const getProductScopeName = (t: any) => productMap.get(t.product_id) || 'Produit inconnu';
  const getTeamScopeName = (t: any) => `${teamMap.get(t.team_id) || 'Équipe'} — ${productMap.get(t.product_id) || 'Produit'}`;
  const getUserScopeName = (t: any) => `${agentMap.get(t.user_id) || 'Agent'} — ${productMap.get(t.product_id) || 'Produit'}`;

  return (
    <div className="min-h-screen bg-[#050505] p-8">
      <div className="max-w-7xl mx-auto space-y-8">
        <div className="flex items-start justify-between">
          <PageHeader
            title="Moteur de rémunération"
            subtitle="Barèmes de commission • Produits • Équipes • Agents"
          />
          <Button
            onClick={() => setShowCreate(true)}
            className="bg-[#c9a96e]/20 text-[#c9a96e] border border-[#c9a96e]/30 hover:bg-[#c9a96e]/30 text-[10px] font-black gap-2 h-9"
          >
            <Plus className="w-3.5 h-3.5" />
            Nouveau barème
          </Button>
        </div>

        {/* Stats summary */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-[#111] border border-white/5 rounded-2xl p-4">
            <div className="flex items-center gap-2 mb-2">
              <Package className="w-4 h-4 text-[#c9a96e]" />
              <span className="text-[9px] font-black text-gray-500 uppercase tracking-widest">Barèmes produits</span>
            </div>
            <div className="text-2xl font-black text-white">{productTemplates.length}</div>
          </div>
          <div className="bg-[#111] border border-white/5 rounded-2xl p-4">
            <div className="flex items-center gap-2 mb-2">
              <Users className="w-4 h-4 text-blue-400" />
              <span className="text-[9px] font-black text-gray-500 uppercase tracking-widest">Overrides équipes</span>
            </div>
            <div className="text-2xl font-black text-white">{teamTemplates.length}</div>
          </div>
          <div className="bg-[#111] border border-white/5 rounded-2xl p-4">
            <div className="flex items-center gap-2 mb-2">
              <UserCircle className="w-4 h-4 text-purple-400" />
              <span className="text-[9px] font-black text-gray-500 uppercase tracking-widest">Overrides agents</span>
            </div>
            <div className="text-2xl font-black text-white">{userTemplates.length}</div>
          </div>
        </div>

        <Tabs defaultValue="produits" className="space-y-6">
          <TabsList className="bg-zinc-900 border border-white/5 p-1 rounded-2xl h-auto">
            <TabsTrigger value="produits" className="text-[10px] font-black uppercase tracking-widest px-5 py-2 rounded-xl data-[state=active]:bg-white/5 data-[state=active]:text-white text-gray-500">
              <Package className="w-3.5 h-3.5 mr-2" /> Produits
            </TabsTrigger>
            <TabsTrigger value="equipes" className="text-[10px] font-black uppercase tracking-widest px-5 py-2 rounded-xl data-[state=active]:bg-white/5 data-[state=active]:text-white text-gray-500">
              <Users className="w-3.5 h-3.5 mr-2" /> Équipes
            </TabsTrigger>
            <TabsTrigger value="agents" className="text-[10px] font-black uppercase tracking-widest px-5 py-2 rounded-xl data-[state=active]:bg-white/5 data-[state=active]:text-white text-gray-500">
              <UserCircle className="w-3.5 h-3.5 mr-2" /> Agents
            </TabsTrigger>
          </TabsList>

          <TabsContent value="produits">
            <div className="glass-card rounded-3xl p-6 border-white/5">
              <div className="flex items-center justify-between mb-5">
                <div>
                  <h2 className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Barèmes par produit</h2>
                  <p className="text-[9px] text-gray-600 mt-0.5">Taux par défaut appliqués à tous les mandataires</p>
                </div>
              </div>
              {isLoading ? (
                <div className="space-y-3">{[1, 2, 3].map(i => <div key={i} className="h-12 bg-white/5 rounded-lg animate-pulse" />)}</div>
              ) : (
                <RateConfigurationTable
                  templates={productTemplates}
                  scopeLabel="Produit"
                  getScopeName={getProductScopeName}
                  onUpdate={handleUpdate}
                  onDelete={handleDelete}
                />
              )}
            </div>
          </TabsContent>

          <TabsContent value="equipes">
            <div className="glass-card rounded-3xl p-6 border-white/5">
              <div className="flex items-center justify-between mb-5">
                <div>
                  <h2 className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Barèmes par équipe</h2>
                  <p className="text-[9px] text-gray-600 mt-0.5">Overrides qui s'appliquent à tous les membres d'une équipe</p>
                </div>
              </div>
              {isLoading ? (
                <div className="space-y-3">{[1, 2, 3].map(i => <div key={i} className="h-12 bg-white/5 rounded-lg animate-pulse" />)}</div>
              ) : (
                <RateConfigurationTable
                  templates={teamTemplates}
                  scopeLabel="Équipe / Produit"
                  getScopeName={getTeamScopeName}
                  onUpdate={handleUpdate}
                  onDelete={handleDelete}
                />
              )}
            </div>
          </TabsContent>

          <TabsContent value="agents">
            <div className="glass-card rounded-3xl p-6 border-white/5">
              <div className="flex items-center justify-between mb-5">
                <div>
                  <h2 className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Barèmes par agent</h2>
                  <p className="text-[9px] text-gray-600 mt-0.5">Taux individuels — priorité maximale dans la cascade</p>
                </div>
              </div>
              {isLoading ? (
                <div className="space-y-3">{[1, 2, 3].map(i => <div key={i} className="h-12 bg-white/5 rounded-lg animate-pulse" />)}</div>
              ) : (
                <RateConfigurationTable
                  templates={userTemplates}
                  scopeLabel="Agent / Produit"
                  getScopeName={getUserScopeName}
                  onUpdate={handleUpdate}
                  onDelete={handleDelete}
                />
              )}
            </div>
          </TabsContent>
        </Tabs>

        {/* Cascade explanation */}
        <div className="bg-[#111] border border-white/5 rounded-2xl p-5">
          <h3 className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-3">Cascade de résolution</h3>
          <div className="flex items-center gap-3 text-[10px]">
            <span className="bg-purple-500/15 text-purple-400 px-3 py-1 rounded-lg font-black">Agent</span>
            <span className="text-gray-600">{'>'}</span>
            <span className="bg-blue-500/15 text-blue-400 px-3 py-1 rounded-lg font-black">Équipe</span>
            <span className="text-gray-600">{'>'}</span>
            <span className="bg-[#c9a96e]/15 text-[#c9a96e] px-3 py-1 rounded-lg font-black">Produit (défaut)</span>
          </div>
          <p className="text-[9px] text-gray-600 mt-2">
            Le système utilise le taux le plus spécifique. Si un agent a un taux personnalisé, il prime sur le taux de son équipe et le taux par défaut du produit.
          </p>
        </div>

        {/* Create dialog */}
        {cabinetId && (
          <RateOverrideDialog
            open={showCreate}
            onClose={() => setShowCreate(false)}
            onSuccess={() => setShowCreate(false)}
            cabinetId={cabinetId}
          />
        )}
      </div>
    </div>
  );
}
