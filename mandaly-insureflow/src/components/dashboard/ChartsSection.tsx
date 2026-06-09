import React from 'react';
import RevenueChart from './RevenueChart';
import ContractStatusChart from './ContractStatusChart';

interface ChartsSectionProps {
  revenueData?: Array<{ month: string; revenue: number }>;
  contractStatusData?: Array<{ name: string; value: number; color?: string }>;
}

const ChartsSection: React.FC<ChartsSectionProps> = ({ revenueData, contractStatusData }) => {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      <div className="bg-[#0d0d0d] border border-white/5 rounded-2xl p-5">
        <div className="text-[10px] font-black text-gray-500 uppercase tracking-widest mb-4">
          Évolution des commissions
        </div>
        <RevenueChart data={revenueData || []} />
      </div>

      <div className="bg-[#0d0d0d] border border-white/5 rounded-2xl p-5">
        <div className="text-[10px] font-black text-gray-500 uppercase tracking-widest mb-4">
          Répartition des contrats
        </div>
        <ContractStatusChart data={contractStatusData || []} />
      </div>
    </div>
  );
};

export default ChartsSection;
