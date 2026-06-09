import { useState } from "react";
import { Calendar, ChevronDown } from "lucide-react";

interface TimelineOption<T = string> {
  value: T;
  label: string;
}

interface CustomDates {
  start: string;
  end: string;
}

interface DateRangeFilterProps<T = string> {
  timelineView: T;
  onTimelineChange: (value: T) => void;
  timelineOptions: TimelineOption<T>[];
  appliedDisplay: string;
  onAppliedDisplayChange: (value: string) => void;
}

export const DateRangeFilter = <T extends string>({
  timelineView,
  onTimelineChange,
  timelineOptions,
  appliedDisplay,
  onAppliedDisplayChange,
}: DateRangeFilterProps<T>) => {
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [customDates, setCustomDates] = useState<CustomDates>({
    start: "",
    end: "",
  });

  const handleApplyCustom = () => {
    if (customDates.start && customDates.end) {
      const startDate = new Date(customDates.start);
      const endDate = new Date(customDates.end);
      const label = `${startDate.toLocaleDateString("fr-FR", {
        day: "2-digit",
        month: "short",
      })} - ${endDate.toLocaleDateString("fr-FR", {
        day: "2-digit",
        month: "short",
      })}`;
      onAppliedDisplayChange(label);
      onTimelineChange("custom");
      setIsFilterOpen(false);
    }
  };

  return (
    <div className="relative">
      <button
        onClick={() => setIsFilterOpen(!isFilterOpen)}
        className="flex items-center gap-3 bg-zinc-900 border border-white/5 px-4 py-2.5 rounded-xl text-[10px] font-black text-white hover:border-primary/30 transition-all uppercase tracking-widest shadow-xl group min-w-[180px] justify-between"
      >
        <div className="flex items-center gap-2">
          <Calendar size={14} className="text-primary" />
          <span className="truncate max-w-[120px]">{appliedDisplay}</span>
        </div>
        <ChevronDown
          size={14}
          className={`text-gray-500 transition-transform ${
            isFilterOpen ? "rotate-180" : ""
          }`}
        />
      </button>

      {isFilterOpen && (
        <div className="absolute right-0 mt-2 w-[420px] glass-card border-white/10 rounded-2xl overflow-hidden shadow-2xl z-50 animate-in fade-in zoom-in-95 duration-200 flex flex-col md:flex-row divide-x divide-white/5">
          {/* Colonne Presets */}
          <div className="w-48 p-2 space-y-1">
            {timelineOptions.map((option) => (
              <button
                key={option.value}
                onClick={() => {
                  onTimelineChange(option.value);
                  onAppliedDisplayChange(option.label);
                  setIsFilterOpen(false);
                }}
                className={`w-full text-left px-3 py-2 text-[10px] font-bold uppercase tracking-wider rounded-lg transition-colors ${
                  timelineView === option.value
                    ? "bg-primary text-primary-foreground"
                    : "text-gray-400 hover:bg-white/5 hover:text-white"
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>

          {/* Colonne Custom */}
          <div className="flex-1 p-5 bg-black/40">
            <div className="text-[9px] font-black text-gray-500 uppercase tracking-widest mb-4">
              Période personnalisée
            </div>
            <div className="space-y-4">
              <div className="space-y-2">
                <label className="text-[10px] text-gray-400 font-bold">
                  DATE DE DÉBUT
                </label>
                <input
                  type="date"
                  value={customDates.start}
                  onChange={(e) =>
                    setCustomDates({ ...customDates, start: e.target.value })
                  }
                  className="w-full bg-zinc-900 border border-white/10 rounded-lg p-2.5 text-xs text-white outline-none focus:border-primary/50 transition-colors"
                />
              </div>
              <div className="space-y-2">
                <label className="text-[10px] text-gray-400 font-bold">
                  DATE DE FIN
                </label>
                <input
                  type="date"
                  value={customDates.end}
                  onChange={(e) =>
                    setCustomDates({ ...customDates, end: e.target.value })
                  }
                  className="w-full bg-zinc-900 border border-white/10 rounded-lg p-2.5 text-xs text-white outline-none focus:border-primary/50 transition-colors"
                />
              </div>
              <button
                onClick={handleApplyCustom}
                disabled={!customDates.start || !customDates.end}
                className="w-full py-3 bg-white text-black text-[10px] font-black uppercase tracking-widest rounded-xl hover:bg-primary transition-all disabled:opacity-30 disabled:hover:bg-white mt-2"
              >
                Appliquer l'intervalle
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
