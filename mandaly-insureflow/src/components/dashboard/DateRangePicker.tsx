import { useState } from "react";
import { CalendarIcon, ChevronDown } from "lucide-react";
import {
  format,
  subDays,
  subMonths,
  startOfMonth,
  endOfMonth,
  startOfYear,
  endOfYear,
  startOfWeek,
  endOfWeek,
} from "date-fns";
import { fr } from "date-fns/locale";
import { DateRange as DayPickerRange } from "react-day-picker";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";

export interface DateRange {
  start: Date;
  end: Date;
}

type PresetKey =
  | "today"
  | "7d"
  | "30d"
  | "this_month"
  | "last_month"
  | "3m"
  | "12m"
  | "this_year"
  | "custom";

interface Preset {
  key: PresetKey;
  label: string;
  getRange: () => DateRange;
}

const presets: Preset[] = [
  {
    key: "today",
    label: "Aujourd'hui",
    getRange: () => {
      const now = new Date();
      const start = new Date(now);
      start.setHours(0, 0, 0, 0);
      const end = new Date(now);
      end.setHours(23, 59, 59, 999);
      return { start, end };
    },
  },
  {
    key: "7d",
    label: "7 derniers jours",
    getRange: () => ({ start: subDays(new Date(), 7), end: new Date() }),
  },
  {
    key: "30d",
    label: "30 derniers jours",
    getRange: () => ({ start: subDays(new Date(), 30), end: new Date() }),
  },
  {
    key: "this_month",
    label: "Mois en cours",
    getRange: () => ({
      start: startOfMonth(new Date()),
      end: endOfMonth(new Date()),
    }),
  },
  {
    key: "last_month",
    label: "Mois précédent",
    getRange: () => {
      const prev = subMonths(new Date(), 1);
      return { start: startOfMonth(prev), end: endOfMonth(prev) };
    },
  },
  {
    key: "3m",
    label: "3 derniers mois",
    getRange: () => ({ start: subMonths(new Date(), 3), end: new Date() }),
  },
  {
    key: "12m",
    label: "12 derniers mois",
    getRange: () => ({ start: subMonths(new Date(), 12), end: new Date() }),
  },
  {
    key: "this_year",
    label: "Année en cours",
    getRange: () => ({
      start: startOfYear(new Date()),
      end: endOfYear(new Date()),
    }),
  },
];

interface DateRangePickerProps {
  dateRange: DateRange;
  onDateRangeChange: (range: DateRange) => void;
}

export default function DateRangePicker({
  dateRange,
  onDateRangeChange,
}: DateRangePickerProps) {
  const [open, setOpen] = useState(false);
  const [activePreset, setActivePreset] = useState<PresetKey>("this_month");

  const handlePreset = (preset: Preset) => {
    setActivePreset(preset.key);
    const range = preset.getRange();
    onDateRangeChange(range);
    if (preset.key !== "custom") {
      setOpen(false);
    }
  };

  const handleCalendarSelect = (range: DayPickerRange | undefined) => {
    if (range?.from) {
      setActivePreset("custom");
      onDateRangeChange({
        start: range.from,
        end: range.to || range.from,
      });
    }
  };

  const formatLabel = () => {
    const preset = presets.find((p) => p.key === activePreset);
    if (preset && activePreset !== "custom") return preset.label;

    const s = format(dateRange.start, "d MMM yyyy", { locale: fr });
    const e = format(dateRange.end, "d MMM yyyy", { locale: fr });
    return s === e ? s : `${s} — ${e}`;
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          className={cn(
            "flex items-center gap-2 px-4 py-2.5 rounded-2xl text-[11px] font-bold uppercase tracking-wider transition-all",
            "bg-zinc-900 border border-white/5 text-gray-300 hover:text-white hover:border-[#c9a96e]/30",
            "shadow-xl hover:shadow-[#c9a96e]/5"
          )}
        >
          <CalendarIcon className="w-3.5 h-3.5 text-[#c9a96e]" />
          <span>{formatLabel()}</span>
          <ChevronDown className="w-3 h-3 text-gray-500" />
        </button>
      </PopoverTrigger>

      <PopoverContent
        align="end"
        className="w-auto p-0 bg-zinc-950 border border-white/10 rounded-2xl shadow-2xl overflow-hidden"
      >
        <div className="flex">
          {/* Presets sidebar */}
          <div className="w-44 border-r border-white/5 py-2">
            {presets.map((preset) => (
              <button
                key={preset.key}
                onClick={() => handlePreset(preset)}
                className={cn(
                  "w-full text-left px-4 py-2 text-[11px] font-semibold transition-colors",
                  activePreset === preset.key
                    ? "text-[#c9a96e] bg-[#c9a96e]/10"
                    : "text-gray-400 hover:text-white hover:bg-white/5"
                )}
              >
                {preset.label}
              </button>
            ))}
            <div className="border-t border-white/5 mt-1 pt-1">
              <button
                onClick={() => setActivePreset("custom")}
                className={cn(
                  "w-full text-left px-4 py-2 text-[11px] font-semibold transition-colors",
                  activePreset === "custom"
                    ? "text-[#c9a96e] bg-[#c9a96e]/10"
                    : "text-gray-400 hover:text-white hover:bg-white/5"
                )}
              >
                Personnalisé
              </button>
            </div>
          </div>

          {/* Calendar */}
          <div className="p-3">
            <Calendar
              mode="range"
              selected={{ from: dateRange.start, to: dateRange.end }}
              onSelect={handleCalendarSelect}
              numberOfMonths={2}
              locale={fr}
              className="text-white"
              classNames={{
                months: "flex flex-col sm:flex-row space-y-4 sm:space-x-4 sm:space-y-0",
                month: "space-y-4",
                caption: "flex justify-center pt-1 relative items-center",
                caption_label: "text-sm font-medium text-gray-200",
                nav: "space-x-1 flex items-center",
                nav_button:
                  "h-7 w-7 bg-transparent p-0 opacity-50 hover:opacity-100 border border-white/10 rounded-lg text-gray-300 hover:text-white inline-flex items-center justify-center",
                nav_button_previous: "absolute left-1",
                nav_button_next: "absolute right-1",
                table: "w-full border-collapse space-y-1",
                head_row: "flex",
                head_cell:
                  "text-gray-500 rounded-md w-9 font-normal text-[0.8rem]",
                row: "flex w-full mt-2",
                cell: "h-9 w-9 text-center text-sm p-0 relative [&:has([aria-selected].day-range-end)]:rounded-r-md [&:has([aria-selected].day-outside)]:bg-[#c9a96e]/10 [&:has([aria-selected])]:bg-[#c9a96e]/10 first:[&:has([aria-selected])]:rounded-l-md last:[&:has([aria-selected])]:rounded-r-md focus-within:relative focus-within:z-20",
                day: "h-9 w-9 p-0 font-normal aria-selected:opacity-100 text-gray-300 hover:bg-white/10 rounded-lg inline-flex items-center justify-center",
                day_range_end: "day-range-end",
                day_selected:
                  "bg-[#c9a96e] text-black hover:bg-[#c9a96e] hover:text-black focus:bg-[#c9a96e] focus:text-black",
                day_today:
                  "bg-white/10 text-white font-bold",
                day_outside:
                  "day-outside text-gray-600 opacity-50 aria-selected:bg-[#c9a96e]/10 aria-selected:text-gray-400 aria-selected:opacity-30",
                day_disabled: "text-gray-700 opacity-50",
                day_range_middle:
                  "aria-selected:bg-[#c9a96e]/15 aria-selected:text-gray-200",
                day_hidden: "invisible",
              }}
            />

            {/* Footer with range display */}
            <div className="flex items-center justify-between border-t border-white/5 pt-3 mt-2 px-1">
              <span className="text-[10px] text-gray-500 font-medium uppercase tracking-wider">
                {format(dateRange.start, "d MMM yyyy", { locale: fr })}
                {" — "}
                {format(dateRange.end, "d MMM yyyy", { locale: fr })}
              </span>
              <button
                onClick={() => setOpen(false)}
                className="px-4 py-1.5 text-[10px] font-bold uppercase tracking-wider bg-[#c9a96e] text-black rounded-lg hover:bg-[#b8944d] transition-colors"
              >
                Appliquer
              </button>
            </div>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
