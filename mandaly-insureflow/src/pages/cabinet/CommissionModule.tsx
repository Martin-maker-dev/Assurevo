import { useCallback, useEffect, useMemo, useState } from 'react';
import { bff } from "@/lib/bff/client";
import { getUser } from "@/lib/auth";
import {
  Activity,
  AlertCircle,
  ArrowDownLeft,
  ArrowLeft,
  Calendar,
  CheckCircle,
  CheckCircle2,
  ChevronRight,
  Fingerprint,
  History,
  MinusCircle,
  RefreshCcw,
  RotateCcw,
  SendToBack,
  ShieldCheck,
  ShieldX,
  Target,
  TrendingUp,
  TrendingUp as TrendingUpIcon,
} from 'lucide-react';
import { endOfDay, endOfMonth, startOfDay, startOfMonth } from 'date-fns';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart as RePieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import type { CommissionLine } from '@/components/commissions/CommissionLinesTable';
import { PageHeader } from '@/components/PageHeader';
import DateRangePicker, { type DateRange } from '@/components/dashboard/DateRangePicker';
import RetroCommissionDialog from '@/components/commissions/RetroCommissionDialog';
import BlockLineDialog from '@/components/commissions/BlockLineDialog';
import CommissionAuditTrail from '@/components/commissions/CommissionAuditTrail';
import BordereauCertificationWorkflow from '@/components/commissions/BordereauCertificationWorkflow';
import BordereauImportTab from '@/components/commissions/BordereauImportTab';
import { Upload } from 'lucide-react';

type ActiveTab = 'validation' | '360_flux' | 'retro' | 'import';
type RoleFilter = 'ALL' | 'manager' | 'mandataire';

type CommissionLineExt = CommissionLine & {
  agent_id?: string | null;
  bordereau_id?: string | null;
  created_at?: string | null;
};

interface AgentSummary {
  agentId: string;
  firstName: string;
  lastName: string;
  role: 'manager' | 'mandataire' | 'autre';
  pendingCount: number;
  totalAmount: number;
  totalLines: number;
}

const formatCurrency = (v: number) =>
  new Intl.NumberFormat('fr-FR', {
    style: 'currency',
    currency: 'EUR',
    maximumFractionDigits: 0,
  }).format(v);

export default function CommissionModule() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('validation');
  const [selectedAgentId, setSelectedAgentId] = useState<string | null>(null);
  const [dateRange, setDateRange] = useState<DateRange>(() => {
    const now = new Date();
    return {
      start: startOfMonth(now),
      end: endOfMonth(now),
    };
  });
  const [agentSearchTerm, setAgentSearchTerm] = useState('');
  const [roleFilter, setRoleFilter] = useState<RoleFilter>('ALL');
  const [isLoading, setIsLoading] = useState(true);
  const [isCertifyingLineId, setIsCertifyingLineId] = useState<string | null>(null);

  const [agents, setAgents] = useState<AgentSummary[]>([]);
  const [allLines, setAllLines] = useState<CommissionLineExt[]>([]);

  const [cabinetId, setCabinetId] = useState<string | null>(null);

  const [retroTarget, setRetroTarget] = useState<CommissionLine | null>(null);
  const [blockTarget, setBlockTarget] = useState<CommissionLine | null>(null);
  const [auditLineId, setAuditLineId] = useState<string | null>(null);

  const periodRange = useMemo(
    () => ({
      startIso: startOfDay(dateRange.start).toISOString(),
      endIso: endOfDay(dateRange.end).toISOString(),
    }),
    [dateRange]
  );

  const loadCommissionData = useCallback(async () => {
    setIsLoading(true);
    try {
      const user = await getUser();
      if (!user) {
        setAgents([]);
        setAllLines([]);
        return;
      }

      const { data: currentProfile } = await bff
        .from('profiles')
        .select('id')
        .eq('user_id', user.id)
        .single();
      if (!currentProfile?.id) {
        setAgents([]);
        setAllLines([]);
        return;
      }

      const { data: ownMembership } = await bff
        .from('profile_memberships')
        .select('cabinet_id')
        .eq('profile_id', currentProfile.id)
        .maybeSingle();
      if (!ownMembership?.cabinet_id) {
        setAgents([]);
        setAllLines([]);
        return;
      }

      setCabinetId(ownMembership.cabinet_id as string);

      const { data: memberships } = await bff
        .from('profile_memberships')
        .select('profile_id')
        .eq('cabinet_id', ownMembership.cabinet_id);

      const profileIds = (memberships || []).map((m) => m.profile_id).filter(Boolean);
      if (profileIds.length === 0) {
        setAgents([]);
        setAllLines([]);
        return;
      }

      const { data: profiles } = await bff
        .from('profiles')
        .select('id, user_id, first_name, last_name')
        .in('id', profileIds);

      const memberProfiles = (profiles || []).filter((p) => !!p.user_id);
      const memberUserIds = memberProfiles.map((p) => p.user_id) as string[];

      if (memberUserIds.length === 0) {
        setAgents([]);
        setAllLines([]);
        return;
      }

      const [{ data: roles }, { data: lines }] = await Promise.all([
        bff
          .from('user_roles')
          .select('user_id, role')
          .in('user_id', memberUserIds),
        bff
          .from('commission_lines')
          .select('*')
          .in('agent_id', memberUserIds)
          .gte('created_at', periodRange.startIso)
          .lte('created_at', periodRange.endIso)
          .order('created_at', { ascending: false }),
      ]);

      const safeLines = (lines || []) as CommissionLineExt[];
      setAllLines(safeLines);

      const roleByUserId = new Map<string, string>((roles || []).map((r) => [r.user_id, r.role]));
      const profileByUserId = new Map(memberProfiles.map((p) => [p.user_id as string, p]));
      const summaryByAgent = new Map<string, AgentSummary>();

      memberUserIds.forEach((userId) => {
        const profile = profileByUserId.get(userId);
        if (!profile) return;

        const role = roleByUserId.get(userId);
        summaryByAgent.set(userId, {
          agentId: userId,
          firstName: profile.first_name || '',
          lastName: profile.last_name || 'Agent',
          role: role === 'manager' ? 'manager' : role === 'mandataire' ? 'mandataire' : 'autre',
          pendingCount: 0,
          totalAmount: 0,
          totalLines: 0,
        });
      });

      safeLines.forEach((line) => {
        if (!line.agent_id) return;
        const summary = summaryByAgent.get(line.agent_id);
        if (!summary) return;

        summary.totalLines += 1;
        summary.pendingCount += line.status === 'en_attente' ? 1 : 0;

        const lineAmount =
          line.status === 'retro'
            ? -Math.abs(Number(line.retro_amount || 0))
            : Number(line.commission_amount || 0);

        summary.totalAmount += lineAmount;
      });

      setAgents(Array.from(summaryByAgent.values()).filter((a) => a.totalLines > 0));
    } catch (error) {
      console.error('Erreur chargement commissions:', error);
      toast.error('Erreur lors du chargement des commissions');
    } finally {
      setIsLoading(false);
    }
  }, [periodRange.endIso, periodRange.startIso]);

  useEffect(() => {
    loadCommissionData();
  }, [loadCommissionData]);

  const selectedAgent = useMemo(
    () => agents.find((a) => a.agentId === selectedAgentId) || null,
    [agents, selectedAgentId]
  );

  const currentAgentLines = useMemo(() => {
    if (!selectedAgentId) return [];
    return allLines.filter((line) => line.agent_id === selectedAgentId);
  }, [allLines, selectedAgentId]);

  const filteredAgents = useMemo(() => {
    return agents
      .filter((agent) => {
        if (roleFilter === 'ALL') return true;
        return agent.role === roleFilter;
      })
      .filter((agent) => {
        if (!agentSearchTerm.trim()) return true;
        const fullName = `${agent.firstName} ${agent.lastName}`.toLowerCase();
        return fullName.includes(agentSearchTerm.toLowerCase());
      });
  }, [agents, roleFilter, agentSearchTerm]);

  const fluxStats = useMemo(() => {
    const totalExpected = allLines.reduce((sum, line) => sum + Number(line.commission_amount || 0), 0);
    const totalRetro = allLines
      .filter((line) => line.status === 'retro')
      .reduce((sum, line) => sum + Number(line.retro_amount || 0), 0);

    return {
      totalExpected,
      totalRetro,
      count: allLines.length,
    };
  }, [allLines]);

  const insurerReliabilityData = useMemo(() => {
    const map = new Map<string, number>();
    allLines.forEach((line) => {
      const company = line.company_name || 'Inconnue';
      map.set(company, (map.get(company) || 0) + Number(line.commission_amount || 0));
    });

    return Array.from(map.entries())
      .map(([company, reliability]) => ({ company, reliability: Math.round(reliability) }))
      .sort((a, b) => b.reliability - a.reliability)
      .slice(0, 8);
  }, [allLines]);

  const retroReasonData = useMemo(() => {
    const map = new Map<string, number>();
    allLines
      .filter((line) => line.status === 'retro')
      .forEach((line) => {
        const reason = line.retro_reason || 'Autre';
        map.set(reason, (map.get(reason) || 0) + Number(line.retro_amount || 0));
      });

    const palette = ['#ef4444', '#f59e0b', '#3b82f6', '#22c55e', '#a855f7'];

    return Array.from(map.entries()).map(([name, value], index) => ({
      name,
      value,
      fill: palette[index % palette.length],
    }));
  }, [allLines]);

  const retroLines = useMemo(
    () => allLines.filter((line) => line.status === 'retro'),
    [allLines]
  );

  const selectedBordereauId = useMemo(() => {
    const ids = Array.from(
      new Set(currentAgentLines.map((line) => line.bordereau_id).filter(Boolean))
    );
    return (ids[0] as string | undefined) || null;
  }, [currentAgentLines]);

  const handleRefresh = () => {
    void loadCommissionData();
  };

  const handleCertifyLine = async (line: CommissionLineExt) => {
    if (line.status !== 'en_attente') return;

    setIsCertifyingLineId(line.id);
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
        } as never)
        .eq('id', line.id);

      if (error) throw error;

      await bff.from('commission_audit_log').insert({
        commission_line_id: line.id,
        action: 'certified',
        performed_by: user?.id,
        old_status: line.status,
        new_status: 'certifie',
      } as never);

      toast.success('Ligne certifiee');
      handleRefresh();
    } catch (error) {
      console.error('Erreur certification:', error);
      toast.error('Erreur lors de la certification');
    } finally {
      setIsCertifyingLineId(null);
    }
  };

  const renderAgentList = () => (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex flex-col md:flex-row gap-4 items-center justify-between bg-[#0d0d0d] p-4 rounded-2xl border border-white/5">
        <div className="relative flex-1 w-full md:max-w-md">
          <input
            type="text"
            placeholder="Rechercher un mandataire ou manager..."
            className="w-full bg-[#050505] border border-white/10 rounded-xl px-4 py-2.5 text-sm text-white placeholder:text-gray-600 focus:border-[#c9a96e]/40 outline-none transition-all"
            value={agentSearchTerm}
            onChange={(e) => setAgentSearchTerm(e.target.value)}
          />
        </div>
        <div className="flex bg-[#050505] p-1 rounded-xl border border-white/10">
          {[
            { id: 'ALL', label: 'Tous' },
            { id: 'manager', label: 'Managers' },
            { id: 'mandataire', label: 'Mandataires' },
          ].map((btn) => (
            <button
              key={btn.id}
              onClick={() => setRoleFilter(btn.id as RoleFilter)}
              className={`px-6 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all ${roleFilter === btn.id
                ? 'bg-[#c9a96e]/20 text-[#c9a96e] border border-[#c9a96e]/30'
                : 'text-gray-500 hover:text-white'
                }`}
            >
              {btn.label}
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-24 bg-[#0d0d0d] rounded-2xl border border-white/5 animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="space-y-4">
          {filteredAgents.length > 0 ? (
            filteredAgents.map((agent) => (
              <div
                key={agent.agentId}
                onClick={() => setSelectedAgentId(agent.agentId)}
                className={`bg-[#0d0d0d] border p-5 rounded-2xl hover:border-[#c9a96e]/30 transition-all cursor-pointer group flex items-center justify-between gap-6 ${agent.pendingCount === 0 ? 'border-green-500/20' : 'border-white/5'
                  }`}
              >
                <div className="flex items-center gap-6 min-w-[300px]">
                  <div
                    className={`w-12 h-12 rounded-xl flex items-center justify-center text-black font-black text-lg ${agent.role === 'manager' ? 'bg-blue-500' : 'bg-yellow-500'
                      }`}
                  >
                    {(agent.lastName || 'A')[0]}
                  </div>
                  <div>
                    <h3 className="text-lg font-black text-white group-hover:text-[#c9a96e] transition-colors">
                      {agent.firstName} {agent.lastName}
                    </h3>
                    <p className="text-[10px] text-gray-500 font-bold uppercase tracking-widest mt-1">
                      {agent.role === 'manager' ? 'Manager de Team' : 'Mandataire Cabinet'}
                    </p>
                  </div>
                </div>
                <div className="flex-1 flex items-center justify-center gap-10">
                  {agent.pendingCount > 0 ? (
                    <div className="flex items-center gap-4 bg-red-500/5 border border-red-500/20 px-6 py-3 rounded-2xl">
                      <AlertCircle className="w-5 h-5 text-red-500 animate-pulse" />
                      <p className="text-sm font-black text-red-500 italic uppercase leading-none">
                        {agent.pendingCount} LIGNES A VERIFIER
                      </p>
                    </div>
                  ) : (
                    <div className="flex items-center gap-4 bg-green-500/5 border border-green-500/20 px-6 py-3 rounded-2xl">
                      <CheckCircle2 className="w-5 h-5 text-green-500" />
                      <p className="text-sm font-black text-green-500 italic uppercase leading-none">
                        VERIFICATION TERMINEE
                      </p>
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-12 text-right">
                  <div className="flex flex-col items-end">
                    <p className="text-[9px] font-black text-gray-600 uppercase">Commission Nette</p>
                    <p
                      className={`text-2xl font-black ${agent.totalAmount < 0 ? 'text-red-500' : 'text-white'
                        }`}
                    >
                      {formatCurrency(agent.totalAmount)}
                    </p>
                  </div>
                  <ChevronRight className="w-6 h-6 text-gray-700" />
                </div>
              </div>
            ))
          ) : (
            <div className="p-16 bg-[#0d0d0d] border border-white/10 rounded-2xl text-center border-dashed">
              <p className="text-gray-500 font-black uppercase text-xs">
                Aucun resultat pour cette recherche.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );

  const renderWorkbench = () => {
    const pendingCount = currentAgentLines.filter((c) => c.status === 'en_attente').length;
    // Total reflects only validated (certifie) lines; retro lines deduct from the total
    const totalReadyAmount = currentAgentLines.reduce((acc, c) => {
      if (c.status === 'retro') return acc - Number(c.retro_amount || 0);
      if (c.status === 'certifie') return acc + Number(c.commission_amount || 0);
      return acc;
    }, 0);

    return (
      <div className="space-y-8 animate-in slide-in-from-right duration-500">
        <header className="flex justify-between items-center">
          <button
            onClick={() => setSelectedAgentId(null)}
            className="flex items-center gap-2 text-[10px] font-black uppercase text-gray-500 hover:text-white transition-all"
          >
            <ArrowLeft className="w-4 h-4" /> Retour Supervision
          </button>
          <div className="bg-[#0d0d0d] border border-white/10 px-4 py-2 rounded-xl flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-yellow-500 animate-pulse" />
            <span className="text-[10px] font-black uppercase text-white tracking-widest">
              {selectedAgent?.firstName} {selectedAgent?.lastName}
            </span>
          </div>
        </header>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-[#0d0d0d] border border-white/5 rounded-2xl p-4">
            <p className="text-[10px] font-black text-gray-500 uppercase tracking-widest mb-1">Lignes</p>
            <p className="text-2xl font-black text-white">{currentAgentLines.length}</p>
          </div>
          <div className="bg-[#0d0d0d] border border-white/5 rounded-2xl p-4">
            <p className="text-[10px] font-black text-gray-500 uppercase tracking-widest mb-1">Rétrocommissions</p>
            <p className="text-2xl font-black text-red-500">
              {formatCurrency(
                currentAgentLines
                  .filter((c) => c.status === 'retro')
                  .reduce((acc, c) => acc + Number(c.retro_amount || 0), 0)
              )}
            </p>
          </div>
          <div className="bg-[#0d0d0d] border border-[#c9a96e]/10 rounded-2xl p-4">
            <p className="text-[10px] font-black text-[#c9a96e]/70 uppercase tracking-widest mb-1">Net validé</p>
            <p className={`text-2xl font-black ${totalReadyAmount < 0 ? 'text-red-500' : 'text-[#c9a96e]'}`}>
              {formatCurrency(totalReadyAmount)}
            </p>
          </div>
        </div>

        <div className="bg-[#0d0d0d] border border-white/5 rounded-2xl overflow-x-auto">
          <table className="w-full text-left min-w-[980px]">
            <thead className="bg-[#111]">
              <tr>
                <th className="p-4 text-[10px] font-black text-gray-500 uppercase">Contrat / Client</th>
                <th className="p-6 text-[10px] font-black text-gray-600 uppercase italic text-center">
                  Type Commission
                </th>
                <th className="p-6 text-[10px] font-black text-gray-600 uppercase italic text-right">Agent / Retro</th>
                <th className="p-6 text-[10px] font-black text-gray-600 uppercase italic text-center">Validation</th>
                <th className="p-6 text-[10px] font-black text-gray-600 uppercase italic text-right">Statut</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#262626]">
              {currentAgentLines.map((line) => (
                <tr key={line.id} className={`transition-all group hover:bg-white/[0.02] ${line.status === 'retro' ? 'bg-red-500/[0.02]' : ''}`}>
                  <td className="p-4">
                    <p className="text-sm font-black text-white">{line.client_name || 'Client'}</p>
                    <p className="text-[9px] text-gray-500 font-bold mt-1 uppercase">
                      {line.product_name || 'Produit'} • {line.company_name || 'Compagnie'}
                    </p>
                  </td>
                  <td className="p-6 text-center">
                    {line.status === 'en_attente' ? (
                      <button
                        onClick={() => setRetroTarget(line)}
                        className="px-3 py-1.5 rounded-lg text-[9px] font-black uppercase border transition-all bg-[#050505] text-gray-400 border-white/10 hover:border-[#c9a96e]/40"
                      >
                        Standard
                      </button>
                    ) : (
                      <span
                        className={`px-3 py-1.5 rounded-lg text-[9px] font-black uppercase border ${line.status === 'retro'
                          ? 'bg-red-500 text-white border-red-500'
                          : 'bg-[#050505] text-gray-400 border-white/10'
                          }`}
                      >
                        {line.status === 'retro' ? 'Retrocommission' : 'Standard'}
                      </span>
                    )}
                  </td>
                  <td className="p-6 text-right">
                    {line.status === 'retro' ? (
                      <div>
                        <p className="text-lg font-black text-red-500">
                          -{formatCurrency(Number(line.retro_amount || 0))}
                        </p>
                        <p className="text-[8px] text-red-500/50 font-black uppercase tracking-widest">
                          A deduire
                        </p>
                      </div>
                    ) : (
                      <p className="text-lg font-black text-white">
                        {formatCurrency(Number(line.commission_amount || 0))}
                      </p>
                    )}
                  </td>
                  <td className="p-6 text-center">
                    {line.status === 'en_attente' ? (
                      <button
                        onClick={() => void handleCertifyLine(line)}
                        disabled={isCertifyingLineId === line.id}
                        className="px-5 py-2 rounded-xl border transition-all font-black text-[9px] uppercase flex items-center gap-2 mx-auto bg-[#c9a96e]/20 text-[#c9a96e] border-[#c9a96e]/30 disabled:opacity-60"
                      >
                        {isCertifyingLineId === line.id ? (
                          <RefreshCcw className="w-4 h-4 animate-spin" />
                        ) : (
                          <ShieldCheck className="w-4 h-4" />
                        )}
                        Certifier
                      </button>
                    ) : (
                      <button
                        onClick={() => {
                          if (line.status !== 'retro') setAuditLineId(line.id);
                        }}
                        className="px-5 py-2 rounded-xl border transition-all font-black text-[9px] uppercase flex items-center gap-2 mx-auto bg-green-500/10 text-green-400 border-green-500/30"
                      >
                        <CheckCircle className="w-4 h-4" /> Verifie
                      </button>
                    )}
                  </td>
                  <td className="p-6 text-right space-y-2">
                    <div
                      className={`px-4 py-1.5 rounded-full text-[8px] font-black uppercase border w-fit ml-auto ${line.status === 'certifie'
                        ? 'bg-green-500/10 text-green-500 border-green-500/20'
                        : line.status === 'retro'
                          ? 'bg-red-500/10 text-red-500 border-red-500/20'
                          : line.status === 'bloquee'
                            ? 'bg-orange-500/10 text-orange-400 border-orange-500/20'
                            : 'bg-yellow-500/10 text-yellow-400 border-yellow-500/20'
                        }`}
                    >
                      {line.status === 'certifie'
                        ? 'OK'
                        : line.status === 'retro'
                          ? 'RETRO'
                          : line.status === 'bloquee'
                            ? 'BLOQUEE'
                            : 'A VERIFIER'}
                    </div>
                    <div className="flex justify-end gap-2">
                      {line.status === 'en_attente' && (
                        <button
                          onClick={() => setBlockTarget(line)}
                          className="text-[9px] px-3 py-1 rounded-lg border border-orange-500/30 text-orange-400 hover:bg-orange-500/10"
                        >
                          Bloquer
                        </button>
                      )}
                      <button
                        onClick={() => setAuditLineId(line.id)}
                        className="text-[9px] px-3 py-1 rounded-lg border border-white/10 text-gray-400 hover:text-white"
                      >
                        Historique
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div
            className={`bg-[#0d0d0d] border p-6 rounded-2xl transition-all ${pendingCount === 0 ? 'border-[#c9a96e]/20' : 'border-white/5'
              }`}
          >
            <div className="flex items-center gap-4 mb-4">
              <div
                className={`w-12 h-12 rounded-xl flex items-center justify-center transition-all ${pendingCount === 0
                  ? 'bg-[#c9a96e]/20 text-[#c9a96e]'
                  : 'bg-gray-800 text-gray-500'
                  }`}
              >
                <Fingerprint className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-lg font-black text-white uppercase tracking-widest">
                  Bordereau Certifie
                </h3>
                <p className="text-[10px] text-gray-500 font-bold uppercase mt-1 tracking-widest">
                  Workflow complet signature et transmission
                </p>
              </div>
            </div>
            <p className="text-xs text-gray-400 mb-4">
              Le bouton de signature se debloque uniquement quand toutes les lignes sont traitees.
            </p>
            <button className="w-full py-3 rounded-xl font-black text-[11px] uppercase tracking-widest transition-all flex items-center justify-center gap-3 bg-white text-black hover:bg-[#c9a96e]">
              <Fingerprint className="w-6 h-6" /> Signer le Bordereau
            </button>
          </div>

          <div
            className={`bg-[#0d0d0d] border p-6 rounded-2xl transition-all ${pendingCount === 0 ? 'border-blue-500/20' : 'border-white/5'
              }`}
          >
            <div className="flex items-center gap-4 mb-4">
              <div
                className={`w-12 h-12 rounded-xl flex items-center justify-center transition-all ${pendingCount === 0
                  ? 'bg-blue-500/20 text-blue-400'
                  : 'bg-gray-800 text-gray-500'
                  }`}
              >
                <SendToBack className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-lg font-black text-white uppercase tracking-widest">Flux Tresorerie</h3>
                <p className="text-[10px] text-gray-500 font-bold uppercase mt-1 tracking-widest">
                  Transmission comptabilite apres signatures
                </p>
              </div>
            </div>
            <p className="text-xs text-gray-400 mb-4">Utilise les actions backend ci-dessous pour certifier, signer et transmettre.</p>
            <button className="w-full py-3 rounded-xl font-black text-[11px] uppercase tracking-widest transition-all flex items-center justify-center gap-3 bg-blue-500/10 border border-blue-500/30 text-blue-400">
              <SendToBack className="w-6 h-6" /> Transmettre a la Compta
            </button>
          </div>
        </div>

        <BordereauCertificationWorkflow
          lines={currentAgentLines}
          agentId={selectedAgentId || ''}
          bordereauId={selectedBordereauId}
          onRefresh={handleRefresh}
        />
      </div>
    );
  };

  const renderFinancialFlux = () => (
    <div className="space-y-8 animate-in fade-in duration-500 pb-20">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-[#0d0d0d] border border-white/5 p-6 rounded-2xl relative overflow-hidden group">
          <div className="absolute top-0 right-0 p-6 opacity-5 group-hover:scale-110 transition-transform">
            <TrendingUpIcon className="w-20 h-20 text-yellow-500" />
          </div>
          <p className="text-[10px] font-black text-gray-500 uppercase tracking-widest mb-1">CA Brut (HT)</p>
          <p className="text-3xl font-black text-white leading-none">
            {formatCurrency(fluxStats.totalExpected)}
          </p>
        </div>

        <div className="bg-[#0d0d0d] border border-red-500/20 p-6 rounded-2xl relative overflow-hidden">
          <div className="absolute top-0 right-0 p-6 opacity-5">
            <RotateCcw className="w-20 h-20 text-red-500" />
          </div>
          <p className="text-[10px] font-black text-red-500 uppercase tracking-widest mb-1">
            Total de retrocommission
          </p>
          <p className="text-3xl font-black text-red-500 leading-none">
            {formatCurrency(fluxStats.totalRetro)}
          </p>
        </div>

        <div className="bg-[#0d0d0d] border border-white/5 p-6 rounded-2xl">
          <p className="text-[10px] font-black text-gray-500 uppercase tracking-widest mb-1">
            Nombre de commission a verifier
          </p>
          <p className="text-3xl font-black text-blue-400 leading-none">{fluxStats.count}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-10">
        <div className="lg:col-span-2 bg-[#0d0d0d] border border-white/5 p-6 rounded-2xl">
          <div className="flex justify-between items-center mb-10 border-b border-[#262626] pb-6">
            <h3 className="text-sm font-black uppercase text-gray-500 tracking-widest flex items-center gap-3">
              <Activity className="w-5 h-5 text-yellow-500" /> Repartition des Encaissements
            </h3>
          </div>

          <div className="h-[350px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={insurerReliabilityData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#262626" />
                <XAxis
                  dataKey="company"
                  stroke="#404040"
                  fontSize={10}
                  fontWeight="bold"
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis stroke="#404040" fontSize={10} tickLine={false} axisLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#141414',
                    border: '1px solid #262626',
                    borderRadius: '12px',
                    color: '#fff',
                  }}
                />
                <Bar dataKey="reliability" radius={[8, 8, 0, 0]} barSize={50}>
                  {insurerReliabilityData.map((entry, index) => (
                    <Cell key={`${entry.company}-${index}`} fill={entry.reliability > 1000 ? '#eab308' : '#ef4444'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-[#0d0d0d] border border-white/5 p-6 rounded-2xl flex flex-col">
          <h3 className="text-sm font-black uppercase text-gray-500 tracking-widest mb-6 border-b border-white/5 pb-4">
            Origine des Retrocommissions
          </h3>
          <div className="h-[250px] mb-8">
            <ResponsiveContainer width="100%" height="100%">
              <RePieChart>
                <Pie
                  data={retroReasonData.length > 0 ? retroReasonData : [{ name: 'Aucune', value: 1, fill: '#374151' }]}
                  innerRadius={60}
                  outerRadius={80}
                  paddingAngle={5}
                  dataKey="value"
                />
                <Tooltip />
              </RePieChart>
            </ResponsiveContainer>
          </div>

          <div className="space-y-4 flex-1 overflow-auto">
            {retroReasonData.length === 0 ? (
              <div className="text-[11px] text-gray-500">Aucune retrocommission sur cette periode.</div>
            ) : (
              retroReasonData.map((item) => (
                <div
                  key={item.name}
                  className="flex justify-between items-center p-3 bg-[#050505] rounded-xl border border-white/10"
                >
                  <span className="text-[10px] font-black text-white uppercase">{item.name}</span>
                  <span className="text-xs font-black tracking-tighter" style={{ color: item.fill }}>
                    {formatCurrency(item.value)}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );

  const renderRetroList = () => (
    <div className="space-y-6 animate-in fade-in duration-500 pb-20">
      <div className="bg-red-500/5 border border-red-500/20 p-6 rounded-2xl flex justify-between items-center mb-6 relative overflow-hidden">
        <div className="absolute top-0 right-0 p-10 opacity-5 -rotate-12">
          <ShieldX className="w-48 h-48 text-red-500" />
        </div>
        <div className="flex items-center gap-8 z-10">
          <div className="w-12 h-12 bg-red-500/10 rounded-xl flex items-center justify-center text-red-500 border border-red-500/20">
            <RotateCcw className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-2xl font-black text-white uppercase tracking-tight leading-none">
              Radar Retro-Commissions
            </h3>
            <p className="text-[10px] text-red-500 font-black uppercase tracking-widest mt-2 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 animate-pulse" /> Surveillance des reprises de commissions
            </p>
          </div>
        </div>
        <div className="text-right z-10">
          <p className="text-[10px] font-black text-gray-600 uppercase">Solde de perte cumule</p>
          <p className="text-4xl font-black text-red-500 tracking-tight leading-none">
            {formatCurrency(retroLines.reduce((sum, line) => sum + Number(line.retro_amount || 0), 0))}
          </p>
        </div>
      </div>

      {retroLines.length === 0 ? (
        <div className="p-16 bg-[#0d0d0d] border border-dashed border-white/10 rounded-2xl text-center">
          <ShieldCheck className="w-16 h-16 text-green-500 mx-auto opacity-30 mb-4" />
          <p className="text-[11px] font-black text-gray-500 uppercase">
            Aucune reprise de commission sur cette periode.
          </p>
        </div>
      ) : (
        retroLines.map((line) => (
          <div
            key={line.id}
            className="bg-[#0d0d0d] border border-red-500/20 p-5 rounded-2xl hover:border-red-500/30 transition-all group flex items-center justify-between gap-8"
          >
            <div className="flex items-center gap-6 min-w-[280px]">
              <div className="w-12 h-12 bg-red-500/10 rounded-xl flex items-center justify-center text-red-500 border border-red-500/20">
                <MinusCircle className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-lg font-black uppercase tracking-tight text-white">
                  {line.client_name || 'Client'}
                </h3>
                <p className="text-[9px] text-gray-600 font-bold uppercase tracking-widest mt-1">
                  {line.id} • {line.company_name || 'Compagnie'}
                </p>
              </div>
            </div>

            <div className="flex-1 flex items-center justify-between gap-12 border-x border-[#262626] px-10 text-center">
              <div>
                <p className="text-[8px] font-black text-gray-600 uppercase mb-1 tracking-widest">Cause</p>
                <p className="text-xs font-black text-red-400 uppercase tracking-tight">
                  {line.retro_reason || 'Non precisee'}
                </p>
              </div>
              <div>
                <p className="text-[8px] font-black text-gray-600 uppercase mb-1 tracking-widest">
                  Contrat Source
                </p>
                <p className="text-xs font-black text-white uppercase">{line.product_name || 'Produit'}</p>
              </div>
            </div>

            <div className="flex items-center gap-10">
              <div className="text-right min-w-[120px]">
                <p className="text-[9px] font-black text-red-500 uppercase tracking-widest">Debit Agent</p>
                <p className="text-2xl font-black text-white tracking-tight">
                  - {formatCurrency(Number(line.retro_amount || 0))}
                </p>
              </div>
              <button
                onClick={() => setAuditLineId(line.id)}
                className="p-4 bg-[#0a0a0a] border border-[#262626] rounded-2xl text-gray-500 hover:text-white transition-all group-hover:border-red-500/40"
              >
                <History className="w-5 h-5" />
              </button>
            </div>
          </div>
        ))
      )}
    </div>
  );

  return (
    <div className="min-h-screen bg-[#050505] p-6 md:p-8 space-y-6 animate-fade-in">
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <PageHeader title="Gestion des commissions" subtitle="Validation • Rétrocommissions • Bordereaux certifiés" />

          <DateRangePicker
            dateRange={dateRange}
            onDateRangeChange={(nextRange) => {
              setDateRange(nextRange);
              setSelectedAgentId(null);
            }}
          />
        </div>

        <nav className="flex gap-2 border-b border-white/5 overflow-x-auto no-scrollbar pb-2">
          {[
            { id: 'validation', label: 'Liste des flux', icon: Target },
            { id: '360_flux', label: 'Rapport Analyse Commissions', icon: TrendingUp },
            { id: 'retro', label: 'Radar Retro-Commissions', icon: ArrowDownLeft },
            { id: 'import', label: 'Import Bordereau', icon: Upload },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => {
                setActiveTab(tab.id as ActiveTab);
                setSelectedAgentId(null);
              }}
              className={`h-9 px-4 rounded-lg flex items-center gap-2 text-[10px] font-black uppercase tracking-widest transition-all whitespace-nowrap border ${activeTab === tab.id
                ? 'bg-[#c9a96e]/20 text-[#c9a96e] border-[#c9a96e]/30'
                : 'border-white/10 text-gray-500 hover:text-white'
                }`}
            >
              <tab.icon className="w-4 h-4" />
              {tab.label}
            </button>
          ))}
        </nav>

        <div className="space-y-8">
          {activeTab === 'validation' && (selectedAgentId ? renderWorkbench() : renderAgentList())}
          {activeTab === '360_flux' && renderFinancialFlux()}
          {activeTab === 'retro' && renderRetroList()}
          {activeTab === 'import' && cabinetId && (
            <BordereauImportTab cabinetId={cabinetId} />
          )}
          {activeTab === 'import' && !cabinetId && (
            <div className="py-16 text-center text-gray-500 text-xs font-black uppercase tracking-widest">
              Chargement du cabinet...
            </div>
          )}
        </div>

        <RetroCommissionDialog
          line={retroTarget}
          onClose={() => setRetroTarget(null)}
          onSuccess={() => {
            setRetroTarget(null);
            handleRefresh();
          }}
        />
        <BlockLineDialog
          line={blockTarget}
          onClose={() => setBlockTarget(null)}
          onSuccess={() => {
            setBlockTarget(null);
            handleRefresh();
          }}
        />
        <CommissionAuditTrail lineId={auditLineId} onClose={() => setAuditLineId(null)} />
      </div>
    </div>
  );
}
