import { TrendingUp, TrendingDown, Minus, Trophy, AlertCircle } from 'lucide-react';
import { TopPerformer } from '@/hooks/useCabinetStats';
import { useNavigate } from 'react-router-dom';

interface TopPerformersWidgetProps {
  topPerformers: TopPerformer[];
  underPerformers: TopPerformer[];
}

const formatVolume = (v: number) => {
  if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(1)}M€`;
  if (v >= 1000) return `${(v / 1000).toFixed(0)}k€`;
  return `${v}€`;
};

const TrendIcon = ({ trend }: { trend: TopPerformer['trend'] }) => {
  if (trend === 'up') return <TrendingUp className="w-3 h-3 text-green-400" />;
  if (trend === 'down') return <TrendingDown className="w-3 h-3 text-red-400" />;
  return <Minus className="w-3 h-3 text-gray-500" />;
};

const rankColors = ['text-yellow-400', 'text-gray-400', 'text-amber-600'];

export default function TopPerformersWidget({ topPerformers, underPerformers }: TopPerformersWidgetProps) {
  const navigate = useNavigate();

  return (
    <div className="glass-card rounded-3xl p-6 border-white/5 h-full flex flex-col gap-6">
      {/* Top performers */}
      <div>
        <div className="flex items-center gap-2 mb-4">
          <Trophy className="w-4 h-4 text-yellow-400" />
          <h3 className="text-[10px] font-black text-white uppercase tracking-widest">Top performers</h3>
        </div>

        {topPerformers.length === 0 ? (
          <p className="text-[10px] text-gray-600 text-center py-4">Aucune donnée</p>
        ) : (
          <div className="space-y-2">
            {topPerformers.map((p, i) => (
              <button
                key={p.userId}
                onClick={() => navigate('/cabinet/utilisateurs')}
                className="w-full flex items-center gap-3 p-2.5 rounded-xl hover:bg-white/5 transition-all text-left group"
              >
                <span className={`text-[10px] font-black w-4 text-center ${rankColors[i] || 'text-gray-500'}`}>
                  {i + 1}
                </span>
                <div className="flex-1 min-w-0">
                  <p className="text-[11px] font-black text-white truncate">{p.name}</p>
                  <p className="text-[9px] text-gray-500">{p.contracts} contrat{p.contracts > 1 ? 's' : ''}</p>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] font-black text-white">{formatVolume(p.volume)}</span>
                  <TrendIcon trend={p.trend} />
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Under performers */}
      {underPerformers.length > 0 && (
        <div>
          <div className="flex items-center gap-2 mb-4">
            <AlertCircle className="w-4 h-4 text-red-400" />
            <h3 className="text-[10px] font-black text-gray-400 uppercase tracking-widest">À accompagner</h3>
          </div>
          <div className="space-y-2">
            {underPerformers.map((p) => (
              <button
                key={p.userId}
                onClick={() => navigate('/cabinet/utilisateurs')}
                className="w-full flex items-center gap-3 p-2.5 rounded-xl hover:bg-white/5 transition-all text-left"
              >
                <div className="flex-1 min-w-0">
                  <p className="text-[11px] font-black text-white truncate">{p.name}</p>
                  <p className="text-[9px] text-gray-500">{p.contracts} contrat{p.contracts > 1 ? 's' : ''}</p>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] font-black text-red-400">{formatVolume(p.volume)}</span>
                  <TrendingDown className="w-3 h-3 text-red-400" />
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
