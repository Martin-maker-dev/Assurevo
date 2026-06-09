import { Card, CardContent } from "@/components/ui/card";
import { LucideIcon } from "lucide-react";
import { ReactNode } from "react";

interface PremiumStatsCardProps {
  title: string;
  value: string | number;
  subtitle?: ReactNode;
  icon: LucideIcon;
  iconColor?: string;
  gradient?: boolean;
  trend?: {
    value: string;
    positive: boolean;
  };
}

const PremiumStatsCard = ({
  title,
  value,
  subtitle,
  icon: Icon,
  iconColor = "text-primary",
  gradient = false,
  trend,
}: PremiumStatsCardProps) => {
  return (
    <Card 
      className={`group glass-card border-border/30 hover:border-border/50 transition-all duration-300 overflow-hidden relative ${
        gradient ? "hover-glow" : ""
      }`}
    >
      {gradient && (
        <div className="absolute inset-0 bg-gradient-primary opacity-0 group-hover:opacity-5 transition-opacity duration-300" />
      )}
      <CardContent className="p-5 relative">
        <div className="flex items-start justify-between">
          <div className="space-y-2 flex-1">
            <p className="text-xs font-light text-muted-foreground uppercase tracking-wider">{title}</p>
            <div className="flex items-baseline gap-2">
              <h3 className="text-3xl font-light tracking-tight">{value}</h3>
              {trend && (
                <span className={`text-xs font-light ${
                  trend.positive ? "text-success" : "text-destructive"
                }`}>
                  {trend.positive ? "↑" : "↓"} {trend.value}
                </span>
              )}
            </div>
            {subtitle && <div className="text-xs text-muted-foreground/60 font-light">{subtitle}</div>}
          </div>
          <div className={`p-2 rounded-lg bg-background/50 backdrop-blur-sm ${iconColor}`}>
            <Icon className="w-4 h-4" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

export default PremiumStatsCard;