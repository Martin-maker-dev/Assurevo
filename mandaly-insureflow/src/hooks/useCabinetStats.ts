import { useState, useEffect, useCallback } from 'react';
import { bff } from "@/lib/bff/client";
import { getUser } from "@/lib/auth";
import { supabase } from '@/integrations/supabase/client';
import {
  startOfYear,
  endOfYear,
  eachMonthOfInterval,
  startOfMonth,
  endOfMonth,
  format,
  subYears,
} from 'date-fns';
import { fr } from 'date-fns/locale';

export interface DateRange {
  start: Date;
  end: Date;
}

export interface CabinetKpis {
  totalVolume: number;       // sum(premium_amount * 12) — CA annualisé
  totalCommissions: number;  // sum(commission_amount) des contrats signés/actifs
  cashEncaisse: number;      // commissions des bordereaux status='payee'
  risqueTresorerie: number;  // totalCommissions - cashEncaisse + totalRetros
  totalRetros: number;       // sum(retro_commissions.amount)
  signedContracts: number;
  totalContracts: number;
  totalLeads: number;
  conversionRate: number;
  totalManagers: number;
  totalMandataires: number;
  totalTeams: number;
  cabinetName: string;
}

export interface MonthlyGrowthPoint {
  month: string;  // 'Jan', 'Fév', ...
  volume: number;
}

export interface TopPerformer {
  userId: string;
  name: string;
  volume: number;
  contracts: number;
  trend: 'up' | 'down' | 'neutral';
}

export interface CriticalAlert {
  type: 'retard' | 'conformite' | 'autre';
  message: string;
  recordId: string;
}

export interface WeekAppointment {
  id: string;
  title: string;
  start_time: string;
  end_time: string;
}

export function useCabinetStats(dateRange: DateRange) {
  const [kpis, setKpis] = useState<CabinetKpis>({
    totalVolume: 0,
    totalCommissions: 0,
    cashEncaisse: 0,
    risqueTresorerie: 0,
    totalRetros: 0,
    signedContracts: 0,
    totalContracts: 0,
    totalLeads: 0,
    conversionRate: 0,
    totalManagers: 0,
    totalMandataires: 0,
    totalTeams: 0,
    cabinetName: '',
  });
  const [monthlyGrowth, setMonthlyGrowth] = useState<MonthlyGrowthPoint[]>([]);
  const [topPerformers, setTopPerformers] = useState<TopPerformer[]>([]);
  const [underPerformers, setUnderPerformers] = useState<TopPerformer[]>([]);
  const [criticalAlerts, setCriticalAlerts] = useState<CriticalAlert[]>([]);
  const [weekAppointments, setWeekAppointments] = useState<WeekAppointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchStats = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const user = await getUser();
      if (!user) { setLoading(false); return; }

      // 1. Get current user's profile
      const { data: profile } = await bff
        .from('profiles')
        .select('id')
        .eq('user_id', user.id)
        .single();

      if (!profile) { setLoading(false); return; }

      // 2. Find cabinet via profile_memberships
      const { data: ownMembership } = await bff
        .from('profile_memberships')
        .select('cabinet_id')
        .eq('profile_id', profile.id)
        .maybeSingle();

      if (!ownMembership?.cabinet_id) { setLoading(false); return; }

      const cabinetId = ownMembership.cabinet_id;

      // 3. Get cabinet name
      const { data: cabinet } = await bff
        .from('cabinets')
        .select('id, name')
        .eq('id', cabinetId)
        .single();

      if (!cabinet) { setLoading(false); return; }

      // 4. Get all cabinet member profile IDs
      const { data: memberships } = await bff
        .from('profile_memberships')
        .select('profile_id')
        .eq('cabinet_id', cabinetId);

      const memberProfileIds = memberships?.map(m => m.profile_id) || [];
      if (memberProfileIds.length === 0) {
        setLoading(false);
        setKpis(prev => ({ ...prev, cabinetName: cabinet.name }));
        return;
      }

      // 3. Get member user IDs + profiles (for names)
      const { data: memberProfiles } = await bff
        .from('profiles')
        .select('id, user_id, first_name, last_name')
        .in('id', memberProfileIds);

      const memberUserIds = memberProfiles?.map(p => p.user_id).filter(Boolean) as string[] || [];

      // 4. Role counts
      const { count: managersCount } = await bff
        .from('user_roles')
        .select('*', { count: 'exact', head: true })
        .eq('role', 'manager')
        .in('user_id', memberUserIds);

      const { count: mandatairesCount } = await bff
        .from('user_roles')
        .select('*', { count: 'exact', head: true })
        .eq('role', 'mandataire')
        .in('user_id', memberUserIds);

      const { count: teamsCount } = await bff
        .from('teams')
        .select('*', { count: 'exact', head: true })
        .eq('cabinet_id', cabinet.id);

      // 5. Leads count (in period)
      const { count: leadsCount } = await bff
        .from('leads')
        .select('*', { count: 'exact', head: true })
        .in('owner_id', memberProfileIds)
        .gte('created_at', dateRange.start.toISOString())
        .lte('created_at', dateRange.end.toISOString());

      // 6. Contracts in period
      const { data: contracts } = await bff
        .from('contracts')
        .select('id, status, premium_amount, commission_amount, owner_id, created_at')
        .in('owner_id', memberProfileIds)
        .gte('created_at', dateRange.start.toISOString())
        .lte('created_at', dateRange.end.toISOString());

      const signedContracts = contracts?.filter(
        c => c.status === 'bulletin_signe' || c.status === 'actif'
      ).length || 0;

      const totalVolume = contracts?.reduce(
        (sum, c) => sum + (Number(c.premium_amount) || 0) * 12, 0
      ) || 0;

      const totalCommissions = contracts
        ?.filter(c => c.status === 'bulletin_signe' || c.status === 'actif')
        .reduce((sum, c) => sum + (Number(c.commission_amount) || 0), 0) || 0;

      const conversionRate = (leadsCount || 0) > 0
        ? Math.round((signedContracts / (leadsCount || 1)) * 100)
        : 0;

      // 7. Cash encaissé — bordereaux payés
      const { data: bordereaux } = await bff
        .from('bordereaux')
        .select('total_commission, status')
        .in('owner_id', memberProfileIds)
        .eq('status', 'payee');

      const cashEncaisse = bordereaux?.reduce(
        (sum, b) => sum + (Number(b.total_commission) || 0), 0
      ) || 0;

      // 8. Retro-commissions total
      const { data: retros } = await bff
        .from('retro_commissions')
        .select('amount');

      const totalRetros = retros?.reduce(
        (sum, r) => sum + (Number(r.amount) || 0), 0
      ) || 0;

      const risqueTresorerie = totalCommissions - cashEncaisse + totalRetros;

      // 9. Monthly growth (full year always, for the chart)
      const yearStart = startOfYear(dateRange.start);
      const yearEnd = endOfYear(dateRange.start);
      const months = eachMonthOfInterval({ start: yearStart, end: yearEnd });

      // Fetch all contracts for the year for the growth chart
      const { data: yearContracts } = await bff
        .from('contracts')
        .select('premium_amount, created_at, owner_id')
        .in('owner_id', memberProfileIds)
        .gte('created_at', yearStart.toISOString())
        .lte('created_at', yearEnd.toISOString());

      const growth: MonthlyGrowthPoint[] = months.map(month => {
        const ms = startOfMonth(month);
        const me = endOfMonth(month);
        const vol = yearContracts
          ?.filter(c => {
            const d = new Date(c.created_at);
            return d >= ms && d <= me;
          })
          .reduce((sum, c) => sum + (Number(c.premium_amount) || 0) * 12, 0) || 0;
        return {
          month: format(month, 'MMM', { locale: fr }),
          volume: vol,
        };
      });

      setMonthlyGrowth(growth);

      // 10. Top & under performers (by volume in period)
      const profileMap = new Map(
        memberProfiles?.map(p => [p.id, `${p.first_name || ''} ${p.last_name || ''}`.trim() || 'Agent']) || []
      );

      const volumeByAgent = new Map<string, number>();
      contracts?.forEach(c => {
        const v = volumeByAgent.get(c.owner_id) || 0;
        volumeByAgent.set(c.owner_id, v + (Number(c.premium_amount) || 0) * 12);
      });

      // Previous period for trend
      const periodLength = dateRange.end.getTime() - dateRange.start.getTime();
      const prevStart = new Date(dateRange.start.getTime() - periodLength);
      const prevEnd = new Date(dateRange.start.getTime() - 1);

      const { data: prevContracts } = await bff
        .from('contracts')
        .select('premium_amount, owner_id')
        .in('owner_id', memberProfileIds)
        .gte('created_at', prevStart.toISOString())
        .lte('created_at', prevEnd.toISOString());

      const prevVolumeByAgent = new Map<string, number>();
      prevContracts?.forEach(c => {
        const v = prevVolumeByAgent.get(c.owner_id) || 0;
        prevVolumeByAgent.set(c.owner_id, v + (Number(c.premium_amount) || 0) * 12);
      });

      const contractsByAgent = new Map<string, number>();
      contracts?.forEach(c => {
        contractsByAgent.set(c.owner_id, (contractsByAgent.get(c.owner_id) || 0) + 1);
      });

      const performers: TopPerformer[] = Array.from(volumeByAgent.entries()).map(([id, volume]) => {
        const prevVol = prevVolumeByAgent.get(id) || 0;
        const trend: 'up' | 'down' | 'neutral' =
          volume > prevVol ? 'up' : volume < prevVol ? 'down' : 'neutral';
        return {
          userId: id,
          name: profileMap.get(id) || 'Agent',
          volume,
          contracts: contractsByAgent.get(id) || 0,
          trend,
        };
      }).sort((a, b) => b.volume - a.volume);

      setTopPerformers(performers.slice(0, 5));
      setUnderPerformers(
        performers.filter(p => p.trend === 'down').slice(-3).reverse()
      );

      // 11. Critical alerts — bordereaux en retard
      const { data: lateBordereaux } = await bff
        .from('bordereaux')
        .select('id, bordereau_number, owner_id')
        .in('owner_id', memberProfileIds)
        .eq('status', 'en_retard');

      const alerts: CriticalAlert[] = (lateBordereaux || []).map(b => ({
        type: 'retard' as const,
        message: `Bordereau ${b.bordereau_number} — paiement en retard`,
        recordId: b.id,
      }));

      setCriticalAlerts(alerts);

      // 12. Week appointments
      const now = new Date();
      const weekStart = new Date(now);
      weekStart.setDate(now.getDate() - now.getDay() + 1); // Monday
      weekStart.setHours(0, 0, 0, 0);
      const weekEnd = new Date(weekStart);
      weekEnd.setDate(weekStart.getDate() + 6);
      weekEnd.setHours(23, 59, 59, 999);

      const { data: appointments } = await bff
        .from('appointments')
        .select('id, title, start_time, end_time')
        .in('owner_id', memberProfileIds)
        .gte('start_time', weekStart.toISOString())
        .lte('start_time', weekEnd.toISOString())
        .order('start_time', { ascending: true });

      setWeekAppointments(appointments || []);

      setKpis({
        totalVolume,
        totalCommissions,
        cashEncaisse,
        risqueTresorerie,
        totalRetros,
        signedContracts,
        totalContracts: contracts?.length || 0,
        totalLeads: leadsCount || 0,
        conversionRate,
        totalManagers: managersCount || 0,
        totalMandataires: mandatairesCount || 0,
        totalTeams: teamsCount || 0,
        cabinetName: cabinet.name,
      });

    } catch (err) {
      console.error('useCabinetStats error:', err);
      setError(err instanceof Error ? err.message : 'Erreur de chargement');
    } finally {
      setLoading(false);
    }
  }, [dateRange.start.toISOString(), dateRange.end.toISOString()]);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  return {
    kpis,
    monthlyGrowth,
    topPerformers,
    underPerformers,
    criticalAlerts,
    weekAppointments,
    loading,
    error,
    refetch: fetchStats,
  };
}
