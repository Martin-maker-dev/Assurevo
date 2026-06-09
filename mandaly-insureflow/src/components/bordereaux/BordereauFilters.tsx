import { useState } from "react";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Calendar as CalendarIcon, X } from "lucide-react";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import type { BordereauFiltersData } from "@/lib/validations/bordereau";
import { BORDEREAU_STATUS_LABELS, BORDEREAU_STATUS_COLORS } from "@/lib/validations/bordereau";

interface BordereauFiltersProps {
  filters: BordereauFiltersData;
  onChange: (filters: BordereauFiltersData) => void;
}

export const BordereauFilters = ({ filters, onChange }: BordereauFiltersProps) => {
  const [showStartDatePicker, setShowStartDatePicker] = useState(false);
  const [showEndDatePicker, setShowEndDatePicker] = useState(false);

  const handleStatusFilter = (status: "en_attente" | "payee") => {
    if (filters.status === status) {
      // Désélectionner si déjà sélectionné
      onChange({ ...filters, status: undefined });
    } else {
      onChange({ ...filters, status });
    }
  };

  const handleClearFilters = () => {
    onChange({});
  };

  const hasActiveFilters =
    filters.periodStart ||
    filters.periodEnd ||
    filters.status ||
    filters.companyId;

  return (
    <div className="glass-card p-4 space-y-4">
      {/* Date filters */}
      <div className="flex flex-wrap gap-2">
        {/* Date de début */}
        <Popover open={showStartDatePicker} onOpenChange={setShowStartDatePicker}>
          <PopoverTrigger asChild>
            <Button variant="outline" className="justify-start text-left font-normal">
              <CalendarIcon className="mr-2 h-4 w-4" />
              {filters.periodStart ? (
                format(filters.periodStart, "PP", { locale: fr })
              ) : (
                <span className="text-muted-foreground">Date de début</span>
              )}
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-auto p-0" align="start">
            <Calendar
              mode="single"
              selected={filters.periodStart}
              onSelect={(date) => {
                onChange({ ...filters, periodStart: date });
                setShowStartDatePicker(false);
              }}
              locale={fr}
              initialFocus
            />
          </PopoverContent>
        </Popover>

        {/* Date de fin */}
        <Popover open={showEndDatePicker} onOpenChange={setShowEndDatePicker}>
          <PopoverTrigger asChild>
            <Button variant="outline" className="justify-start text-left font-normal">
              <CalendarIcon className="mr-2 h-4 w-4" />
              {filters.periodEnd ? (
                format(filters.periodEnd, "PP", { locale: fr })
              ) : (
                <span className="text-muted-foreground">Date de fin</span>
              )}
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-auto p-0" align="start">
            <Calendar
              mode="single"
              selected={filters.periodEnd}
              onSelect={(date) => {
                onChange({ ...filters, periodEnd: date });
                setShowEndDatePicker(false);
              }}
              locale={fr}
              initialFocus
            />
          </PopoverContent>
        </Popover>

        {/* Bouton Clear si des filtres sont actifs */}
        {hasActiveFilters && (
          <Button
            variant="ghost"
            size="sm"
            onClick={handleClearFilters}
            className="h-10"
          >
            <X className="h-4 w-4 mr-2" />
            Réinitialiser
          </Button>
        )}
      </div>

      {/* Status filters */}
      <div className="flex flex-wrap gap-2">
        <span className="text-sm text-muted-foreground self-center">Statut:</span>
        {(["en_attente", "payee"] as const).map((status) => (
          <Badge
            key={status}
            variant={filters.status === status ? "default" : "outline"}
            className={`cursor-pointer transition-all ${filters.status === status
              ? "bg-primary text-primary-foreground"
              : BORDEREAU_STATUS_COLORS[status]
              }`}
            onClick={() => handleStatusFilter(status)}
          >
            {BORDEREAU_STATUS_LABELS[status]}
          </Badge>
        ))}
      </div>
    </div>
  );
};
