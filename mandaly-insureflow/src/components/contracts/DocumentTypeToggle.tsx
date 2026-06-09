import { Badge } from "@/components/ui/badge";

export type DocumentTypeFilter = "all" | "devoir_conseil" | "bulletin_souscription";

interface DocumentTypeToggleProps {
  value: DocumentTypeFilter;
  onChange: (value: DocumentTypeFilter) => void;
  counts?: {
    all: number;
    devoir_conseil: number;
    bulletin_souscription: number;
  };
}

const DocumentTypeToggle = ({ value, onChange, counts }: DocumentTypeToggleProps) => {
  const options: { value: DocumentTypeFilter; label: string }[] = [
    { value: "all", label: "Tout" },
    { value: "devoir_conseil", label: "Devoir de conseil" },
    { value: "bulletin_souscription", label: "Bulletin de souscription" },
  ];

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-xs text-muted-foreground font-light uppercase tracking-wider">
        Type de document:
      </span>
      {options.map((option) => {
        const count = counts?.[option.value] ?? 0;
        const isActive = value === option.value;

        return (
          <Badge
            key={option.value}
            variant={isActive ? "default" : "outline"}
            className={`cursor-pointer h-7 px-3 text-xs font-light border transition-all duration-300 ${
              isActive
                ? "bg-gradient-primary shadow-glow"
                : "glass-card border-border/30 hover:border-primary/30"
            }`}
            onClick={() => onChange(option.value)}
          >
            {option.label} {counts && `(${count})`}
          </Badge>
        );
      })}
    </div>
  );
};

export default DocumentTypeToggle;
