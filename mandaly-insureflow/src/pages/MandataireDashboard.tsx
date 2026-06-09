import { useEffect, useState } from "react";
import { getUser } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { DollarSign, Wallet, TrendingUp, Users, FileCheck, CircleDollarSign } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { useProfileCompletion } from "@/hooks/useProfileCompletion";
import GamifiedStatCard, { KPI } from "@/components/dashboard/GamifiedStatCard";
import ChartsSection from "@/components/dashboard/ChartsSection";
import { DateRangeFilter } from "@/components/dashboard/DateRangeFilter";
import { useMandataireStats, TimelineView, getDateRangeForView, DateRange } from "@/hooks/useMandataireStats";
import { PageHeader } from "@/components/PageHeader";

export default function MandataireDashboard() {
  const [userId, setUserId] = useState<string | null>(null);
  const [timelineView, setTimelineView] = useState<TimelineView>('year');
  const [dateRange, setDateRange] = useState<DateRange>(getDateRangeForView('year'));
  const [appliedDisplay, setAppliedDisplay] = useState<string>("Année");
  const navigate = useNavigate();

  const { isComplete, isLoading: profileLoading } = useProfileCompletion(true);

  // Fetch user ID
  useEffect(() => {
    const fetchUser = async () => {
      const user = await getUser();
      if (!user) {
        navigate("/auth");
        return;
      }
      setUserId(user.id);
    };
    fetchUser();
  }, [navigate]);

  // Update date range when timeline view changes
  useEffect(() => {
    setDateRange(getDateRangeForView(timelineView));
  }, [timelineView]);

  // Use the new hook for stats
  const {
    stats,
    revenueData,
    contractStatusData,
    leadsOverTime,
    commissionsOverTime,
    loading,
    error
  } = useMandataireStats(userId, dateRange);

  // Handle errors
  useEffect(() => {
    if (error) {
      toast.error(error);
    }
  }, [error]);

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('fr-FR', {
      style: 'currency',
      currency: 'EUR',
      maximumFractionDigits: 0
    }).format(value);
  };

  const annualGoal = 500000; // TODO: Fetch from user settings

  const getTrendDisplay = (trend: number | undefined) => {
    if (trend === undefined || trend === 0) return null;
    const sign = trend > 0 ? '+' : '';
    return `${sign}${trend.toFixed(1)}%`;
  };

  const getTrendType = (trend: number | undefined): 'positive' | 'negative' | 'neutral' => {
    if (trend === undefined || Math.abs(trend) < 0.5) return 'neutral';
    return trend > 0 ? 'positive' : 'negative';
  };

  const primaryKpis: KPI[] = [
    {
      label: "Volume (CA)",
      value: formatCurrency(stats?.totalVolume || 0),
      subtext: `Objectif: ${formatCurrency(annualGoal)} • ${((stats?.totalVolume || 0) / annualGoal * 100).toFixed(1)}% atteint`,
      trend: getTrendDisplay(stats?.volumeTrend),
      trendType: getTrendType(stats?.volumeTrend),
      isPrimary: true,
      icon: DollarSign
    },
    {
      label: "Commissions Totales",
      value: formatCurrency(stats?.totalCommissions || 0),
      subtext: `Reçues: ${formatCurrency(stats?.commissionsReceived || 0)} • En attente: ${formatCurrency(stats?.commissionsPending || 0)}`,
      trend: getTrendDisplay(stats?.commissionsTrend),
      trendType: getTrendType(stats?.commissionsTrend),
      isPrimary: true,
      icon: Wallet
    }
  ];

  const secondaryKpis: KPI[] = [
    {
      label: "Taux de Conversion",
      value: `${stats?.conversionRate.toFixed(1) || 0}%`,
      subtext: `${stats?.convertedLeads || 0} leads convertis`,
      trend: getTrendDisplay(stats?.conversionTrend),
      trendType: getTrendType(stats?.conversionTrend),
      icon: TrendingUp
    },
    {
      label: "Leads Actifs",
      value: stats?.totalLeads || 0,
      subtext: `${stats?.newLeads || 0} nouveaux cette période`,
      trend: getTrendDisplay(stats?.leadsTrend),
      trendType: getTrendType(stats?.leadsTrend),
      icon: Users
    },
    {
      label: "Contrats Signés",
      value: stats?.signedContracts || 0,
      subtext: `${stats?.activeContracts || 0} contrats actifs`,
      trend: getTrendDisplay(stats?.contractsTrend),
      trendType: getTrendType(stats?.contractsTrend),
      icon: FileCheck
    },
    {
      label: "Valeur Moy. Contrat",
      value: formatCurrency(stats?.averageContractValue || 0),
      subtext: `Commission moy: ${formatCurrency(stats?.averageCommission || 0)}`,
      trend: null,
      trendType: 'neutral',
      icon: CircleDollarSign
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

  const timelineOptions = [
    { value: 'day' as TimelineView, label: 'Aujourd\'hui' },
    { value: 'week' as TimelineView, label: '7 derniers jours' },
    { value: 'month' as TimelineView, label: 'Mois en cours' },
    { value: 'quarter' as TimelineView, label: 'Trimestre' },
    { value: 'year' as TimelineView, label: 'Année' },
  ];

  return (
    <div className="min-h-screen bg-[#050505] flex">
      <main className="flex-1 p-6 lg:p-8 overflow-y-auto relative mt-16 md:mt-0">
        {/* Grille néon en background */}
        <div className="absolute inset-0 pointer-events-none opacity-[0.02]" style={{ backgroundImage: 'linear-gradient(hsl(var(--primary)) 0.5px, transparent 0.5px), linear-gradient(90deg, hsl(var(--primary)) 0.5px, transparent 0.5px)', backgroundSize: '40px 40px' }}></div>

        <div className="relative z-10 max-w-7xl mx-auto space-y-6">
          <div className="space-y-4">
            <PageHeader title="Mon Dashboard" subtitle="Suivez vos performances et objectifs" />

            <div className="flex justify-end">
              <DateRangeFilter
                timelineView={timelineView}
                onTimelineChange={(value) => setTimelineView(value)}
                timelineOptions={timelineOptions}
                appliedDisplay={appliedDisplay}
                onAppliedDisplayChange={setAppliedDisplay}
              />
            </div>
          </div>

          {/* Financial Hero Stats */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 lg:gap-6">
            {primaryKpis.map((kpi, idx) => (
              <GamifiedStatCard key={`primary-${idx}`} kpi={kpi} />
            ))}
          </div>

          <div className="space-y-6">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {secondaryKpis.map((kpi, idx) => (
                <GamifiedStatCard key={`secondary-${idx}`} kpi={kpi} />
              ))}
            </div>

            <ChartsSection
              revenueData={revenueData.map(d => ({ month: d.label, revenue: d.value }))}
              contractStatusData={contractStatusData}
            />
          </div>
        </div>
      </main>
    </div>
  );
}
