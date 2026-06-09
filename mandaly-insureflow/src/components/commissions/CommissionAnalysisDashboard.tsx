import { useEffect, useState } from 'react';
import { bff } from "@/lib/bff/client";
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { supabase } from '@/integrations/supabase/client';
import GamifiedStatCard, { KPI } from '@/components/dashboard/GamifiedStatCard';
import { DollarSign, RotateCcw, Clock, BadgeCheck } from 'lucide-react';

interface RetroSummary {
  reason: string;
  count: number;
  amount: number;
}

interface AnalysisData {
  totalBrut: number;
  totalRetros: number;
  pendingLines: number;
  certificationRate: number;
  retrosByReason: RetroSummary[];
  recentRetros: {
    id: string;
    reason: string;
    amount: number;
    applied_at: string;
    notes: string | null;
  }[];
}

const COLORS = ['#c9a96e', '#ef4444', '#8b5cf6', '#10b981', '#3b82f6', '#64748b'];

const formatCurrency = (v: number) =>
  new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(v);

interface CommissionAnalysisDashboardProps {
  memberProfileIds: string[];
}

export default function CommissionAnalysisDashboard({ memberProfileIds }: CommissionAnalysisDashboardProps) {
  const [data, setData] = useState<AnalysisData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (memberProfileIds.length === 0) { setLoading(false); return; }
    fetchAnalysis();
  }, [memberProfileIds.join(',')]);

  const fetchAnalysis = async () => {
    setLoading(true);
    try {
      // All commission lines for cabinet
      const { data: lines } = await bff
        .from('commission_lines')
        .select('commission_amount, status, retro_amount');

      const totalBrut = lines?.reduce((s, l) => s + (Number(l.commission_amount) || 0), 0) || 0;
      const totalRetros = lines?.reduce((s, l) => s + (Number(l.retro_amount) || 0), 0) || 0;
      const pendingLines = lines?.filter(l => l.status === 'en_attente').length || 0;
      const totalLines = lines?.length || 0;
      const certificationRate = totalLines > 0
        ? Math.round(((totalLines - pendingLines) / totalLines) * 100)
        : 0;

      // All retro_commissions
      const { data: retros } = await bff
        .from('retro_commissions')
        .select('id, reason, amount, applied_at, notes')
        .order('applied_at', { ascending: false });

      // Group by reason
      const byReason = new Map<string, { count: number; amount: number }>();
      retros?.forEach(r => {
        const prev = byReason.get(r.reason) || { count: 0, amount: 0 };
        byReason.set(r.reason, { count: prev.count + 1, amount: prev.amount + Number(r.amount) });
      });

      const retrosByReason: RetroSummary[] = Array.from(byReason.entries()).map(([reason, v]) => ({
        reason,
        count: v.count,
        amount: v.amount,
      })).sort((a, b) => b.amount - a.amount);

      setData({
        totalBrut,
        totalRetros,
        pendingLines,
        certificationRate,
        retrosByReason,
        recentRetros: (retros || []).slice(0, 10).map(r => ({
          id: r.id,
          reason: r.reason,
          amount: Number(r.amount),
          applied_at: r.applied_at,
          notes: r.notes,
        })),
      });
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  if (loading) return (
    <div className="space-y-4">
      {[1, 2, 3].map(i => <div key={i} className="h-20 bg-white/5 rounded-2xl animate-pulse" />)}
    </div>
  );

  if (!data) return null;

  const kpis: KPI[] = [
    { label: 'Total CA Brut', value: formatCurrency(data.totalBrut), subtext: 'Toutes lignes confondues', icon: DollarSign, trendType: 'positive' },
    { label: 'Total Rétrocommissions', value: formatCurrency(data.totalRetros), subtext: `${data.retrosByReason.length} raison(s) distincte(s)`, icon: RotateCcw, trendType: 'negative' },
    { label: 'Lignes en attente', value: data.pendingLines, subtext: 'À vérifier sur extranet', icon: Clock, trendType: data.pendingLines > 0 ? 'negative' : 'positive' },
    { label: 'Taux de certification', value: `${data.certificationRate}%`, subtext: 'Lignes traitées', icon: BadgeCheck, trendType: 'positive' },
  ];

  return (
    <div className="space-y-8">
      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map((kpi, i) => <GamifiedStatCard key={i} kpi={kpi} />)}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Retro Pie Chart */}
        <div className="glass-card rounded-3xl p-6 border-white/5">
          <h3 className="text-[10px] font-black text-white uppercase tracking-widest mb-6">
            Répartition des rétrocommissions
          </h3>
          {data.retrosByReason.length === 0 ? (
            <div className="flex items-center justify-center h-40 text-gray-600 text-xs">
              Aucune rétrocommission enregistrée
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie
                  data={data.retrosByReason.map(r => ({ name: r.reason, value: r.amount }))}
                  cx="50%"
                  cy="50%"
                  innerRadius={55}
                  outerRadius={85}
                  paddingAngle={3}
                  dataKey="value"
                >
                  {data.retrosByReason.map((_, i) => (
                    <Cell key={i} fill={COLORS[i % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(v: number) => formatCurrency(v)}
                  contentStyle={{ background: '#111', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 12, fontSize: 11 }}
                />
                <Legend
                  formatter={(v) => <span style={{ fontSize: 10, color: '#9ca3af' }}>{v}</span>}
                />
              </PieChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Retro list */}
        <div className="glass-card rounded-3xl p-6 border-white/5">
          <h3 className="text-[10px] font-black text-white uppercase tracking-widest mb-4">
            Historique des rétros
          </h3>
          {data.recentRetros.length === 0 ? (
            <div className="flex items-center justify-center h-40 text-gray-600 text-xs">
              Aucune rétrocommission
            </div>
          ) : (
            <div className="space-y-2 overflow-y-auto max-h-56">
              {data.recentRetros.map(r => (
                <div key={r.id} className="flex items-center gap-3 p-2.5 rounded-xl bg-white/[0.02] border border-white/5">
                  <div className="flex-1 min-w-0">
                    <div className="text-[10px] font-black text-white">{r.reason}</div>
                    {r.notes && <div className="text-[9px] text-gray-500 truncate">{r.notes}</div>}
                    <div className="text-[9px] text-gray-600 mt-0.5">
                      {new Date(r.applied_at).toLocaleDateString('fr-FR')}
                    </div>
                  </div>
                  <span className="text-[11px] font-black text-red-400 flex-shrink-0">
                    -{formatCurrency(r.amount)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
