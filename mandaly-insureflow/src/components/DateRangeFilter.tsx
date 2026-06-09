import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CalendarIcon } from "lucide-react";
import { format, startOfDay, endOfDay, startOfWeek, endOfWeek, startOfMonth, endOfMonth, subDays } from "date-fns";
import { fr } from "date-fns/locale";
import { cn } from "@/lib/utils";
import { DateRange } from "react-day-picker";

export type DateFilterPreset = "today" | "week" | "month" | "last7" | "last30" | "custom";

interface DateRangeFilterProps {
  onDateRangeChange: (start: Date, end: Date) => void;
  defaultPreset?: DateFilterPreset;
}

export const DateRangeFilter = ({ onDateRangeChange, defaultPreset = "month" }: DateRangeFilterProps) => {
  const [preset, setPreset] = useState<DateFilterPreset>(defaultPreset);
  const [dateRange, setDateRange] = useState<DateRange | undefined>();

  const getDateRange = (selectedPreset: DateFilterPreset): { start: Date; end: Date } => {
    const now = new Date();
    switch (selectedPreset) {
      case "today":
        return { start: startOfDay(now), end: endOfDay(now) };
      case "week":
        return { start: startOfWeek(now, { locale: fr, weekStartsOn: 1 }), end: endOfWeek(now, { locale: fr, weekStartsOn: 1 }) };
      case "month":
        return { start: startOfMonth(now), end: endOfMonth(now) };
      case "last7":
        return { start: startOfDay(subDays(now, 7)), end: endOfDay(now) };
      case "last30":
        return { start: startOfDay(subDays(now, 30)), end: endOfDay(now) };
      case "custom":
        if (dateRange?.from && dateRange?.to) {
          return { start: startOfDay(dateRange.from), end: endOfDay(dateRange.to) };
        }
        return { start: startOfMonth(now), end: endOfMonth(now) };
      default:
        return { start: startOfMonth(now), end: endOfMonth(now) };
    }
  };

  const handlePresetChange = (newPreset: DateFilterPreset) => {
    setPreset(newPreset);
    if (newPreset !== "custom") {
      const range = getDateRange(newPreset);
      onDateRangeChange(range.start, range.end);
    }
  };

  const handleCustomDateChange = (range: DateRange | undefined) => {
    setDateRange(range);
    if (range?.from && range?.to) {
      onDateRangeChange(startOfDay(range.from), endOfDay(range.to));
    }
  };

  const getDateRangeLabel = () => {
    const range = getDateRange(preset);
    if (preset === "custom" && dateRange?.from && dateRange?.to) {
      return `${format(dateRange.from, "dd MMM", { locale: fr })} - ${format(dateRange.to, "dd MMM", { locale: fr })}`;
    }
    return `${format(range.start, "dd MMM", { locale: fr })} - ${format(range.end, "dd MMM", { locale: fr })}`;
  };

  return (
    <div className="flex items-center gap-3">
      <Tabs value={preset} onValueChange={(v) => handlePresetChange(v as DateFilterPreset)}>
        <TabsList>
          <TabsTrigger value="today">Aujourd'hui</TabsTrigger>
          <TabsTrigger value="week">Semaine</TabsTrigger>
          <TabsTrigger value="month">Mois</TabsTrigger>
          <TabsTrigger value="last30">30j</TabsTrigger>
          <TabsTrigger value="custom">
            <CalendarIcon className="w-4 h-4" />
          </TabsTrigger>
        </TabsList>
      </Tabs>

      {preset === "custom" && (
        <Popover>
          <PopoverTrigger asChild>
            <Button variant="outline" className={cn(!dateRange && "text-muted-foreground")}>
              <CalendarIcon className="w-4 h-4 mr-2" />
              {dateRange?.from && dateRange?.to ? getDateRangeLabel() : "Choisir une période"}
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-auto p-0" align="end">
            <Calendar
              mode="range"
              selected={dateRange}
              onSelect={handleCustomDateChange}
              numberOfMonths={2}
              initialFocus
              className="pointer-events-auto"
            />
          </PopoverContent>
        </Popover>
      )}

      {preset !== "custom" && (
        <div className="text-sm text-muted-foreground">
          {getDateRangeLabel()}
        </div>
      )}
    </div>
  );
};
