import { useBordereauxStats } from "@/hooks/useBordereaux";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Clock, CheckCircle2 } from "lucide-react";

export const BordereauStatsCards = () => {
  const { data: stats, isLoading } = useBordereauxStats();

  if (isLoading) {
    return (
      <div className="grid gap-4 md:grid-cols-2">
        {[1, 2].map((i) => (
          <Card key={i} className="glass-card animate-pulse">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium h-4 bg-muted rounded w-24"></CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-8 bg-muted rounded w-32 mb-2"></div>
              <div className="h-4 bg-muted rounded w-20"></div>
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  const cards = [
    {
      title: "En attente",
      amount: stats?.totalEnAttente || 0,
      count: stats?.countEnAttente || 0,
      icon: Clock,
      gradient: "from-yellow-500/20 to-yellow-600/20",
      iconColor: "text-yellow-500",
      bgColor: "bg-yellow-500/10",
    },
    {
      title: "Payées",
      amount: stats?.totalPayee || 0,
      count: stats?.countPayee || 0,
      icon: CheckCircle2,
      gradient: "from-green-500/20 to-green-600/20",
      iconColor: "text-green-500",
      bgColor: "bg-green-500/10",
    },
  ];

  return (
    <div className="grid gap-4 md:grid-cols-2">
      {cards.map((card, index) => {
        const Icon = card.icon;

        return (
          <Card
            key={card.title}
            className="glass-card overflow-hidden animate-fade-in"
            style={{ animationDelay: `${index * 0.1}s` }}
          >
            {/* Gradient background */}
            <div className={`absolute inset-0 bg-gradient-to-br ${card.gradient} opacity-50`} />

            <CardHeader className="relative flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                {card.title}
              </CardTitle>
              <div className={`p-2 rounded-lg ${card.bgColor}`}>
                <Icon className={`h-4 w-4 ${card.iconColor}`} />
              </div>
            </CardHeader>

            <CardContent className="relative">
              <div className="text-2xl font-bold">
                {card.amount.toFixed(2)} €
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                {card.count} bordereau{card.count !== 1 ? "x" : ""}
              </p>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
};
