import { Sparkles } from "lucide-react";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import type { LeadContext } from "@/lib/services/insuranceContext";
import {
  ROLE_SUGGESTIONS,
  type UserRole,
  type Suggestion,
} from "@/lib/config/expertConfig";

interface QuickSuggestionsProps {
  currentLead?: LeadContext;
  onSuggestionClick: (prompt: string) => void;
  disabled?: boolean;
  role: UserRole;
}

export function QuickSuggestions({
  currentLead,
  onSuggestionClick,
  disabled = false,
  role,
}: QuickSuggestionsProps) {
  const suggestions = ROLE_SUGGESTIONS[role] || ROLE_SUGGESTIONS.mandataire;

  const handleClick = (suggestion: Suggestion) => {
    const prompt = suggestion.getPrompt(currentLead);
    onSuggestionClick(prompt);
  };

  return (
    <div className="relative w-full">
      {/* Subtle header with sparkle */}
      <div className="flex items-center gap-2 mb-2.5 px-1">
        <div className="relative">
          <Sparkles className="w-3.5 h-3.5 text-primary animate-pulse" />
          <div className="absolute inset-0 bg-primary/20 blur-md" />
        </div>
        <span className="text-xs font-light text-muted-foreground/70 tracking-wide">
          Suggestions rapides
        </span>
      </div>

      {/* Premium scrollable bar */}
      <div className="relative group">
        {/* Gradient fade edges */}
        <div className="absolute left-0 top-0 bottom-0 w-8 bg-gradient-to-r from-background via-background/50 to-transparent z-10 pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity" />
        <div className="absolute right-0 top-0 bottom-0 w-8 bg-gradient-to-l from-background via-background/50 to-transparent z-10 pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity" />

        <ScrollArea className="w-full whitespace-nowrap">
          <div className="flex gap-2 pb-2 px-1">
            {suggestions.map((suggestion, index) => {
              const Icon = suggestion.icon;
              const isDisabled = disabled;

              return (
                <button
                  key={index}
                  onClick={() => handleClick(suggestion)}
                  disabled={isDisabled}
                  className={cn(
                    "inline-flex items-center gap-2.5 px-4 py-2.5 rounded-full",
                    "glass-card border border-border/40 backdrop-blur-xl",
                    "transition-all duration-300 ease-out",
                    "group/btn relative overflow-hidden shrink-0",
                    !isDisabled && [
                      "hover:shadow-lg hover:shadow-primary/10",
                      "cursor-pointer",
                    ],
                    isDisabled && "opacity-40 cursor-not-allowed",
                  )}
                  style={{
                    animationDelay: `${index * 50}ms`,
                  }}
                >
                  {/* Gradient glow background on hover */}
                  <div
                    className={cn(
                      "absolute inset-0 bg-gradient-to-br opacity-0 group-hover/btn:opacity-100 transition-opacity duration-300",
                      !isDisabled && suggestion.gradient,
                    )}
                  />

                  {/* Icon container with colored background */}
                  <div
                    className={cn(
                      "relative w-6 h-6 rounded-full flex items-center justify-center shrink-0",
                      "bg-gradient-to-br transition-all duration-300",
                      !isDisabled && suggestion.gradient,
                      isDisabled && "grayscale",
                    )}
                  >
                    <Icon
                      className={cn(
                        "w-3.5 h-3.5 relative z-10 transition-transform duration-300 group-hover/btn:scale-110",
                        !isDisabled
                          ? suggestion.color
                          : "text-muted-foreground",
                      )}
                    />
                  </div>

                  {/* Label */}
                  <span
                    className={cn(
                      "relative text-sm font-medium tracking-tight whitespace-nowrap transition-colors",
                      !isDisabled
                        ? "text-foreground/90 group-hover/btn:text-foreground"
                        : "text-muted-foreground",
                    )}
                  >
                    {suggestion.label}
                  </span>

                  {/* Shine effect on hover */}
                  {!isDisabled && (
                    <div className="absolute inset-0 opacity-0 group-hover/btn:opacity-100 transition-opacity duration-500">
                      <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent -translate-x-full group-hover/btn:translate-x-full transition-transform duration-700" />
                    </div>
                  )}
                </button>
              );
            })}
          </div>
          <ScrollBar
            orientation="horizontal"
            className="h-1.5 opacity-50 hover:opacity-100 transition-opacity"
          />
        </ScrollArea>
      </div>
    </div>
  );
}
