import { useState } from "react";
import { DollarSign, Wallet, Banknote, AlertOctagon, TrendingUp, Users } from "lucide-react";
import { startOfMonth, endOfMonth } from "date-fns";
import { useProfileCompletion } from "@/hooks/useProfileCompletion";
import { useCabinetStats } from "@/hooks/useCabinetStats";
import type { DateRange } from "@/hooks/useCabinetStats";
import GamifiedStatCard, { KPI } from "@/components/dashboard/GamifiedStatCard";
import GrowthChart from "@/components/dashboard/GrowthChart";
import CriticalAlertsPanel from "@/components/dashboard/CriticalAlertsPanel";
import TopPerformersWidget from "@/components/dashboard/TopPerformersWidget";
import MiniCalendar from "@/components/dashboard/MiniCalendar";
import DateRangePicker from "@/components/dashboard/DateRangePicker";
import { PageHeader } from "@/components/PageHeader";

const formatCurrency = (value: number) =>
  new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(value);

const CabinetDashboard = () => {
  const [dateRange, setDateRange] = useState<DateRange>({
    start: startOfMonth(new Date()),
    end: endOfMonth(new Date()),
  });

  const { isComplete, isLoading: profileLoading } = useProfileCompletion(true);

  const {
    kpis,
    monthlyGrowth,
    topPerformers,
    underPerformers,
    criticalAlerts,
    weekAppointments,
    loading,
  } = useCabinetStats(dateRange);

  const primaryKpis: KPI[] = [
    {
      label: "Volume CA Annualisé",
      value: formatCurrency(kpis.totalVolume),
      subtext: `${kpis.signedContracts} contrats signés`,
      trend: null,
      trendType: 'positive',
      isPrimary: true,
      icon: DollarSign,
    },
    {
      label: "Commissions Dues",
      value: formatCurrency(kpis.totalCommissions),
      subtext: "Commissions sur contrats actifs",
      trend: null,
      trendType: 'positive',
      isPrimary: true,
      icon: Wallet,
    },
  ];

  const secondaryKpis: KPI[] = [
    {
      label: "Cash Encaissé",
      value: formatCurrency(kpis.cashEncaisse),
      subtext: "Bordereaux payés",
      trend: null,
      trendType: 'positive',
      icon: Banknote,
    },
    {
      label: "Risque Trésorerie",
      value: formatCurrency(Math.max(0, kpis.risqueTresorerie)),
      subtext: `dont ${formatCurrency(kpis.totalRetros)} rétrocommissions`,
      trend: null,
      trendType: kpis.risqueTresorerie > 0 ? 'negative' : 'neutral',
      icon: AlertOctagon,
    },
    {
      label: "Taux de Conversion",
      value: `${kpis.conversionRate}%`,
      subtext: `${kpis.totalLeads} leads • ${kpis.signedContracts} signés`,
      trend: null,
      trendType: 'positive',
      icon: TrendingUp,
    },
    {
      label: "Équipes & Membres",
      value: kpis.totalTeams,
      subtext: `${kpis.totalManagers} managers • ${kpis.totalMandataires} mandataires`,
      trend: null,
      trendType: 'positive',
      icon: Users,
    },
  ];

  if (loading || profileLoading) {
    return (
      <div className="min-h-screen bg-[#050505] p-6 md:p-8">
        <div className="max-w-7xl mx-auto space-y-6">
          <div className="h-16 bg-muted/10 rounded-2xl animate-pulse" />
          <div className="grid gap-4 md:grid-cols-2">
            {[1, 2].map(i => <div key={i} className="h-28 bg-muted/10 rounded-2xl animate-pulse" />)}
          </div>
          <div className="grid gap-4 md:grid-cols-4">
            {[1, 2, 3, 4].map(i => <div key={i} className="h-20 bg-muted/10 rounded-2xl animate-pulse" />)}
          </div>
        </div>
      </div>
    );
  }

  if (!isComplete) return null;

  return (
    <div className="min-h-screen bg-[#050505] flex">
      <main className="flex-1 p-8 overflow-y-auto relative">
        <div
          className="absolute inset-0 pointer-events-none opacity-[0.02]"
          style={{
            backgroundImage: 'linear-gradient(#c9a96e 0.5px, transparent 0.5px), linear-gradient(90deg, #c9a96e 0.5px, transparent 0.5px)',
            backgroundSize: '60px 60px',
          }}
        />

        <div className="relative z-10 max-w-7xl mx-auto space-y-8">
          {/* Header */}
          <PageHeader
            title={`${kpis.cabinetName || 'Cabinet'} HQ`}
            subtitle="Performance & pilotage"
          />

          <div className="flex justify-end">
            <DateRangePicker
              dateRange={dateRange}
              onDateRangeChange={setDateRange}
            />
          </div>

          {/* Primary KPIs */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {primaryKpis.map((kpi, i) => (
              <GamifiedStatCard key={i} kpi={kpi} />
            ))}
          </div>

          {/* Secondary KPIs */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {secondaryKpis.map((kpi, i) => (
              <GamifiedStatCard key={i} kpi={kpi} />
            ))}
          </div>

          {/* Growth chart + Alerts */}
          <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
            <div className="lg:col-span-3">
              <GrowthChart data={monthlyGrowth} />
            </div>
            <div className="lg:col-span-2">
              <CriticalAlertsPanel alerts={criticalAlerts} />
            </div>
          </div>

          {/* Top performers + Calendar */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <TopPerformersWidget
              topPerformers={topPerformers}
              underPerformers={underPerformers}
            />
            <MiniCalendar appointments={weekAppointments} />
          </div>
        </div>
      </main>
    </div>
  );
};

export default CabinetDashboard;
