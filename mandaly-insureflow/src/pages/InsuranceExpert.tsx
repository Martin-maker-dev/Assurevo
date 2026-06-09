import { useState, useRef, useEffect, useCallback } from "react";
import { bff } from "@/lib/bff/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Send, Bot, User, Loader2, History, Plus, Trash2, MessageSquare } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { apiStream } from "@/lib/apiClient";
import { useUserRole } from "@/hooks/useUserRole";
import { useExpertChat } from "@/hooks/useExpertChat";
import { ChatHeader } from "@/components/insurance/ChatHeader";
import { ChatMessages } from "@/components/insurance/ChatMessages";
import { ChatInput } from "@/components/insurance/ChatInput";
import type { UserRole } from "@/lib/config/expertConfig";

const InsuranceExpert = () => {
  const { userId } = useUserRole();
  const [messages, setMessages] = useState<Message[]>([
    {
      role: "assistant",
      content: "Bonjour ! Je suis votre **assistant métier IA** spécialisé en assurance.\n\nJe suis là pour vous aider à **vendre plus et mieux**. Voici comment je peux vous accompagner :\n\n- **Conseils produits** : recommandations PER, comparatifs, arguments de vente\n- **Scripts commerciaux** : appels, relances, techniques de closing\n- **Gestion d'objections** : réponses aux freins clients (prix, délais, etc.)\n- **Stratégies de vente** : questions de découverte, qualification de besoins\n\n**Utilisez les suggestions rapides** ci-dessous pour démarrer rapidement, ou **posez-moi directement votre question** !",
    },
  ]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [currentConversationId, setCurrentConversationId] = useState<string | null>(null);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [conversationToDelete, setConversationToDelete] = useState<string | null>(null);
  const [insuranceContext, setInsuranceContext] = useState<InsuranceContext | null>(null);
  const [loadingContext, setLoadingContext] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      // ScrollArea utilise un div avec data-radix-scroll-area-viewport
      const viewport = scrollRef.current.querySelector('[data-radix-scroll-area-viewport]') as HTMLElement;
      if (viewport) {
        viewport.scrollTop = viewport.scrollHeight;
      }
    }
  }, [messages]);

  const loadConversations = useCallback(async () => {
    if (!userId) return;

    const { data, error } = await bff
      .from("insurance_chat_conversations")
      .select("*")
      .eq("user_id", userId)
      .order("updated_at", { ascending: false });

    if (error) {
      console.error("Error loading conversations:", error);
      return;
    }

    setConversations(data || []);
  }, [userId]);

  const loadInsuranceContext = useCallback(async () => {
    if (!userId) return;

    setLoadingContext(true);
    try {
      const context = await getInsuranceContext(userId, null);
      setInsuranceContext(context);
    } catch (error) {
      console.error("Erreur lors du chargement du contexte:", error);
    } finally {
      setLoadingContext(false);
    }
  }, [userId]);

  useEffect(() => {
    if (userId) {
      loadConversations();
      loadInsuranceContext();
    }
  }, [userId, loadInsuranceContext, loadConversations]);

  const createNewConversation = async (firstUserMessage: string) => {
    if (!userId) return null;

    const title = firstUserMessage.slice(0, 50) + (firstUserMessage.length > 50 ? "..." : "");

    const { data, error } = await bff
      .from("insurance_chat_conversations")
      .insert({
        user_id: userId,
        title,
      })
      .select()
      .single();

    if (error) {
      console.error("Error creating conversation:", error);
      toast.error("Erreur lors de la création de la conversation");
      return null;
    }

    await loadConversations();
    return data.id;
  };

  const saveMessage = async (conversationId: string, role: "user" | "assistant", content: string) => {
    const { error } = await bff
      .from("insurance_chat_messages")
      .insert({
        conversation_id: conversationId,
        role,
        content,
      });

    if (error) {
      console.error("Error saving message:", error);
    }

    // Update conversation timestamp
    await bff
      .from("insurance_chat_conversations")
      .update({ updated_at: new Date().toISOString() })
      .eq("id", conversationId);
  };

  const loadConversation = async (conversationId: string) => {
    const { data, error } = await bff
      .from("insurance_chat_messages")
      .select("*")
      .eq("conversation_id", conversationId)
      .order("created_at", { ascending: true });

    if (error) {
      console.error("Error loading conversation:", error);
      toast.error("Erreur lors du chargement de la conversation");
      return;
    }

    const loadedMessages: Message[] = data.map((msg) => ({
      role: msg.role as "user" | "assistant",
      content: msg.content,
    }));

    setMessages(loadedMessages);
    setCurrentConversationId(conversationId);
    setIsHistoryOpen(false);
    toast.success("Conversation chargée");
  };

  const startNewChat = () => {
    setMessages([
      {
        role: "assistant",
        content: "Bonjour ! Je suis votre **assistant métier IA** spécialisé en assurance.\n\nJe suis là pour vous aider à **vendre plus et mieux**. Voici comment je peux vous accompagner :\n\n- **Conseils produits** : recommandations PER, comparatifs, arguments de vente\n- **Scripts commerciaux** : appels, relances, techniques de closing\n- **Gestion d'objections** : réponses aux freins clients (prix, délais, etc.)\n- **Stratégies de vente** : questions de découverte, qualification de besoins\n\n**Utilisez les suggestions rapides** ci-dessous pour démarrer rapidement, ou **posez-moi directement votre question** !",
      },
    ]);
    setCurrentConversationId(null);
    toast.success("Nouvelle conversation démarrée");
  };

  const deleteConversation = async (conversationId: string) => {
    const { error } = await bff
      .from("insurance_chat_conversations")
      .delete()
      .eq("id", conversationId);

    if (error) {
      console.error("Error deleting conversation:", error);
      toast.error("Erreur lors de la suppression");
      return;
    }

    if (currentConversationId === conversationId) {
      startNewChat();
    }

    await loadConversations();
    toast.success("Conversation supprimée");
    setDeleteDialogOpen(false);
    setConversationToDelete(null);
  };

  const streamChat = async (userMessage: Message) => {
    try {
      const requestBody = {
        messages: [...messages, userMessage],
        ...(insuranceContext && { context: serializeContext(insuranceContext) }),
      };

      const response = await apiStream("/ai/chat", requestBody);

      if (response.status === 429) {
        toast.error("Limite de requêtes atteinte, veuillez réessayer plus tard.");
        return;
      }

      if (response.status === 402) {
        toast.error("Crédits épuisés, veuillez contacter le support.");
        return;
      }

      if (!response.ok || !response.body) {
        throw new Error("Échec de la connexion au chat");
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let textBuffer = "";
      let assistantContent = "";
      let streamDone = false;

      setMessages((prev) => [...prev, { role: "assistant", content: "" }]);

      while (!streamDone) {
        const { done, value } = await reader.read();
        if (done) break;

        textBuffer += decoder.decode(value, { stream: true });

        let newlineIndex: number;
        while ((newlineIndex = textBuffer.indexOf("\n")) !== -1) {
          let line = textBuffer.slice(0, newlineIndex);
          textBuffer = textBuffer.slice(newlineIndex + 1);

          if (line.endsWith("\r")) line = line.slice(0, -1);
          if (line.startsWith(":") || line.trim() === "") continue;
          if (!line.startsWith("data: ")) continue;

          const jsonStr = line.slice(6).trim();
          if (jsonStr === "[DONE]") {
            streamDone = true;
            break;
          }

          try {
            const parsed = JSON.parse(jsonStr);
            const content = parsed.choices?.[0]?.delta?.content as string | undefined;

            if (content) {
              assistantContent += content;
              setMessages((prev) => {
                const newMessages = [...prev];
                newMessages[newMessages.length - 1] = {
                  role: "assistant",
                  content: assistantContent,
                };
                return newMessages;
              });
            }
          } catch {
            textBuffer = line + "\n" + textBuffer;
            break;
          }
        }
      }

      if (textBuffer.trim()) {
        for (const raw of textBuffer.split("\n")) {
          if (!raw || raw.startsWith(":") || raw.trim() === "") continue;
          if (!raw.startsWith("data: ")) continue;

          const jsonStr = raw.slice(6).trim();
          if (jsonStr === "[DONE]") continue;

          try {
            const parsed = JSON.parse(jsonStr);
            const content = parsed.choices?.[0]?.delta?.content as string | undefined;
            if (content) {
              assistantContent += content;
              setMessages((prev) => {
                const newMessages = [...prev];
                newMessages[newMessages.length - 1] = {
                  role: "assistant",
                  content: assistantContent,
                };
                return newMessages;
              });
            }
          } catch (parseError) {
            // Ignorer les erreurs de parsing SSE
            console.debug("Parse error:", parseError);
          }
        }
      }

      // Save assistant message
      if (currentConversationId && assistantContent) {
        await saveMessage(currentConversationId, "assistant", assistantContent);
        await loadConversations();
      }
    } catch (error) {
      console.error("Erreur de chat:", error);
      toast.error("Une erreur est survenue lors de la communication avec l'expert.");
      setMessages((prev) => prev.slice(0, -1));
    } finally {
      setIsLoading(false);
    }
  };

  const handleSend = async () => {
    if (!input.trim() || isLoading || !userId) return;

    const userMessage: Message = { role: "user", content: input.trim() };
    setMessages((prev) => [...prev, userMessage]);
    setInput("");
    setIsLoading(true);

    // Create or use existing conversation
    let convId = currentConversationId;
    if (!convId) {
      convId = await createNewConversation(userMessage.content);
      if (!convId) {
        setIsLoading(false);
        return;
      }
      setCurrentConversationId(convId);
    }

    // Save user message
    await saveMessage(convId, "user", userMessage.content);

    await streamChat(userMessage);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleSuggestionClick = (prompt: string) => {
    setInput(prompt);
    // Auto-envoyer le message après un court délai pour que l'utilisateur puisse voir
    setTimeout(() => {
      if (textareaRef.current) {
        textareaRef.current.focus();
      }
    }, 100);
  };

  return (
    <div className="container mx-auto p-4 md:p-8 max-w-7xl flex flex-col mt-10 md:mt-0">
      <div className="flex gap-6">
        {/* Main chat column */}
        <div className="flex-1 flex flex-col min-w-0">
          <ChatHeader
            conversations={conversations}
            currentConversationId={currentConversationId}
            selectedLeadId={selectedLeadId}
            onNewChat={startNewChat}
            onLoadConversation={loadConversation}
            onDeleteConversation={deleteConversation}
            onLeadSelect={setSelectedLeadId}
          />

          <Card className="glass-card border-border/30 overflow-hidden h-[calc(100vh-16rem)] flex flex-col hover-glow">
            <CardContent className="flex-1 flex flex-col p-0 overflow-hidden">
              <ChatMessages
                messages={messages}
                isLoading={isLoading}
                selectedLeadId={selectedLeadId}
              />
              <ChatInput
                onSend={handleSend}
                isLoading={isLoading}
                currentLead={insuranceContext?.currentLead}
                role={(role as UserRole) ?? "mandataire"}
              />
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
};

export default InsuranceExpert;
