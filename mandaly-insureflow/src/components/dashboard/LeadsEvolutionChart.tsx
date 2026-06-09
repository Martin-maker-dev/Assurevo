import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";

interface LeadsEvolutionChartProps {
  data: Array<{
    period: string;
    leads: number;
    contrats: number;
  }>;
}

const LeadsEvolutionChart = ({ data }: LeadsEvolutionChartProps) => {
  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="glass-card border-border/30 rounded-xl p-3 shadow-lg">
          <p className="text-xs font-medium text-foreground mb-2">{label}</p>
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-primary" />
              <span className="text-xs text-muted-foreground">Leads:</span>
              <span className="text-sm font-semibold text-foreground">{payload[0].value}</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-success" />
              <span className="text-xs text-muted-foreground">Contrats:</span>
              <span className="text-sm font-semibold text-foreground">{payload[1].value}</span>
            </div>
          </div>
        </div>
      );
    }
    return null;
  };

  return (
    <Card className="border-none shadow-none bg-transparent overflow-hidden group">
      <div className="absolute inset-0 bg-gradient-card opacity-50 group-hover:opacity-70 transition-opacity duration-500" />
      <CardHeader className="relative pb-4">
        <CardTitle className="text-base font-medium flex items-center gap-2">
          <div className="w-1 h-4 rounded-full bg-gradient-hero" />
          Leads vs Contrats
        </CardTitle>
        <CardDescription className="text-xs font-light">
          Évolution comparative sur la période
        </CardDescription>
      </CardHeader>
      <CardContent className="relative">
        <ResponsiveContainer width="100%" height={280}>
          <BarChart data={data} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
            <defs>
              <linearGradient id="colorLeads" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.9}/>
                <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0.6}/>
              </linearGradient>
              <linearGradient id="colorContrats" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="hsl(var(--success))" stopOpacity={0.9}/>
                <stop offset="95%" stopColor="hsl(var(--success))" stopOpacity={0.6}/>
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" strokeOpacity={0.3} />
            <XAxis
              dataKey="period"
              tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 11 }}
              stroke="hsl(var(--border))"
              strokeOpacity={0.3}
              tickLine={false}
              axisLine={false}
            />
            <YAxis
              tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 11 }}
              stroke="hsl(var(--border))"
              strokeOpacity={0.3}
              tickLine={false}
              axisLine={false}
            />
            <Tooltip content={<CustomTooltip />} cursor={{ fill: 'hsl(var(--muted))', opacity: 0.1 }} />
            <Bar 
              dataKey="leads" 
              fill="url(#colorLeads)" 
              radius={[6, 6, 0, 0]} 
              maxBarSize={40}
            />
            <Bar 
              dataKey="contrats" 
              fill="url(#colorContrats)" 
              radius={[6, 6, 0, 0]} 
              maxBarSize={40}
            />
          </BarChart>
        </ResponsiveContainer>
        
        {/* Legend personnalisée */}
        <div className="mt-4 flex items-center justify-center gap-6">
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-primary" />
            <span className="text-xs text-muted-foreground">Leads</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-success" />
            <span className="text-xs text-muted-foreground">Contrats signés</span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

export default LeadsEvolutionChart;
