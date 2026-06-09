import React from 'react';
import { TrendingUp, LucideIcon } from 'lucide-react';

export interface KPI {
  label: string;
  value: string | number;
  subtext: string;
  trend?: string | null;
  trendType?: 'positive' | 'negative' | 'neutral';
  isPrimary?: boolean;
  icon?: LucideIcon;
}

interface GamifiedStatCardProps {
  kpi: KPI;
}

const GamifiedStatCard: React.FC<GamifiedStatCardProps> = ({ kpi }) => {
  const IconComponent = kpi.icon;

  if (kpi.isPrimary) {
    return (
      <div className="glass-card rounded-2xl p-6 border-primary/20 relative overflow-hidden group hover:bg-white/[0.02] transition-all">
        {/* Subtle icon bg */}
        <div className="absolute -right-4 -bottom-4 opacity-[0.03] group-hover:scale-110 transition-transform duration-700">
           {IconComponent && <IconComponent size={100} strokeWidth={2.5} />}
        </div>

        <div className="relative z-10">
          <div className="flex items-center gap-2 mb-4">
             <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center text-primary">
               {IconComponent && <IconComponent size={20} strokeWidth={2.5} />}
             </div>
             <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest">{kpi.label}</span>
          </div>

          <div className="flex items-end justify-between">
            <div>
              <div className="text-4xl font-black text-white italic tracking-tighter leading-none mb-2">
                {kpi.value}
              </div>
              <p className="text-[10px] text-gray-500 font-medium">{kpi.subtext}</p>
            </div>
            {kpi.trend && (
              <div className="flex items-center gap-1 text-green-400 text-[10px] font-black bg-green-500/10 px-2 py-1 rounded-lg">
                <TrendingUp size={12} /> {kpi.trend}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="glass-card rounded-xl p-4 border-white/5 bg-zinc-900/40 hover:border-white/10 transition-all group">
      <div className="flex items-center gap-2 mb-3">
        <div className="text-primary opacity-50 group-hover:opacity-100 transition-opacity scale-75">
          {IconComponent && <IconComponent size={20} strokeWidth={2} />}
        </div>
        <div className="text-[9px] text-gray-500 font-black uppercase tracking-tighter">{kpi.label}</div>
      </div>
      <div className="flex items-center justify-between">
        <div className="text-xl font-black text-white italic">{kpi.value}</div>
        {kpi.trend && (
          <div className={`text-[9px] font-black flex items-center ${
            kpi.trendType === 'positive' ? 'text-green-400' : 'text-red-400'
          }`}>
            {kpi.trendType === 'positive' ? '+' : '-'}{kpi.trend}
          </div>
        )}
      </div>
    </div>
  );
};

export default GamifiedStatCard;
