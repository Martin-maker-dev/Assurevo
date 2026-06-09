import { useState, useEffect, useCallback } from 'react';
import { bff } from "@/lib/bff/client";
import { supabase } from '@/integrations/supabase/client';
import {
  startOfMonth,
  endOfMonth,
  startOfYear,
  endOfYear,
  subMonths,
  subYears,
  format,
  eachMonthOfInterval,
  startOfDay,
  endOfDay
} from 'date-fns';
import { fr } from 'date-fns/locale';

export type TimelineView = 'day' | 'week' | 'month' | 'quarter' | 'year' | 'custom';

export interface DateRange {
  start: Date;
  end: Date;
}

export interface MandataireStats {
  // Leads
  totalLeads: number;
  newLeads: number;
  convertedLeads: number;

  // Contracts
  totalContracts: number;
  signedContracts: number;
  activeContracts: number;

  // Financial
  totalVolume: number;
  totalCommissions: number;
  commissionsReceived: number;
  commissionsPending: number;

  // Performance
  conversionRate: number;
  averageContractValue: number;
  averageCommission: number;

  // Trends (vs previous period)
  volumeTrend: number;
  commissionsTrend: number;
  conversionTrend: number;
  leadsTrend: number;
  contractsTrend: number;

  // Activity
  activityStreak: number;
  totalActivities: number;
}

export interface ChartDataPoint {
  date: string;
  value: number;
  label: string;
}

export interface ContractStatusData {
  name: string;
  value: number;
  color: string;
}

const STATUS_COLORS: Record<string, string> = {
  'devis': '#94a3b8',
  'en_attente': '#c9a96e',
  'bulletin_signe': '#10b981',
  'actif': '#3b82f6',
  'resilie': '#ef4444',
  'refuse': '#64748b'
};

export function useMandataireStats(userId: string | null, dateRange: DateRange) {
  const [stats, setStats] = useState<MandataireStats | null>(null);
  const [revenueData, setRevenueData] = useState<ChartDataPoint[]>([]);
  const [contractStatusData, setContractStatusData] = useState<ContractStatusData[]>([]);
  const [leadsOverTime, setLeadsOverTime] = useState<ChartDataPoint[]>([]);
  const [commissionsOverTime, setCommissionsOverTime] = useState<ChartDataPoint[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const calculatePreviousPeriod = useCallback((start: Date, end: Date): DateRange => {
    const periodLength = end.getTime() - start.getTime();
    return {
      start: new Date(start.getTime() - periodLength),
      end: new Date(start.getTime() - 1)
    };
  }, []);

  const fetchStats = useCallback(async () => {
    if (!userId) {
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError(null);

      const { start, end } = dateRange;
      const previousPeriod = calculatePreviousPeriod(start, end);

      // 1. FETCH LEADS (current period)
      const { data: currentLeads, error: leadsError } = await bff
        .from('leads')
        .select('id, status, created_at')
        .eq('owner_id', userId)
        .gte('created_at', start.toISOString())
        .lte('created_at', end.toISOString());

      if (leadsError) throw leadsError;

      // FETCH LEADS (previous period)
      const { data: previousLeads } = await bff
        .from('leads')
        .select('id, status, created_at')
        .eq('owner_id', userId)
        .gte('created_at', previousPeriod.start.toISOString())
        .lte('created_at', previousPeriod.end.toISOString());

      // 2. FETCH CONTRACTS (current period)
      const { data: currentContracts, error: contractsError } = await bff
        .from('contracts')
        .select(`
          id,
          status,
          premium_amount,
          commission_rate,
          commission_amount,
          commission_paid,
          created_at,
          signature_date,
          start_date
        `)
        .eq('owner_id', userId)
        .gte('created_at', start.toISOString())
        .lte('created_at', end.toISOString());

      if (contractsError) throw contractsError;

      // FETCH CONTRACTS (previous period)
      const { data: previousContracts } = await bff
        .from('contracts')
        .select('id, status, premium_amount, commission_amount, commission_paid, created_at')
        .eq('owner_id', userId)
        .gte('created_at', previousPeriod.start.toISOString())
        .lte('created_at', previousPeriod.end.toISOString());

      // 3. FETCH ALL CONTRACTS (pour calculer les commissions reçues et en attente sur toute la période)
      const { data: allUserContracts } = await bff
        .from('contracts')
        .select('id, status, commission_amount, commission_paid, created_at')
        .eq('owner_id', userId);

      // 3b. FETCH BORDEREAUX (commissions reçues via bordereaux)
      const { data: bordereaux } = await bff
        .from('bordereaux')
        .select('id, total_commission, status, payment_date, period_start, period_end')
        .eq('owner_id', userId);

      // 4. CALCULATE STATS
      const totalLeads = currentLeads?.length || 0;
      const newLeads = totalLeads;

      const totalContracts = currentContracts?.length || 0;
      const signedContracts = currentContracts?.filter(
        c => c.status === 'bulletin_signe' || c.status === 'actif'
      ).length || 0;
      const activeContracts = currentContracts?.filter(c => c.status === 'actif').length || 0;

      // Conversion: leads qui ont donné un contrat signé
      const convertedLeads = signedContracts;
      const conversionRate = totalLeads > 0 ? (convertedLeads / totalLeads) * 100 : 0;

      // Financial
      const totalVolume = currentContracts?.reduce(
        (sum, c) => sum + (Number(c.premium_amount) || 0),
        0
      ) || 0;

      // Total commissions = TOUTES les commissions de l'utilisateur (tous contrats signés/actifs)
      const totalCommissions = allUserContracts
        ?.filter(c => c.status === 'bulletin_signe' || c.status === 'actif')
        .reduce((sum, c) => sum + (Number(c.commission_amount) || 0), 0) || 0;

      // Commissions de la période (pour calculer la tendance)
      const periodCommissions = currentContracts
        ?.filter(c => c.status === 'bulletin_signe' || c.status === 'actif')
        .reduce((sum, c) => sum + (Number(c.commission_amount) || 0), 0) || 0;

      // Commissions reçues = contrats avec commission_paid = true
      const commissionsReceived = allUserContracts
        ?.filter(c => (c.status === 'bulletin_signe' || c.status === 'actif') && c.commission_paid === true)
        .reduce((sum, c) => sum + (Number(c.commission_amount) || 0), 0) || 0;

      // Commissions en attente = contrats signés/actifs mais pas encore payés (false ou null)
      const commissionsPending = allUserContracts
        ?.filter(c => (c.status === 'bulletin_signe' || c.status === 'actif') && (c.commission_paid === false || c.commission_paid === null))
        .reduce((sum, c) => sum + (Number(c.commission_amount) || 0), 0) || 0;

      const averageContractValue = totalContracts > 0 ? totalVolume / totalContracts : 0;
      const averageCommission = totalContracts > 0 ? periodCommissions / totalContracts : 0;

      // 5. CALCULATE TRENDS
      const previousTotalLeads = previousLeads?.length || 0;
      const previousTotalContracts = previousContracts?.length || 0;
      const previousSignedContracts = previousContracts?.filter(
        c => c.status === 'bulletin_signe' || c.status === 'actif'
      ).length || 0;

      const previousVolume = previousContracts?.reduce(
        (sum, c) => sum + (Number(c.premium_amount) || 0),
        0
      ) || 0;

      const previousCommissions = previousContracts
        ?.filter(c => c.status === 'bulletin_signe' || c.status === 'actif')
        .reduce((sum, c) => sum + (Number(c.commission_amount) || 0), 0) || 0;

      const previousConversionRate = previousTotalLeads > 0
        ? (previousSignedContracts / previousTotalLeads) * 100
        : 0;

      const volumeTrend = previousVolume > 0
        ? ((totalVolume - previousVolume) / previousVolume) * 100
        : totalVolume > 0 ? 100 : 0;

      // Tendance des commissions basée sur les commissions de la période
      const commissionsTrend = previousCommissions > 0
        ? ((periodCommissions - previousCommissions) / previousCommissions) * 100
        : periodCommissions > 0 ? 100 : 0;

      const conversionTrend = previousConversionRate > 0
        ? ((conversionRate - previousConversionRate) / previousConversionRate) * 100
        : conversionRate > 0 ? 100 : 0;

      const leadsTrend = previousTotalLeads > 0
        ? ((totalLeads - previousTotalLeads) / previousTotalLeads) * 100
        : totalLeads > 0 ? 100 : 0;

      const contractsTrend = previousTotalContracts > 0
        ? ((totalContracts - previousTotalContracts) / previousTotalContracts) * 100
        : totalContracts > 0 ? 100 : 0;

      // 6. CALCULATE ACTIVITY STREAK
      const { data: allActivities } = await bff
        .from('leads')
        .select('created_at')
        .eq('owner_id', userId)
        .order('created_at', { ascending: false })
        .limit(100);

      const activityStreak = calculateStreak(allActivities?.map(a => new Date(a.created_at)) || []);

      setStats({
        totalLeads,
        newLeads,
        convertedLeads,
        totalContracts,
        signedContracts,
        activeContracts,
        totalVolume,
        totalCommissions,
        commissionsReceived,
        commissionsPending,
        conversionRate,
        averageContractValue,
        averageCommission,
        volumeTrend,
        commissionsTrend,
        conversionTrend,
        leadsTrend,
        contractsTrend,
        activityStreak,
        totalActivities: totalLeads + totalContracts
      });

      // 7. PREPARE CHART DATA - Revenue over time
      const months = eachMonthOfInterval({ start, end });
      const revenueByMonth = months.map(month => {
        const monthStart = startOfMonth(month);
        const monthEnd = endOfMonth(month);

        const monthRevenue = currentContracts
          ?.filter(c => {
            const contractDate = new Date(c.created_at);
            return contractDate >= monthStart && contractDate <= monthEnd;
          })
          .reduce((sum, c) => sum + (Number(c.premium_amount) || 0), 0) || 0;

        return {
          date: format(month, 'yyyy-MM'),
          value: monthRevenue,
          label: format(month, 'MMM yyyy', { locale: fr })
        };
      });

      setRevenueData(revenueByMonth);

      // 8. CONTRACT STATUS DISTRIBUTION
      const statusCounts: Record<string, number> = {};
      currentContracts?.forEach(contract => {
        const status = contract.status || 'devis';
        statusCounts[status] = (statusCounts[status] || 0) + 1;
      });

      const statusData = Object.entries(statusCounts).map(([status, count]) => ({
        name: formatStatusName(status),
        value: count,
        color: STATUS_COLORS[status] || '#64748b'
      }));

      setContractStatusData(statusData);

      // 9. LEADS OVER TIME
      const leadsByMonth = months.map(month => {
        const monthStart = startOfMonth(month);
        const monthEnd = endOfMonth(month);

        const monthLeads = currentLeads
          ?.filter(l => {
            const leadDate = new Date(l.created_at);
            return leadDate >= monthStart && leadDate <= monthEnd;
          }).length || 0;

        return {
          date: format(month, 'yyyy-MM'),
          value: monthLeads,
          label: format(month, 'MMM yyyy', { locale: fr })
        };
      });

      setLeadsOverTime(leadsByMonth);

      // 10. COMMISSIONS OVER TIME
      const commissionsByMonth = months.map(month => {
        const monthStart = startOfMonth(month);
        const monthEnd = endOfMonth(month);

        const monthCommissions = currentContracts
          ?.filter(c => {
            const contractDate = new Date(c.created_at);
            return contractDate >= monthStart && contractDate <= monthEnd;
          })
          .filter(c => c.status === 'bulletin_signe' || c.status === 'actif')
          .reduce((sum, c) => sum + (Number(c.commission_amount) || 0), 0) || 0;

        return {
          date: format(month, 'yyyy-MM'),
          value: monthCommissions,
          label: format(month, 'MMM yyyy', { locale: fr })
        };
      });

      setCommissionsOverTime(commissionsByMonth);

    } catch (err) {
      console.error('Error fetching stats:', err);
      setError(err instanceof Error ? err.message : 'Erreur lors du chargement des statistiques');
    } finally {
      setLoading(false);
    }
  }, [userId, dateRange, calculatePreviousPeriod]);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  return {
    stats,
    revenueData,
    contractStatusData,
    leadsOverTime,
    commissionsOverTime,
    loading,
    error,
    refetch: fetchStats
  };
}

// Helper: Calculate activity streak
function calculateStreak(dates: Date[]): number {
  if (dates.length === 0) return 0;

  let streak = 0;
  const today = startOfDay(new Date());

  for (let i = 0; i < 365; i++) {
    const checkDate = new Date(today);
    checkDate.setDate(checkDate.getDate() - i);
    const checkDateStart = startOfDay(checkDate);

    const hasActivity = dates.some(date => {
      const activityDate = startOfDay(date);
      return activityDate.getTime() === checkDateStart.getTime();
    });

    if (hasActivity) {
      streak++;
    } else if (i > 0) {
      break;
    }
  }

  return streak;
}

// Helper: Format status names for display
function formatStatusName(status: string): string {
  const statusNames: Record<string, string> = {
    'devis': 'Devis',
    'en_attente': 'En attente',
    'bulletin_signe': 'Bulletin signé',
    'actif': 'Actif',
    'resilie': 'Résilié',
    'refuse': 'Refusé'
  };

  return statusNames[status] || status;
}

// Helper: Get date range for timeline view
export function getDateRangeForView(view: TimelineView, customRange?: DateRange): DateRange {
  const now = new Date();

  switch (view) {
    case 'day':
      return {
        start: startOfDay(now),
        end: endOfDay(now)
      };
    case 'week':
      const weekStart = new Date(now);
      weekStart.setDate(now.getDate() - 7);
      return {
        start: startOfDay(weekStart),
        end: endOfDay(now)
      };
    case 'month':
      return {
        start: startOfMonth(now),
        end: endOfMonth(now)
      };
    case 'quarter':
      const quarterStart = new Date(now);
      quarterStart.setMonth(now.getMonth() - 3);
      return {
        start: startOfMonth(quarterStart),
        end: endOfMonth(now)
      };
    case 'year':
      return {
        start: startOfYear(now),
        end: endOfYear(now)
      };
    case 'custom':
      return customRange || { start: startOfMonth(now), end: endOfMonth(now) };
    default:
      return {
        start: startOfMonth(now),
        end: endOfMonth(now)
      };
  }
}
