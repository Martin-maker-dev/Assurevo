import { useRef, useState } from "react";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Send, Loader2 } from "lucide-react";
import { QuickSuggestions } from "@/components/insurance/QuickSuggestions";
import type { LeadContext } from "@/lib/services/insuranceContext";
import type { UserRole } from "@/lib/config/expertConfig";

interface ChatInputProps {
  onSend: (message: string) => void;
  isLoading: boolean;
  currentLead?: LeadContext;
  role: UserRole | null;
}

export function ChatInput({
  onSend,
  isLoading,
  currentLead,
  role,
}: ChatInputProps) {
  const [input, setInput] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const handleSend = () => {
    if (!input.trim() || isLoading) return;
    onSend(input.trim());
    setInput("");
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleSuggestionClick = (prompt: string) => {
    setInput(prompt);
    setTimeout(() => {
      textareaRef.current?.focus();
    }, 100);
  };

  return (
    <div className="p-5 md:p-6 border-t border-border/30 bg-background/50 backdrop-blur-sm space-y-4">
      <div className="max-w-4xl mx-auto">
        <QuickSuggestions
          currentLead={currentLead}
          onSuggestionClick={handleSuggestionClick}
          disabled={isLoading}
          role={role ?? "mandataire"}
        />
      </div>

      <div className="max-w-4xl mx-auto">
        <div className="flex gap-3">
          <div className="relative flex-1">
            <Textarea
              ref={textareaRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Posez votre question sur l'assurance..."
              className="min-h-[70px] max-h-[140px] resize-none glass-card border-border/30 focus:border-primary/50 transition-all pr-4 text-[15px] font-light"
              disabled={isLoading}
            />
          </div>
          <Button
            onClick={handleSend}
            disabled={!input.trim() || isLoading}
            size="icon"
            className="h-[70px] w-[70px] shrink-0 rounded-2xl bg-gradient-primary hover:shadow-glow transition-all duration-300 disabled:opacity-50"
          >
            {isLoading ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              <Send className="w-5 h-5" />
            )}
          </Button>
        </div>
        <p className="text-xs text-muted-foreground/60 mt-3 text-center font-light">
          Appuyez sur{" "}
          <kbd className="px-1.5 py-0.5 rounded bg-muted/50 text-muted-foreground font-mono text-[10px]">
            Entrée
          </kbd>{" "}
          pour envoyer,{" "}
          <kbd className="px-1.5 py-0.5 rounded bg-muted/50 text-muted-foreground font-mono text-[10px]">
            Shift
          </kbd>{" "}
          +{" "}
          <kbd className="px-1.5 py-0.5 rounded bg-muted/50 text-muted-foreground font-mono text-[10px]">
            Entrée
          </kbd>{" "}
          pour nouvelle ligne
        </p>
      </div>
    </div>
  );
}
