import { useState, useCallback, useEffect, useMemo, useRef } from "react";
import { useChat } from "@ai-sdk/react";
import type { UIMessage } from "ai";
import { getSession, onAuthStateChange } from "@/lib/auth";
import { bff } from "@/lib/bff/client";
import { OpenAISSEChatTransport } from "@/lib/services/chatTransport";
import {
  getInsuranceContext,
  serializeContext,
  type InsuranceContext,
} from "@/lib/services/insuranceContext";
import { WELCOME_MESSAGES, type UserRole } from "@/lib/config/expertConfig";

function useAccessToken() {
  const [accessToken, setAccessToken] = useState<string | null>(null);

  useEffect(() => {
    getSession().then((session) => {
      setAccessToken(session?.access_token ?? null);
    });
    const {
      data: { subscription },
    } = onAuthStateChange((_event, session) => {
      setAccessToken(session?.access_token ?? null);
    });
    return () => subscription.unsubscribe();
  }, []);

  return accessToken;
}

export interface Conversation {
  id: string;
  title: string;
  created_at: string;
  updated_at: string;
}

export interface ActionButton {
  label: string;
  icon: string; // lucide icon name
  route: string;
}

interface UseExpertChatOptions {
  userId: string | null;
  role: UserRole | null;
  selectedLeadId: string | null;
}

function getWelcomeMessage(role: UserRole | null): UIMessage {
  const content = WELCOME_MESSAGES[role ?? "mandataire"];
  return {
    id: "welcome",
    role: "assistant",
    parts: [{ type: "text", text: content }],
  };
}

export function useExpertChat({
  userId,
  role,
  selectedLeadId,
}: UseExpertChatOptions) {
  // Session token for authenticated calls
  const accessToken = useAccessToken();
  const accessTokenRef = useRef<string | null>(null);
  accessTokenRef.current = accessToken;

  // Conversation management
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [currentConversationId, setCurrentConversationId] = useState<
    string | null
  >(null);

  // Context
  const [insuranceContext, setInsuranceContext] =
    useState<InsuranceContext | null>(null);
  const [loadingContext, setLoadingContext] = useState(false);

  // Use a ref so onFinish always sees the latest conversation ID
  const conversationIdRef = useRef<string | null>(null);
  conversationIdRef.current = currentConversationId;

  // Build transport with context in the body
  // Headers use a getter so the latest token is always used at send time
  const transport = useMemo(() => {
    const serializedContext = insuranceContext
      ? serializeContext(insuranceContext)
      : undefined;

    return new OpenAISSEChatTransport({
      api: "/api/ai/chat",
      headers: () => {
        const token = accessTokenRef.current;
        return token ? { Authorization: `Bearer ${token}` } : {};
      },
      body: serializedContext ? { context: serializedContext } : {},
    });
  }, [insuranceContext]);

  // AI SDK useChat
  const {
    messages,
    sendMessage,
    status,
    setMessages,
    error,
    stop,
  } = useChat({
    transport,
    onFinish: async (message) => {
      // Save assistant message to Supabase when streaming completes
      // Use ref to get the latest conversation ID (avoids stale closure)
      const convId = conversationIdRef.current;
      if (convId && message.role === "assistant") {
        const text = message.parts
          .filter(
            (p): p is { type: "text"; text: string } => p.type === "text",
          )
          .map((p) => p.text)
          .join("");
        if (text) {
          await saveMessage(convId, "assistant", text);
          await loadConversations();
        }
      }
    },
  });

  const isLoading = status === "streaming" || status === "submitted";

  // --- Conversation CRUD ---

  const loadConversations = useCallback(async () => {
    if (!userId) return;
    const { data, error } = await bff.from("insurance_chat_conversations")
      .select("*")
      .eq("user_id", userId)
      .order("updated_at", { ascending: false });

    if (error) {
      console.error("Error loading conversations:", error);
      return;
    }
    setConversations(data || []);
  }, [userId]);

  const saveMessage = useCallback(
    async (
      conversationId: string,
      messageRole: "user" | "assistant",
      content: string,
    ) => {
      const { error } = await bff.from("insurance_chat_messages")
        .insert({
          conversation_id: conversationId,
          role: messageRole,
          content,
        });
      if (error) {
        console.error("Error saving message:", error);
      }
      // Update conversation timestamp
      await bff.from("insurance_chat_conversations")
        .update({ updated_at: new Date().toISOString() })
        .eq("id", conversationId);
    },
    [],
  );

  const createNewConversation = useCallback(
    async (firstUserMessage: string) => {
      if (!userId) return null;
      const title =
        firstUserMessage.slice(0, 50) +
        (firstUserMessage.length > 50 ? "..." : "");
      const { data, error } = await bff.from("insurance_chat_conversations")
        .insert({ user_id: userId, title }).select("*").single();
      if (error) {
        console.error("Error creating conversation:", error);
        return null;
      }
      await loadConversations();
      return data.id as string;
    },
    [userId, loadConversations],
  );

  const loadConversation = useCallback(
    async (conversationId: string) => {
      const { data, error } = await bff.from("insurance_chat_messages")
        .select("*")
        .eq("conversation_id", conversationId)
        .order("created_at", { ascending: true });

      if (error) {
        console.error("Error loading conversation:", error);
        return;
      }

      const loaded: UIMessage[] = (data || []).map((msg, index) => ({
        id: msg.id || `msg-${index}`,
        role: msg.role as "user" | "assistant",
        parts: [{ type: "text" as const, text: msg.content }],
      }));

      setMessages(loaded);
      setCurrentConversationId(conversationId);
    },
    [setMessages],
  );

  const startNewChat = useCallback(() => {
    setMessages([getWelcomeMessage(role)]);
    setCurrentConversationId(null);
  }, [role, setMessages]);

  const deleteConversation = useCallback(
    async (conversationId: string) => {
      const { error } = await bff.from("insurance_chat_conversations")
        .delete()
        .eq("id", conversationId);

      if (error) {
        console.error("Error deleting conversation:", error);
        return false;
      }

      if (currentConversationId === conversationId) {
        startNewChat();
      }
      await loadConversations();
      return true;
    },
    [currentConversationId, startNewChat, loadConversations],
  );

  // --- Send message ---

  const handleSend = useCallback(
    async (input: string) => {
      if (!input.trim() || isLoading || !userId) return;

      const text = input.trim();

      // Create or use existing conversation
      let convId = currentConversationId;
      if (!convId) {
        convId = await createNewConversation(text);
        if (!convId) return;
        setCurrentConversationId(convId);
      }

      // Save user message to Supabase
      await saveMessage(convId, "user", text);

      // Send via AI SDK
      await sendMessage({ text });
    },
    [
      isLoading,
      userId,
      currentConversationId,
      createNewConversation,
      saveMessage,
      sendMessage,
    ],
  );

  // --- Context loading ---

  const loadInsuranceContext = useCallback(async () => {
    if (!userId) return;
    setLoadingContext(true);
    try {
      const context = await getInsuranceContext(userId, selectedLeadId);
      setInsuranceContext(context);
    } catch (err) {
      console.error("Erreur lors du chargement du contexte:", err);
    } finally {
      setLoadingContext(false);
    }
  }, [userId, selectedLeadId]);

  // Load conversations and context on mount
  useEffect(() => {
    if (userId) {
      loadConversations();
      loadInsuranceContext();
    }
  }, [userId, loadConversations, loadInsuranceContext]);

  // Set initial welcome message
  useEffect(() => {
    if (messages.length === 0 && role) {
      setMessages([getWelcomeMessage(role)]);
    }
  }, [role, messages.length, setMessages]);

  // Compute display messages: include welcome if not already present
  const displayMessages = useMemo(() => {
    if (messages.length === 0) {
      return [getWelcomeMessage(role)];
    }
    return messages;
  }, [messages, role]);

  return {
    // Chat state
    messages: displayMessages,
    isLoading,
    status,
    error,
    stop,

    // Actions
    handleSend,
    startNewChat,

    // Conversation management
    conversations,
    currentConversationId,
    loadConversation,
    deleteConversation,

    // Context
    insuranceContext,
    loadingContext,
  };
}
