import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from "recharts";

interface ContractStatusChartProps {
  data: Array<{ name: string; value: number; color?: string }>;
}

const tooltipStyle = {
  backgroundColor: "#111",
  border: "1px solid rgba(255,255,255,0.1)",
  borderRadius: 8,
  color: "#fff",
  fontSize: 11,
};

const FALLBACK_COLORS = ["#c9a96e", "#3b82f6", "#22c55e", "#c9a96e", "#8b5cf6", "#ef4444", "#6b7280"];

const ContractStatusChart = ({ data }: ContractStatusChartProps) => (
  <div className="flex items-center gap-4">
    <ResponsiveContainer width={140} height={140}>
      <PieChart>
        <Pie
          data={data}
          cx="50%"
          cy="50%"
          innerRadius={40}
          outerRadius={65}
          dataKey="value"
          paddingAngle={2}
        >
          {data.map((entry, i) => (
            <Cell key={i} fill={entry.color || FALLBACK_COLORS[i % FALLBACK_COLORS.length]} />
          ))}
        </Pie>
        <Tooltip contentStyle={tooltipStyle} />
      </PieChart>
    </ResponsiveContainer>
    <div className="space-y-1.5 flex-1">
      {data.map((item, i) => (
        <div key={item.name} className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <div
              className="w-2 h-2 rounded-full"
              style={{ backgroundColor: item.color || FALLBACK_COLORS[i % FALLBACK_COLORS.length] }}
            />
            <span className="text-[9px] text-gray-400">{item.name}</span>
          </div>
          <span className="text-[9px] font-black text-white">{item.value}</span>
        </div>
      ))}
    </div>
  </div>
);

export default ContractStatusChart;
