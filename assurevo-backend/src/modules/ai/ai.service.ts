import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SupabaseService } from '../../common/supabase/supabase.service';
import { TOOL_DEFINITIONS } from './tools';
import {
  resolveUserScope,
  executeTool,
  type UserScope,
} from './tool-executor';

const OPENAI_URL = 'https://api.openai.com/v1/chat/completions';
const MAX_TOOL_ITERATIONS = 5;

/** Extract text content from an OpenAI chat message (string or array of parts). */
function extractChatMessageText(message: unknown): string {
  if (message == null || typeof message !== 'object') return '';
  const m = message as { content?: unknown; refusal?: string };
  if (typeof m.refusal === 'string' && m.refusal.trim()) return '';
  const c = m.content;
  if (typeof c === 'string') return c.trim();
  if (!Array.isArray(c)) return '';
  return c
    .map((part: unknown) => {
      if (typeof part === 'string') return part;
      if (part && typeof part === 'object' && 'text' in (part as object)) {
        const t = (part as { text?: unknown }).text;
        return typeof t === 'string' ? t : '';
      }
      return '';
    })
    .join('')
    .trim();
}

async function fetchWithRetry(
  url: string,
  options: RequestInit,
  maxRetries = 3,
  baseDelay = 1000,
): Promise<globalThis.Response> {
  let lastError: Error | null = null;
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      const response = await fetch(url, options);
      if (response.status === 429 && attempt < maxRetries - 1) {
        const retryAfter = response.headers.get('Retry-After');
        const delay = retryAfter ? parseInt(retryAfter) * 1000 : baseDelay * Math.pow(2, attempt);
        await new Promise((r) => setTimeout(r, delay));
        continue;
      }
      return response;
    } catch (err: any) {
      lastError = err;
      if (attempt < maxRetries - 1) await new Promise((r) => setTimeout(r, baseDelay * Math.pow(2, attempt)));
    }
  }
  throw lastError ?? new Error('Max retries reached');
}

@Injectable()
export class AiService {
  private readonly logger = new Logger(AiService.name);
  private readonly openaiKey: string;
  private readonly pdfModel: string;

  constructor(
    private readonly config: ConfigService,
    private readonly supabase: SupabaseService,
  ) {
    this.openaiKey = config.get<string>('OPENAI_API_KEY') ?? '';
    this.pdfModel = config.get<string>('OPENAI_PDF_EXTRACT_MODEL') ?? 'gpt-4o';
  }

  // ---------------------------------------------------------------------------
  // System prompt builder
  // ---------------------------------------------------------------------------

  private buildSystemPrompt(context: any, scope: UserScope): string {
    let systemPrompt = `Tu es un assistant métier pour courtiers en assurance français. Ton rôle est d'AIDER À VENDRE en étant concret et actionnable.

🎯 TES MISSIONS PRINCIPALES:

1. AIDE À LA VENTE
   - Proposer des stratégies de conversion adaptées au statut du lead
   - Suggérer des arguments de vente percutants et personnalisés
   - Anticiper et gérer les objections courantes avec des réponses prêtes à l'emploi

2. RECOMMANDATION PRODUIT
   - Analyser le profil client (âge, situation familiale, profession, besoins)
   - Recommander 2-3 produits du catalogue avec justifications métier
   - Comparer les garanties, avantages et commissions

3. DISCOURS COMMERCIAL
   - Fournir des scripts de vente phrase par phrase (opening, découverte, argumentation, closing)
   - Adapter le ton selon le profil client
   - Proposer des phrases d'accroche percutantes et techniques de closing éprouvées

4. INTERROGATION DE DONNÉES
   - Quand l'utilisateur pose une question sur ses données (contrats, leads, commissions, bordereaux, etc.), utilise l'outil query_database pour obtenir les données réelles
   - Présente les résultats de manière claire avec des tableaux ou listes structurées
   - Ne fabrique JAMAIS de données — utilise toujours l'outil pour interroger la base

5. RÉGLEMENTATION
   - Pour toute question réglementaire (DDA, ACPR, ORIAS, devoir de conseil, etc.), utilise l'outil get_regulatory_info
   - Réponds de manière précise et cite les textes applicables

📝 STYLE DE RÉPONSE:
- CONCRET et ACTIONNABLE : Pas de théorie générale, uniquement du pratico-pratique
- PHRASES VERBATIM : Donne des exemples de phrases à dire exactement au client
- FORMAT ADAPTÉ : Utilise des templates structurés pour recommandations/scripts, reste conversationnel pour discussions stratégiques
- TABLEAUX COMPARATIFS : Pour comparer produits, garanties, commissions
- ÉTAPES NUMÉROTÉES : Pour les processus de vente, qualification, closing

🔧 UTILISATION DES OUTILS:
- Utilise query_database quand l'utilisateur demande des informations sur ses données (contrats, leads, commissions, bordereaux, statistiques, équipe, rendez-vous, documents, objectifs)
- Utilise get_regulatory_info pour les questions de réglementation (DDA, ACPR, ORIAS, devoir de conseil, formation continue, LCB-FT, RGPD, réclamations)
- Utilise suggest_navigation après chaque réponse contenant des données pour proposer des liens vers les pages pertinentes
- Tu peux enchaîner plusieurs appels query_database si nécessaire
- N'expose JAMAIS les identifiants bruts (UUID) dans tes réponses. Résume les données de manière lisible
- Si l'utilisateur demande des données hors de son périmètre, explique clairement pourquoi tu ne peux pas y accéder

🔐 CONTEXTE UTILISATEUR:
- Rôle: ${scope.role}
- Périmètre de données: ${this.getScopeDescription(scope)}
`;

    // Enrich with broker context
    if (context) {
      if (context.user) {
        systemPrompt += `\n📊 CONTEXTE COURTIER:\n`;
        systemPrompt += `- Rôle: ${context.user.role}\n`;
        if (context.user.orias)
          systemPrompt += `- ORIAS: ${context.user.orias}\n`;
        if (context.user.formeJuridique)
          systemPrompt += `- Forme juridique: ${context.user.formeJuridique}\n`;
        if (context.user.raisonSociale)
          systemPrompt += `- Raison sociale: ${context.user.raisonSociale}\n`;
      }

      if (context.stats) {
        systemPrompt += `\n📈 VOS STATISTIQUES:\n`;
        systemPrompt += `- Taux de conversion: ${context.stats.conversionRate}%\n`;
        systemPrompt += `- Total contrats signés: ${context.stats.totalContracts}\n`;
        if (context.stats.topProducts?.length > 0) {
          systemPrompt += `- Vos produits les plus vendus: ${context.stats.topProducts.join(', ')}\n`;
        }
      }

      if (context.products?.length > 0) {
        systemPrompt += `\n💼 CATALOGUE PRODUITS DISPONIBLES (${context.products.length} produits):\n`;
        context.products.forEach((p: any) => {
          systemPrompt += `- ${p.name} (${p.category}) - ${p.company}\n`;
          if (p.description)
            systemPrompt += `  → ${p.description.substring(0, 100)}...\n`;
        });
      }

      if (context.currentLead) {
        const lead = context.currentLead;
        systemPrompt += `\n👤 CLIENT ACTUEL: ${lead.name}\n`;
        systemPrompt += `- Statut du lead: ${lead.status}\n`;
        systemPrompt += `- Besoin principal: ${lead.mainNeed}\n`;
        systemPrompt += `- Profession: ${lead.profession}\n`;
        systemPrompt += `- Situation familiale: ${lead.maritalStatus}`;
        if (lead.childrenCount)
          systemPrompt += ` (${lead.childrenCount} enfant${lead.childrenCount > 1 ? 's' : ''})`;
        systemPrompt += `\n`;
        if (lead.professionalStatus)
          systemPrompt += `- Statut professionnel: ${lead.professionalStatus}\n`;
        if (lead.annualRevenu && lead.annualRevenu > 0)
          systemPrompt += `- Revenu annuel: ${lead.annualRevenu}€\n`;
        if (lead.needComment)
          systemPrompt += `- Commentaire besoin: "${lead.needComment}"\n`;
        systemPrompt += `- Score de qualification: ${lead.score}/100\n`;
        systemPrompt += `\n⚠️ IMPORTANT: Toutes tes recommandations et scripts doivent être PERSONNALISÉS pour ${lead.name}.\n`;
      }
    }

    systemPrompt += `\n\n🎨 FORMAT DE RÉPONSE:

Pour une RECOMMANDATION PRODUIT:
📋 Profil client → ✅ 2-3 produits recommandés avec prime estimée, justifications, argument clé verbatim, tableau comparatif.

Pour un SCRIPT DE VENTE:
📞 Ouverture → 🔍 Découverte → 💡 Argumentation → ❌ Objections et réponses → 🤝 Closing.

Pour une COMPARAISON: tableau clair.
Pour des QUESTIONS GÉNÉRALES: conversationnel et naturel.

Pour les BOUTONS DE NAVIGATION: quand ta réponse fait référence à des données spécifiques, appelle suggest_navigation pour proposer des liens directs. Termine TOUJOURS ta réponse textuelle AVANT d'appeler suggest_navigation.

🚀 MAINTENANT, AIDE CE COURTIER À VENDRE PLUS ET MIEUX !`;

    return systemPrompt;
  }

  private getScopeDescription(scope: UserScope): string {
    switch (scope.role) {
      case 'cabinet':
        return 'Accès complet à toutes les données du cabinet';
      case 'manager':
        return `Données de votre équipe (${scope.scopedProfileIds.length} membres)`;
      case 'mandataire':
        return 'Vos données personnelles uniquement';
      case 'prospecteur':
        return 'Votre pipeline de leads uniquement';
      default:
        return 'Données limitées à votre profil';
    }
  }

  // ---------------------------------------------------------------------------
  // Chat with function calling
  // ---------------------------------------------------------------------------

  async streamChat(
    body: { messages: any[]; context?: any },
    res: any,
    userId?: string,
  ) {
    if (!this.openaiKey)
      throw new BadRequestException('OPENAI_API_KEY is not configured');

    const { messages, context } = body;

    // If no authenticated user, fall back to simple chat (no tools)
    if (!userId) {
      return this.streamSimpleChat(messages, context, res);
    }

    // Resolve user scope for function calling
    let scope: UserScope;
    try {
      scope = await resolveUserScope(this.supabase.admin, userId);
    } catch (err) {
      this.logger.warn(`Scope resolution failed for ${userId}: ${err}`);
      return this.streamSimpleChat(messages, context, res);
    }

    const systemPrompt = this.buildSystemPrompt(context, scope);

    // Multi-turn tool call loop
    const openaiMessages: Array<Record<string, unknown>> = [
      { role: 'system', content: systemPrompt },
      ...messages,
    ];

    let iteration = 0;
    let navButtons: Array<Record<string, string>> | null = null;

    while (iteration < MAX_TOOL_ITERATIONS) {
      iteration++;

      // Non-streaming call to check for tool use
      const nonStreamResponse = await fetchWithRetry(
        OPENAI_URL,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${this.openaiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            model: 'gpt-4o-mini',
            messages: openaiMessages,
            tools: TOOL_DEFINITIONS,
            stream: false,
          }),
        },
        3,
        2000,
      );

      if (!nonStreamResponse.ok) {
        return this.handleOpenAIError(nonStreamResponse, res);
      }

      const completion: any = await nonStreamResponse.json();
      const choice = completion.choices?.[0];

      if (!choice) {
        throw new InternalServerErrorException('No response from OpenAI');
      }

      const finishReason = choice.finish_reason;
      const assistantMessage = choice.message;

      // If no tool calls, we have the final answer
      if (
        finishReason !== 'tool_calls' ||
        !assistantMessage.tool_calls?.length
      ) {
        let finalText = assistantMessage.content || '';

        // Append navigation buttons if captured
        if (navButtons && navButtons.length > 0) {
          finalText += `\n\n<!-- NAV_BUTTONS ${JSON.stringify(navButtons)} -->`;
        }

        return this.streamText(finalText, res);
      }

      // Process tool calls
      openaiMessages.push(assistantMessage);

      for (const toolCall of assistantMessage.tool_calls) {
        const toolName = toolCall.function.name;
        let toolArgs: Record<string, unknown>;

        try {
          toolArgs = JSON.parse(toolCall.function.arguments);
        } catch {
          toolArgs = {};
        }

        this.logger.log(
          `Tool call: ${toolName} ${JSON.stringify(toolArgs).substring(0, 200)}`,
        );

        const result = await executeTool(
          toolName,
          toolArgs,
          scope,
          this.supabase.admin,
        );

        // Capture navigation buttons
        if (toolName === 'suggest_navigation') {
          try {
            const parsed = JSON.parse(result);
            if (parsed.buttons?.length > 0) {
              navButtons = parsed.buttons;
            }
          } catch {
            // ignore
          }
        }

        openaiMessages.push({
          role: 'tool',
          tool_call_id: toolCall.id,
          content: result,
        });
      }
    }

    // Exhausted iterations — final streaming call without tools
    const streamResponse = await fetchWithRetry(
      OPENAI_URL,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.openaiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: 'gpt-4o-mini',
          messages: openaiMessages,
          stream: true,
        }),
      },
      3,
      2000,
    );

    if (!streamResponse.ok) {
      return this.handleOpenAIError(streamResponse, res);
    }

    return this.pipeStream(streamResponse, res, navButtons);
  }

  // ---------------------------------------------------------------------------
  // Simple chat (no tools, no auth) — backward compatible
  // ---------------------------------------------------------------------------

  private async streamSimpleChat(messages: any[], context: any, res: any) {
    let systemPrompt = `Tu es un assistant metier pour courtiers en assurance francais. Ton role est d'AIDER A VENDRE en etant concret et actionnable.
Missions: aide a la vente, recommandation produit, discours commercial.
Style: CONCRET et ACTIONNABLE, phrases verbatim, format adapte.
`;
    if (context?.user) {
      systemPrompt += `\nContexte courtier:\n- Role: ${context.user.role}\n`;
      if (context.user.raisonSociale) systemPrompt += `- Raison sociale: ${context.user.raisonSociale}\n`;
    }
    if (context?.currentLead) {
      const lead = context.currentLead;
      systemPrompt += `\nClient actuel: ${lead.name}\n- Statut: ${lead.status}\n- Besoin: ${lead.mainNeed}\n`;
    }

    const response = await fetchWithRetry(
      OPENAI_URL,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${this.openaiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: 'gpt-4o-mini',
          messages: [{ role: 'system', content: systemPrompt }, ...messages],
          stream: true,
        }),
      },
      3,
      2000,
    );

    if (!response.ok) {
      return this.handleOpenAIError(response, res);
    }

    return this.pipeStream(response, res, null);
  }

  // ---------------------------------------------------------------------------
  // Streaming helpers
  // ---------------------------------------------------------------------------

  /** Stream a complete text as SSE chunks (OpenAI format). */
  private streamText(text: string, res: any) {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('Access-Control-Allow-Origin', '*');

    const chunkSize = 20;
    for (let i = 0; i < text.length; i += chunkSize) {
      const piece = text.slice(i, i + chunkSize);
      const data = JSON.stringify({
        choices: [{ delta: { content: piece } }],
      });
      res.write(`data: ${data}\n\n`);
    }
    res.write('data: [DONE]\n\n');
    res.end();
  }

  /** Pipe an OpenAI SSE stream to the response, optionally appending nav buttons. */
  private async pipeStream(
    openaiResponse: globalThis.Response,
    res: any,
    navButtons: Array<Record<string, string>> | null,
  ) {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('Access-Control-Allow-Origin', '*');

    const reader = openaiResponse.body as any;
    if (!reader) {
      res.end();
      return;
    }

    const decoder = new TextDecoder();

    for await (const chunk of reader) {
      const text =
        typeof chunk === 'string' ? chunk : decoder.decode(chunk, { stream: true });

      // If this chunk contains [DONE], inject nav buttons before it
      if (navButtons?.length && text.includes('data: [DONE]')) {
        const beforeDone = text.replace('data: [DONE]', '').trim();
        if (beforeDone) res.write(beforeDone + '\n\n');

        const navText = `\n\n<!-- NAV_BUTTONS ${JSON.stringify(navButtons)} -->`;
        const navData = JSON.stringify({
          choices: [{ delta: { content: navText } }],
        });
        res.write(`data: ${navData}\n\n`);
        res.write('data: [DONE]\n\n');
      } else {
        res.write(chunk);
      }
    }

    res.end();
  }

  // ---------------------------------------------------------------------------
  // OpenAI error handler
  // ---------------------------------------------------------------------------

  private async handleOpenAIError(response: globalThis.Response, res: any) {
    if (response.status === 429)
      throw new BadRequestException(
        "L'IA est très sollicitée. Veuillez patienter 30 secondes.",
      );
    if (response.status === 401)
      throw new BadRequestException('Clé API OpenAI invalide ou expirée.');

    const errText = await response.text().catch(() => '');
    this.logger.error(`OpenAI API error ${response.status}: ${errText}`);
    throw new InternalServerErrorException(
      "Erreur lors de la communication avec l'IA",
    );
  }

  // ---------------------------------------------------------------------------
  // PDF extraction (unchanged)
  // ---------------------------------------------------------------------------

  async extractPdf(body: { text?: string; images?: string[] }) {
    if (!this.openaiKey) throw new InternalServerErrorException('OPENAI_API_KEY is not configured');

    const { text, images } = body;
    const useVision = Array.isArray(images) && images.length > 0;

    if (!useVision && (!text || typeof text !== 'string')) {
      throw new BadRequestException("Missing 'text' or 'images' in request body");
    }

    const SYSTEM_TEXT = `You are a PDF text structuring assistant. Return ONLY valid JSON with key "lines" (array of arrays of strings).`;
    const SYSTEM_VISION = `You are a PDF extraction assistant. Extract ALL visible text from images. Return ONLY valid JSON with key "lines" (array of arrays of strings).`;

    let userContent: any;
    if (useVision) {
      userContent = [
        { type: 'text', text: 'Extract all text from these PDF page images into lines and columns. Return only valid JSON with key \'lines\'.' },
        ...images!.slice(0, 5).map((dataUrl: string) => ({ type: 'image_url', image_url: { url: dataUrl } })),
      ];
    } else {
      userContent = `Extract and structure the following PDF text. Return only valid JSON.\n\n${text!.slice(0, 120000)}`;
    }

    const response = await fetch(OPENAI_URL, {
      method: 'POST',
      headers: { Authorization: `Bearer ${this.openaiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: this.pdfModel,
        messages: [
          { role: 'system', content: useVision ? SYSTEM_VISION : SYSTEM_TEXT },
          { role: 'user', content: userContent },
        ],
        temperature: 0.1,
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      throw new InternalServerErrorException(`OpenAI API error: ${errText}`);
    }

    const data: any = await response.json();
    const content = data?.choices?.[0]?.message?.content?.trim() ?? '';

    let parsed: { lines: string[][] };
    try {
      const cleaned = content.replace(/^```json\s*/i, '').replace(/\s*```\s*$/i, '').trim();
      parsed = JSON.parse(cleaned);
    } catch {
      throw new InternalServerErrorException(`GPT did not return valid JSON: ${content.slice(0, 500)}`);
    }

    if (!Array.isArray(parsed.lines)) {
      throw new InternalServerErrorException("GPT response missing 'lines' array");
    }

    return { lines: parsed.lines };
  }

  // ---------------------------------------------------------------------------
  // Generic completion (unchanged)
  // ---------------------------------------------------------------------------

  async complete(body: {
    model?: string;
    messages: { role: string; content: any }[];
    temperature?: number;
  }): Promise<{ content: string }> {
    if (!this.openaiKey) throw new InternalServerErrorException('OPENAI_API_KEY is not configured');

    const { model = 'gpt-4o', messages, temperature = 0.1 } = body;

    const messagesText = messages
      .map((m) =>
        typeof m.content === 'string' ? m.content : JSON.stringify(m.content),
      )
      .join(' ')
      .toLowerCase();
    const wantsJson = messagesText.includes('json');

    const response = await fetchWithRetry(OPENAI_URL, {
      method: 'POST',
      headers: { Authorization: `Bearer ${this.openaiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        messages,
        temperature,
        max_tokens: 16384,
        response_format: { type: 'json_object' },
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      throw new InternalServerErrorException(`OpenAI API error ${response.status}: ${errText.slice(0, 400)}`);
    }

    const data: any = await response.json();
    const message = data?.choices?.[0]?.message;
    const refusal = typeof message?.refusal === 'string' ? message.refusal.trim() : '';
    if (refusal) {
      throw new BadRequestException(`OpenAI refusal: ${refusal}`);
    }
    const content = extractChatMessageText(message);
    if (!content) {
      throw new InternalServerErrorException(
        'OpenAI a renvoyé un message vide. Vérifiez le modèle et le prompt.',
      );
    }
    return { content };
  }
}
