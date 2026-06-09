import { Input } from "@/components/ui/input";
import { Search } from "lucide-react";

interface LeadSearchBarProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}

const LeadSearchBar = ({
  value,
  onChange,
  placeholder = "Rechercher par nom du client ou du contrat..."
}: LeadSearchBarProps) => {
  return (
    <div className="flex-1 relative group">
      <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground/40 group-focus-within:text-primary transition-colors" />
      <Input
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="pl-10 h-10 glass-card border-border/30 font-light focus:border-primary/30 transition-all"
      />
    </div>
  );
};

export default LeadSearchBar;
