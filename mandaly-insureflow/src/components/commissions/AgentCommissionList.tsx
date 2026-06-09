import { ChevronRight, CheckCircle2, Clock, AlertCircle } from 'lucide-react';
import { Progress } from '@/components/ui/progress';

export interface AgentSummary {
  agentId: string;         // auth.users.id
  agentProfileId: string;  // profiles.id
  name: string;
  totalAmount: number;
  totalLines: number;
  certifiedLines: number;
  retroLines: number;
  pendingLines: number;
}

interface AgentCommissionListProps {
  agents: AgentSummary[];
  selectedAgentId: string | null;
  onSelect: (agentId: string) => void;
}

const formatCurrency = (v: number) =>
  new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(v);

export default function AgentCommissionList({ agents, selectedAgentId, onSelect }: AgentCommissionListProps) {
  if (agents.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-3 text-gray-600">
        <CheckCircle2 className="w-10 h-10 opacity-30" />
        <p className="text-sm font-medium">Aucun agent avec des lignes de commission</p>
        <p className="text-xs text-gray-700">Les lignes apparaissent quand des bordereaux sont générés</p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {agents.map(agent => {
        const pct = agent.totalLines > 0
          ? Math.round(((agent.certifiedLines + agent.retroLines) / agent.totalLines) * 100)
          : 0;
        const allDone = agent.pendingLines === 0;
        const isSelected = selectedAgentId === agent.agentId;

        return (
          <button
            key={agent.agentId}
            onClick={() => onSelect(agent.agentId)}
            className={`w-full text-left p-4 rounded-2xl border transition-all flex items-center gap-4 group ${
              isSelected
                ? 'bg-[#1a1a1a] border-[#c9a96e]/40'
                : 'bg-white/[0.02] border-white/5 hover:bg-white/[0.04] hover:border-white/10'
            }`}
          >
            {/* Status icon */}
            <div className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 ${
              allDone ? 'bg-green-500/15 text-green-400' :
              agent.pendingLines > 0 ? 'bg-yellow-500/15 text-yellow-400' :
              'bg-gray-500/15 text-gray-400'
            }`}>
              {allDone
                ? <CheckCircle2 className="w-4 h-4" />
                : agent.pendingLines > 0
                  ? <Clock className="w-4 h-4" />
                  : <AlertCircle className="w-4 h-4" />
              }
            </div>

            {/* Name + progress */}
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[13px] font-black text-white truncate">{agent.name}</span>
                <span className="text-[10px] font-black text-gray-400 ml-2 flex-shrink-0">
                  {agent.certifiedLines + agent.retroLines}/{agent.totalLines} traitées
                </span>
              </div>
              <Progress value={pct} className="h-1.5 bg-white/5" />
              <div className="flex items-center gap-3 mt-1.5">
                <span className="text-[9px] text-green-400 font-bold">{agent.certifiedLines} certifiées</span>
                {agent.retroLines > 0 && (
                  <span className="text-[9px] text-red-400 font-bold">{agent.retroLines} rétros</span>
                )}
                {agent.pendingLines > 0 && (
                  <span className="text-[9px] text-yellow-400 font-bold">{agent.pendingLines} en attente</span>
                )}
              </div>
            </div>

            {/* Amount */}
            <div className="text-right flex-shrink-0">
              <div className="text-[13px] font-black text-white">{formatCurrency(agent.totalAmount)}</div>
              <div className="text-[9px] text-gray-500 mt-0.5">total brut</div>
            </div>

            <ChevronRight className={`w-4 h-4 text-gray-600 group-hover:text-[#c9a96e] transition-colors flex-shrink-0 ${isSelected ? 'text-[#c9a96e]' : ''}`} />
          </button>
        );
      })}
    </div>
  );
}
