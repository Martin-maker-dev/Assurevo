import { useId } from "react";
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer
} from "recharts";

interface RevenueChartProps {
  data: Array<{ month: string; revenue: number }>;
}

const tooltipStyle = {
  backgroundColor: "#111",
  border: "1px solid rgba(255,255,255,0.1)",
  borderRadius: 8,
  color: "#fff",
  fontSize: 11,
};

const fmt = (n: number) =>
  n.toLocaleString("fr-FR", { minimumFractionDigits: 0, maximumFractionDigits: 0 });

const RevenueChart = ({ data }: RevenueChartProps) => {
  const uid = useId().replace(/:/g, "");
  const gradId = `gRevenue-${uid}`;

  return (
  <ResponsiveContainer width="100%" height={200}>
    <AreaChart data={data}>
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="5%" stopColor="#c9a96e" stopOpacity={0.3} />
          <stop offset="95%" stopColor="#c9a96e" stopOpacity={0} />
        </linearGradient>
      </defs>
      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
      <XAxis
        dataKey="month"
        tick={{ fill: "#6b7280", fontSize: 9 }}
        axisLine={false}
        tickLine={false}
      />
      <YAxis
        tick={{ fill: "#6b7280", fontSize: 9 }}
        axisLine={false}
        tickLine={false}
        tickFormatter={(v) => `${fmt(v)} €`}
      />
      <Tooltip
        contentStyle={tooltipStyle}
        formatter={(v: any) => `${fmt(v)} €`}
      />
      <Area
        type="monotone"
        dataKey="revenue"
        stroke="#c9a96e"
        fill={`url(#${gradId})`}
        strokeWidth={2}
        name="Commissions"
      />
    </AreaChart>
  </ResponsiveContainer>
  );
};

export default RevenueChart;
