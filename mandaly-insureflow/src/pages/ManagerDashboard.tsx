import { useEffect, useState } from "react";
import { bff } from "@/lib/bff/client";
import { getUser } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { Target, TrendingUp, Zap, Sparkles, ArrowUpRight, DollarSign, Wallet, Users } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { useProfileCompletion } from "@/hooks/useProfileCompletion";
import { startOfMonth, endOfMonth, startOfYear, endOfYear } from "date-fns";
import GamifiedStatCard, { KPI } from "@/components/dashboard/GamifiedStatCard";
import ChartsSection from "@/components/dashboard/ChartsSection";
import { PageHeader } from "@/components/PageHeader";

type TimelineView = 'month' | 'year';

interface ManagerStats {
  totalTeamMembers: number;
  activeMembers: number;
  totalTeamLeads: number;
  totalTeamContracts: number;
  signedContracts: number;
  teamConversionRate: number;
  totalVolume: number;
  totalCommissions: number;
}

export default function ManagerDashboard() {
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<ManagerStats | null>(null);
  const [timelineView, setTimelineView] = useState<TimelineView>('month');
  const [startDate, setStartDate] = useState<Date>(startOfMonth(new Date()));
  const [endDate, setEndDate] = useState<Date>(endOfMonth(new Date()));
  const [revenueData, setRevenueData] = useState<Array<{ month: string; revenue: number }>>([]);
  const [contractStatusData, setContractStatusData] = useState<Array<{ name: string; value: number }>>([]);
  const navigate = useNavigate();

  const { isComplete, isLoading: profileLoading } = useProfileCompletion(true);

  // Mettre à jour les dates selon la vue sélectionnée
  useEffect(() => {
    const now = new Date();
    if (timelineView === 'month') {
      setStartDate(startOfMonth(now));
      setEndDate(endOfMonth(now));
    } else {
      setStartDate(startOfYear(now));
      setEndDate(endOfYear(now));
    }
  }, [timelineView]);

  useEffect(() => {
    fetchStats();
  }, [startDate, endDate]);

  const fetchStats = async () => {
    try {
      const user = await getUser();
      if (!user) {
        navigate("/auth");
        return;
      }

      // Récupérer le profil du manager
      const { data: profile } = await bff
        .from("profiles")
        .select("id")
        .eq("user_id", user.id)
        .single();

      if (!profile) {
        toast.error("Profil non trouvé");
        return;
      }

      // Récupérer l'équipe du manager
      const { data: teams } = await bff
        .from("teams")
        .select("id")
        .eq("manager_id", profile.id);

      if (!teams || teams.length === 0) {
        setStats({
          totalTeamMembers: 0,
          activeMembers: 0,
          totalTeamLeads: 0,
          totalTeamContracts: 0,
          signedContracts: 0,
          teamConversionRate: 0,
          totalVolume: 0,
          totalCommissions: 0,
        });
        setLoading(false);
        return;
      }

      const teamId = teams[0].id;

      // Récupérer les membres de l'équipe
      const { data: teamMembers } = await bff
        .from("profile_memberships")
        .select(`
          profile_id,
          profiles!inner(status, user_id)
        `)
        .eq("team_id", teamId);

      const totalTeamMembers = teamMembers?.length || 0;
      const activeMembers = teamMembers?.filter((m: any) => m.profiles.status === "active").length || 0;

      // Récupérer les IDs des membres (user_ids)
      const memberUserIds = teamMembers?.map((m: any) => m.profiles.user_id) || [];

      // Récupérer les leads de l'équipe
      const { data: teamLeads } = await bff
        .from("leads")
        .select("id, created_at")
        .in("owner_id", memberUserIds);

      // Récupérer les contrats de l'équipe
      const { data: teamContracts } = await bff
        .from("contracts")
        .select("id, status, premium_amount, commission_amount, created_at")
        .in("owner_id", memberUserIds)
        .gte("created_at", startDate.toISOString())
        .lte("created_at", endDate.toISOString());

      const totalTeamLeads = teamLeads?.length || 0;
      const totalTeamContracts = teamContracts?.length || 0;
      const signedContracts = teamContracts?.filter(c => c.status === "bulletin_signe" || c.status === "actif").length || 0;
      const teamConversionRate = totalTeamLeads > 0
        ? Math.round((signedContracts / totalTeamLeads) * 100)
        : 0;

      const totalVolume = teamContracts?.reduce((sum, c) => sum + (Number(c.premium_amount) || 0), 0) || 0;
      const totalCommissions = teamContracts?.filter(c => c.status === "bulletin_signe" || c.status === "actif").reduce((sum, c) => sum + (Number(c.commission_amount) || 0), 0) || 0;

      setStats({
        totalTeamMembers,
        activeMembers,
        totalTeamLeads,
        totalTeamContracts,
        signedContracts,
        teamConversionRate,
        totalVolume,
        totalCommissions,
      });

      // Revenue data
      const monthlyRevenue = teamContracts?.reduce((acc: any[], contract) => {
        const month = new Date(contract.created_at).toLocaleDateString('fr-FR', { month: 'short', year: 'numeric' });
        const existing = acc.find(item => item.month === month);
        const revenue = Number(contract.premium_amount) || 0;

        if (existing) {
          existing.revenue += revenue;
        } else {
          acc.push({ month, revenue });
        }
        return acc;
      }, []) || [];

      setRevenueData(monthlyRevenue);

      // Contract status data
      const statusCounts = teamContracts?.reduce((acc: any, contract) => {
        const status = contract.status || "devis";
        acc[status] = (acc[status] || 0) + 1;
        return acc;
      }, {}) || {};

      const statusData = Object.keys(statusCounts).map(status => ({
        name: status.charAt(0).toUpperCase() + status.slice(1),
        value: statusCounts[status],
      }));

      setContractStatusData(statusData);
    } catch (error) {
      console.error("Error:", error);
      toast.error("Erreur lors du chargement des données");
    } finally {
      setLoading(false);
    }
  };

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(value);
  };

  const primaryKpis: KPI[] = [
    {
      label: "Volume Équipe (CA)",
      value: formatCurrency(stats?.totalVolume || 0),
      subtext: `Objectif: 1M€ • ${((stats?.totalVolume || 0) / 1000000 * 100).toFixed(1)}% atteint`,
      trend: "+12%",
      trendType: 'positive',
      isPrimary: true,
      icon: DollarSign
    },
    {
      label: "Commissions Équipe",
      value: formatCurrency(stats?.totalCommissions || 0),
      subtext: "Revenus générés par l'équipe",
      trend: "+10.5%",
      trendType: 'positive',
      isPrimary: true,
      icon: Wallet
    }
  ];

  const secondaryKpis: KPI[] = [
    {
      label: "Taux de Conversion",
      value: `${stats?.teamConversionRate || 0}%`,
      subtext: "Performance équipe",
      trend: "+3%",
      trendType: 'positive',
      icon: TrendingUp
    },
    {
      label: "Membres Actifs",
      value: `${stats?.activeMembers || 0}/${stats?.totalTeamMembers || 0}`,
      subtext: "Taux d'activité équipe",
      trend: "Stable",
      trendType: 'neutral',
      icon: Users
    }
  ];

  if (loading || profileLoading) {
    return (
      <div className="min-h-screen bg-[#050505] p-6 md:p-8">
        <div className="max-w-7xl mx-auto space-y-6">
          <div className="h-24 bg-muted/10 rounded-2xl animate-pulse" />
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-28 bg-muted/10 rounded-2xl animate-pulse" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (!isComplete) {
    return null;
  }

  return (
    <div className="min-h-screen bg-[#050505] flex">
      <main className="flex-1 p-8 overflow-y-auto relative">
        <div className="absolute inset-0 pointer-events-none opacity-[0.02]" style={{ backgroundImage: 'linear-gradient(#c9a96e 0.5px, transparent 0.5px), linear-gradient(90deg, #c9a96e 0.5px, transparent 0.5px)', backgroundSize: '60px 60px' }}></div>

        <div className="relative z-10 max-w-7xl mx-auto">
          <div className="mb-12 space-y-4">
            <PageHeader title="Manager Cockpit" subtitle="Suivez vos performances et objectifs" />

            <div className="flex justify-end">
              <div className="flex bg-zinc-900 border border-white/5 p-1.5 rounded-2xl shadow-2xl">
                <button
                  onClick={() => setTimelineView('month')}
                  className={`px-6 py-2 text-[10px] font-black uppercase tracking-widest transition-colors rounded-xl ${
                    timelineView === 'month'
                      ? 'text-white bg-white/5 shadow-lg'
                      : 'text-gray-500 hover:text-white'
                  }`}
                >
                  Mois en cours
                </button>
                <button
                  onClick={() => setTimelineView('year')}
                  className={`px-6 py-2 text-[10px] font-black uppercase tracking-widest transition-colors rounded-xl ${
                    timelineView === 'year'
                      ? 'text-white bg-white/5 shadow-lg'
                      : 'text-gray-500 hover:text-white'
                  }`}
                >
                  Année
                </button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-12">
            {primaryKpis.map((kpi, idx) => (
              <GamifiedStatCard key={`primary-${idx}`} kpi={kpi} />
            ))}
          </div>

          <div className="space-y-8">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {secondaryKpis.map((kpi, idx) => (
                <GamifiedStatCard key={`secondary-${idx}`} kpi={kpi} />
              ))}
            </div>

            <ChartsSection revenueData={revenueData} contractStatusData={contractStatusData} />

            <div className="glass-card rounded-3xl p-8 border-white/5">
              <div className="flex items-center justify-between mb-8">
                <h3 className="text-sm font-black text-white uppercase tracking-widest flex items-center gap-3">
                  <Sparkles className="w-5 h-5 text-[#c9a96e]" /> Activité Équipe
                </h3>
                <button
                  onClick={() => navigate("/equipe")}
                  className="text-[10px] font-black text-gray-600 hover:text-white uppercase tracking-widest transition-colors"
                >
                  Gérer l'équipe
                </button>
              </div>
              <div className="space-y-4">
                {[
                  { icon: <Zap />, title: "Membre Performant", desc: `${stats?.activeMembers || 0} membres actifs ce mois`, time: "Aujourd'hui" },
                  { icon: <TrendingUp />, title: "Record CA", desc: "Nouveau record de CA mensuel", time: "Cette semaine" },
                  { icon: <Target />, title: "Conversion +", desc: `Taux de conversion à ${stats?.teamConversionRate}%`, time: "Ce mois" },
                ].map((item, i) => (
                  <div key={i} className="flex items-center justify-between p-4 bg-white/[0.02] border border-white/5 rounded-2xl hover:bg-white/[0.05] transition-all cursor-pointer group">
                    <div className="flex items-center gap-4">
                      <div className="w-10 h-10 rounded-xl bg-zinc-800 flex items-center justify-center text-[#c9a96e] group-hover:scale-110 transition-transform">
                        {item.icon}
                      </div>
                      <div>
                        <div className="text-xs font-black text-white uppercase tracking-tight">{item.title}</div>
                        <div className="text-[10px] text-gray-500 font-medium">{item.desc}</div>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-[9px] font-mono text-gray-700">{item.time}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
