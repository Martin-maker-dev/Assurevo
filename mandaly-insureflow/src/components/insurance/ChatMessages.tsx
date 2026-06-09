import { useRef, useEffect } from "react";
import type { UIMessage } from "ai";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Bot, User, Loader2 } from "lucide-react";
import { MarkdownMessage } from "@/components/insurance/MarkdownMessage";
import {
  ActionButtons,
  type ActionButtonData,
} from "@/components/insurance/ActionButtons";

interface ChatMessagesProps {
  messages: UIMessage[];
  isLoading: boolean;
  selectedLeadId: string | null;
}

function getTextContent(message: UIMessage): string {
  return message.parts
    .filter((p): p is { type: "text"; text: string } => p.type === "text")
    .map((p) => p.text)
    .join("");
}

const NAV_BUTTONS_REGEX = /<!-- NAV_BUTTONS (\[.*?\]) -->/s;

function parseNavButtons(text: string): {
  cleanText: string;
  buttons: ActionButtonData[];
} {
  const match = text.match(NAV_BUTTONS_REGEX);
  if (!match) return { cleanText: text, buttons: [] };

  try {
    const buttons = JSON.parse(match[1]) as ActionButtonData[];
    const cleanText = text.replace(NAV_BUTTONS_REGEX, "").trimEnd();
    return { cleanText, buttons };
  } catch {
    return { cleanText: text, buttons: [] };
  }
}

function getActionsForMessage(
  message: UIMessage,
  selectedLeadId: string | null,
): ActionButtonData[] {
  if (message.role !== "assistant") return [];

  // Parse navigation buttons injected by the AI via suggest_navigation tool
  const text = getTextContent(message);
  const { buttons } = parseNavButtons(text);
  if (buttons.length > 0) return buttons;

  // Fallback: show lead link when a lead is selected
  if (selectedLeadId) {
    return [
      {
        label: "Voir la fiche client",
        icon: "user",
        route: `/leads`,
      },
    ];
  }

  return [];
}

export function ChatMessages({
  messages,
  isLoading,
  selectedLeadId,
}: ChatMessagesProps) {
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      const viewport = scrollRef.current.querySelector(
        "[data-radix-scroll-area-viewport]",
      ) as HTMLElement;
      if (viewport) {
        viewport.scrollTop = viewport.scrollHeight;
      }
    }
  }, [messages]);

  return (
    <ScrollArea ref={scrollRef} className="flex-1 p-6 md:p-8">
      <div className="space-y-8 max-w-4xl mx-auto">
        {messages.map((message, index) => {
          const rawContent = getTextContent(message);
          const actions = getActionsForMessage(message, selectedLeadId);
          // Strip NAV_BUTTONS marker from displayed text
          const content =
            message.role === "assistant"
              ? parseNavButtons(rawContent).cleanText
              : rawContent;

          return (
            <div
              key={message.id || index}
              className={`flex gap-4 animate-in fade-in slide-in-from-bottom-4 duration-500 ${
                message.role === "user" ? "justify-end" : "justify-start"
              }`}
              style={{ animationDelay: `${index * 50}ms` }}
            >
              {message.role === "assistant" && (
                <div className="relative">
                  <Avatar className="w-9 h-9 mt-1 relative glass-card border-border/30">
                    <AvatarFallback className="bg-transparent">
                      <Bot className="w-5 h-5 text-primary" />
                    </AvatarFallback>
                  </Avatar>
                </div>
              )}

              <div
                className={`group relative max-w-[85%] rounded-2xl transition-all duration-300 ${
                  message.role === "user"
                    ? "bg-gradient-primary text-primary-foreground shadow-elegant hover:shadow-glow px-5 py-4"
                    : "glass-card border-border/30 hover:border-primary/20 px-5 py-4"
                }`}
              >
                {message.role === "assistant" ? (
                  <>
                    <MarkdownMessage
                      content={content}
                      className="text-[15px]"
                    />
                    {actions.length > 0 && <ActionButtons actions={actions} />}
                  </>
                ) : (
                  <p className="text-[15px] whitespace-pre-wrap leading-relaxed font-light">
                    {content}
                  </p>
                )}

                {message.role === "user" && (
                  <div className="absolute inset-0 bg-gradient-to-br from-white/5 to-transparent rounded-2xl pointer-events-none" />
                )}
              </div>

              {message.role === "user" && (
                <Avatar className="w-9 h-9 mt-1 glass-card border-border/30">
                  <AvatarFallback className="bg-secondary/50">
                    <User className="w-5 h-5" />
                  </AvatarFallback>
                </Avatar>
              )}
            </div>
          );
        })}

        {/* Typing indicator */}
        {isLoading &&
          messages.length > 0 &&
          messages[messages.length - 1]?.role === "user" && (
            <div className="flex gap-4 justify-start animate-in fade-in slide-in-from-bottom-4">
              <div className="relative">
                <Avatar className="w-9 h-9 mt-1 relative glass-card border-border/30">
                  <AvatarFallback className="bg-transparent">
                    <Bot className="w-5 h-5 text-primary" />
                  </AvatarFallback>
                </Avatar>
              </div>
              <div className="max-w-[85%] rounded-2xl px-5 py-4 glass-card border-border/30">
                <div className="flex items-center gap-1.5">
                  <span
                    className="w-2 h-2 rounded-full bg-primary/60 animate-bounce"
                    style={{ animationDelay: "0ms" }}
                  />
                  <span
                    className="w-2 h-2 rounded-full bg-primary/60 animate-bounce"
                    style={{ animationDelay: "150ms" }}
                  />
                  <span
                    className="w-2 h-2 rounded-full bg-primary/60 animate-bounce"
                    style={{ animationDelay: "300ms" }}
                  />
                </div>
              </div>
            </div>
          )}
      </div>
    </ScrollArea>
  );
}
