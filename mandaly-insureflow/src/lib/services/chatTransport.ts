/**
 * Custom ChatTransport that adapts the current OpenAI SSE edge function
 * to the AI SDK v6 UIMessageChunk protocol.
 *
 * This will be DELETED in Phase B when the edge function is migrated
 * to use ai-sdk's streamText() which natively speaks the AI SDK protocol.
 */
import type { ChatTransport, UIMessage, UIMessageChunk } from "ai";

interface OpenAISSETransportOptions {
  api: string;
  headers?: Record<string, string> | (() => Record<string, string>);
  body?: object;
}

export class OpenAISSEChatTransport implements ChatTransport<UIMessage> {
  private api: string;
  private headersFn: () => Record<string, string>;
  private extraBody: object;

  constructor({ api, headers = {}, body = {} }: OpenAISSETransportOptions) {
    this.api = api;
    this.headersFn =
      typeof headers === "function" ? headers : () => headers;
    this.extraBody = body;
  }

  async sendMessages({
    messages,
    abortSignal,
    body,
  }: {
    trigger: "submit-message" | "regenerate-message";
    chatId: string;
    messageId: string | undefined;
    messages: UIMessage[];
    abortSignal: AbortSignal | undefined;
    body?: object;
    headers?: Record<string, string> | Headers;
    metadata?: unknown;
  }): Promise<ReadableStream<UIMessageChunk>> {
    // Convert UIMessage format to the legacy { role, content } format
    // that the current edge function expects
    const legacyMessages = messages.map((msg) => ({
      role: msg.role as "user" | "assistant",
      content: msg.parts
        .filter((p): p is { type: "text"; text: string } => p.type === "text")
        .map((p) => p.text)
        .join(""),
    }));

    const requestBody = {
      messages: legacyMessages,
      ...this.extraBody,
      ...body,
    };

    const response = await fetch(this.api, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...this.headersFn(),
      },
      body: JSON.stringify(requestBody),
      signal: abortSignal,
    });

    if (response.status === 429) {
      throw new Error("Limite de requêtes atteinte, veuillez réessayer plus tard.");
    }

    if (response.status === 402) {
      throw new Error("Crédits épuisés, veuillez contacter le support.");
    }

    if (!response.ok || !response.body) {
      throw new Error("Échec de la connexion au chat");
    }

    // Transform the OpenAI SSE stream into UIMessageChunk stream
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let textBuffer = "";
    let started = false;
    const textPartId = crypto.randomUUID();

    return new ReadableStream<UIMessageChunk>({
      async pull(controller) {
        try {
          const { done, value } = await reader.read();

          if (done) {
            // Flush remaining buffer
            processBuffer(controller, true);
            if (started) {
              controller.enqueue({ type: "text-end", id: textPartId });
            }
            controller.close();
            return;
          }

          textBuffer += decoder.decode(value, { stream: true });
          processBuffer(controller, false);
        } catch (error) {
          controller.error(error);
        }

        function processBuffer(
          ctrl: ReadableStreamDefaultController<UIMessageChunk>,
          flush: boolean,
        ) {
          let newlineIndex: number;
          while ((newlineIndex = textBuffer.indexOf("\n")) !== -1) {
            let line = textBuffer.slice(0, newlineIndex);
            textBuffer = textBuffer.slice(newlineIndex + 1);

            if (line.endsWith("\r")) line = line.slice(0, -1);
            if (line.startsWith(":") || line.trim() === "") continue;
            if (!line.startsWith("data: ")) continue;

            const jsonStr = line.slice(6).trim();
            if (jsonStr === "[DONE]") {
              if (started) {
                ctrl.enqueue({ type: "text-end", id: textPartId });
                started = false;
              }
              continue;
            }

            try {
              const parsed = JSON.parse(jsonStr);
              const content = parsed.choices?.[0]?.delta?.content as
                | string
                | undefined;

              if (content) {
                if (!started) {
                  ctrl.enqueue({ type: "text-start", id: textPartId });
                  started = true;
                }
                ctrl.enqueue({
                  type: "text-delta",
                  delta: content,
                  id: textPartId,
                });
              }
            } catch {
              // Incomplete JSON — put it back if not flushing
              if (!flush) {
                textBuffer = line + "\n" + textBuffer;
                break;
              }
            }
          }

          // Handle remaining lines on flush
          if (flush && textBuffer.trim()) {
            for (const raw of textBuffer.split("\n")) {
              if (!raw || raw.startsWith(":") || raw.trim() === "") continue;
              if (!raw.startsWith("data: ")) continue;
              const jsonStr = raw.slice(6).trim();
              if (jsonStr === "[DONE]") continue;
              try {
                const parsed = JSON.parse(jsonStr);
                const content = parsed.choices?.[0]?.delta?.content as
                  | string
                  | undefined;
                if (content) {
                  if (!started) {
                    ctrl.enqueue({ type: "text-start", id: textPartId });
                    started = true;
                  }
                  ctrl.enqueue({
                    type: "text-delta",
                    delta: content,
                    id: textPartId,
                  });
                }
              } catch {
                // ignore
              }
            }
            textBuffer = "";
          }
        }
      },
      cancel() {
        reader.cancel();
      },
    });
  }

  async reconnectToStream(): Promise<ReadableStream<UIMessageChunk> | null> {
    return null;
  }
}
