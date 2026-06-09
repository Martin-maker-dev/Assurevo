import { AlertTriangle, CheckCircle2, ArrowUpRight, Clock, ShieldAlert } from 'lucide-react';
import { CriticalAlert } from '@/hooks/useCabinetStats';
import { useNavigate } from 'react-router-dom';

interface CriticalAlertsPanelProps {
  alerts: CriticalAlert[];
}

const alertConfig = {
  retard: {
    icon: Clock,
    color: 'text-red-400',
    border: 'border-l-red-500',
    bg: 'bg-red-500/5',
    label: 'Retard',
  },
  conformite: {
    icon: ShieldAlert,
    color: 'text-yellow-400',
    border: 'border-l-yellow-500',
    bg: 'bg-yellow-500/5',
    label: 'Conformité',
  },
  autre: {
    icon: AlertTriangle,
    color: 'text-gray-400',
    border: 'border-l-gray-500',
    bg: 'bg-gray-500/5',
    label: 'Alerte',
  },
};

export default function CriticalAlertsPanel({ alerts }: CriticalAlertsPanelProps) {
  const navigate = useNavigate();

  return (
    <div className="glass-card rounded-3xl p-6 border-white/5 h-full flex flex-col">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-red-400" />
          <h3 className="text-[10px] font-black text-white uppercase tracking-widest">Alertes critiques</h3>
        </div>
        {alerts.length > 0 && (
          <span className="text-[9px] font-black bg-red-500/20 text-red-400 px-2 py-0.5 rounded-full">
            {alerts.length}
          </span>
        )}
      </div>

      <div className="flex-1 space-y-2 overflow-y-auto">
        {alerts.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-32 gap-2">
            <CheckCircle2 className="w-8 h-8 text-green-500/40" />
            <p className="text-[10px] text-gray-600 font-medium">Aucune alerte critique</p>
          </div>
        ) : (
          alerts.map((alert, i) => {
            const cfg = alertConfig[alert.type];
            const Icon = cfg.icon;
            return (
              <button
                key={i}
                onClick={() => navigate('/cabinet/commissions')}
                className={`w-full flex items-start gap-3 p-3 rounded-xl border-l-2 ${cfg.border} ${cfg.bg} hover:bg-white/5 transition-all text-left group`}
              >
                <Icon className={`w-3.5 h-3.5 mt-0.5 flex-shrink-0 ${cfg.color}`} />
                <div className="flex-1 min-w-0">
                  <span className={`text-[9px] font-black uppercase tracking-widest ${cfg.color}`}>
                    {cfg.label}
                  </span>
                  <p className="text-[10px] text-gray-300 font-medium mt-0.5 truncate">{alert.message}</p>
                </div>
                <ArrowUpRight className="w-3 h-3 text-gray-600 group-hover:text-white transition-colors flex-shrink-0 mt-0.5" />
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}
