import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import {
  User,
  FileText,
  BarChart3,
  Users,
  Calendar,
  Shield,
  Target,
  Briefcase,
  type LucideIcon,
} from "lucide-react";

export interface ActionButtonData {
  label: string;
  icon: string;
  route: string;
}

const iconMap: Record<string, LucideIcon> = {
  user: User,
  "file-text": FileText,
  "bar-chart": BarChart3,
  users: Users,
  calendar: Calendar,
  shield: Shield,
  target: Target,
  briefcase: Briefcase,
};

interface ActionButtonsProps {
  actions: ActionButtonData[];
}

export function ActionButtons({ actions }: ActionButtonsProps) {
  const navigate = useNavigate();

  if (actions.length === 0) return null;

  return (
    <div className="flex flex-wrap gap-2 mt-3 pt-3 border-t border-border/20">
      {actions.map((action, index) => {
        const Icon = iconMap[action.icon] || FileText;
        return (
          <Button
            key={index}
            variant="outline"
            size="sm"
            onClick={() => navigate(action.route)}
            className="gap-2 glass-card border-border/30 hover:border-primary/30 hover:bg-primary/5 transition-all text-xs"
          >
            <Icon className="w-3.5 h-3.5" />
            {action.label}
          </Button>
        );
      })}
    </div>
  );
}
