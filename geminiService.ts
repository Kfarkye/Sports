/**
 * Enhanced Gemini AI Service
 * Production-grade with circuit breaker, retry, caching, structured output validation
 */

import { GoogleGenAI, Chat, Type, Schema, GenerateContentResponse } from "@google/genai";
import { Match, MatchStatus, MatchIntelligence, VenueGuide, TeamNews } from "../types";
import { supabase, isSupabaseConfigured } from "../lib/supabase";
import {
  CircuitBreaker,
  Cache,
  RateLimiter,
  withRetry,
  withTimeout,
  logger,
} from '../lib/resilience';

// ============================================================================
// CONFIGURATION
// ============================================================================

interface GeminiServiceConfig {
  model: string;
  maxOutputTokens: number;
  requestTimeoutMs: number;
  cacheTtlMs: number;
  rateLimitPerMinute: number;
}

const DEFAULT_CONFIG: GeminiServiceConfig = {
  model: 'gemini-2.5-flash',
  maxOutputTokens: 2048,
  requestTimeoutMs: 30000,
  cacheTtlMs: 10 * 60 * 1000, // 10 minutes
  rateLimitPerMinute: 15,
};

// ============================================================================
// TYPES
// ============================================================================

interface GeminiServiceStats {
  edgeFunctionCalls: number;
  clientCalls: number;
  cacheHits: number;
  failures: number;
  circuitState: string;
}

// ============================================================================
// API KEY ACCESSOR
// ============================================================================

const getApiKey = (): string | undefined => {
  // Try process.env
  try {
    if (typeof process !== 'undefined' && process.env && process.env.API_KEY) {
      return process.env.API_KEY;
    }
  } catch {}

  // Try import.meta.env (Vite)
  try {
    // @ts-ignore
    if (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.VITE_GEMINI_API_KEY) {
      // @ts-ignore
      return import.meta.env.VITE_GEMINI_API_KEY;
    }
    // @ts-ignore
    if (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.API_KEY) {
      // @ts-ignore
      return import.meta.env.API_KEY;
    }
  } catch {}

  return undefined;
};

// ============================================================================
// SERVICE CLASS
// ============================================================================

export class GeminiService {
  private readonly config: GeminiServiceConfig;
  private readonly cache: Cache<MatchIntelligence>;
  private readonly venueCache: Cache<VenueGuide>;
  private readonly newsCache: Cache<TeamNews>;
  private readonly circuitBreaker: CircuitBreaker;
  private readonly rateLimiter: RateLimiter;
  private ai: GoogleGenAI | null = null;
  private stats: GeminiServiceStats = {
    edgeFunctionCalls: 0,
    clientCalls: 0,
    cacheHits: 0,
    failures: 0,
    circuitState: 'CLOSED',
  };

  private static instance: GeminiService | null = null;

  static getInstance(config?: Partial<GeminiServiceConfig>): GeminiService {
    if (!GeminiService.instance) {
      GeminiService.instance = new GeminiService(config);
    }
    return GeminiService.instance;
  }

  private constructor(config: Partial<GeminiServiceConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };

    this.cache = new Cache<MatchIntelligence>(50, this.config.cacheTtlMs);
    this.venueCache = new Cache<VenueGuide>(20, 30 * 60 * 1000); // 30 min
    this.newsCache = new Cache<TeamNews>(30, 5 * 60 * 1000); // 5 min

    this.circuitBreaker = new CircuitBreaker('Gemini', {
      failureThreshold: 3,
      resetTimeoutMs: 60000,
      halfOpenMaxAttempts: 2,
    });

    this.rateLimiter = new RateLimiter({
      maxRequests: this.config.rateLimitPerMinute,
      windowMs: 60000,
    });

    // Initialize AI client if key available
    const apiKey = getApiKey();
    if (apiKey) {
      this.ai = new GoogleGenAI({ apiKey });
    }

    logger.info('GeminiService', 'Initialized', {
      hasApiKey: !!apiKey,
      hasSupabase: isSupabaseConfigured(),
    });
  }

  // ============================================================================
  // MATCH ANALYSIS
  // ============================================================================

  async generateMatchAnalysis(match: Match): Promise<MatchIntelligence | null> {
    const cacheKey = `analysis:${match.id}:${match.status}:${match.homeScore}-${match.awayScore}`;

    // Check cache
    const cached = this.cache.get(cacheKey);
    if (cached) {
      this.stats.cacheHits++;
      logger.debug('GeminiService', `Cache hit for match ${match.id}`);
      return cached;
    }

    // Try Edge Function first (secrets are server-side)
    if (isSupabaseConfigured()) {
      try {
        const result = await this.callEdgeFunction(match);
        if (result) {
          this.cache.set(cacheKey, result);
          return result;
        }
      } catch (error) {
        logger.warn('GeminiService', 'Edge function failed, falling back to client', {
          error: error instanceof Error ? error.message : String(error),
        });
      }
    }

    // Fallback to client-side
    return this.generateAnalysisClient(match, cacheKey);
  }

  private async callEdgeFunction(match: Match): Promise<MatchIntelligence | null> {
    this.stats.edgeFunctionCalls++;

    const result = await withTimeout(
      withRetry(
        async () => {
          const { data, error } = await supabase.functions.invoke('analyze-match', {
            body: { match },
          });

          if (error) {
            throw new Error(error.message || 'Edge function error');
          }

          if (data?.error) {
            throw new Error(data.error);
          }

          return data as MatchIntelligence;
        },
        { maxAttempts: 2, baseDelayMs: 1000 },
        'analyzeMatchEdge'
      ),
      this.config.requestTimeoutMs,
      'analyzeMatchEdge'
    );

    logger.info('GeminiService', `Edge function analysis complete for ${match.id}`);
    return result;
  }

  private async generateAnalysisClient(
    match: Match,
    cacheKey: string
  ): Promise<MatchIntelligence | null> {
    if (!this.ai) {
      logger.warn('GeminiService', 'No API key configured for client-side analysis');
      return null;
    }

    this.stats.clientCalls++;

    try {
      return await this.circuitBreaker.execute(async () => {
        await this.rateLimiter.acquire();

        const matchContext = this.buildMatchContext(match);
        const responseSchema = this.getAnalysisSchema();

        const prompt = `
          Act as an elite sports handicapper.
          Analyze the match data to find the "Sharp" angle.
          
          Directives:
          1. Be Insightful: Don't state the obvious. Find the discrepancy between the score/stats and the odds.
          2. Be Concise: Cut the fluff. Every word must add value.
          3. Focus on leverage: Where is the market wrong? Is the favorite sleeping? Is the underdog live?
          
          ${matchContext}
        `;

        const response = await withTimeout(
          this.ai!.models.generateContent({
            model: this.config.model,
            contents: prompt,
            config: {
              responseMimeType: "application/json",
              responseSchema,
            },
          }),
          this.config.requestTimeoutMs,
          'geminiGenerate'
        ) as GenerateContentResponse;

        if (!response.text) {
          throw new Error('Empty response from Gemini');
        }

        const result = this.parseAndValidateAnalysis(response.text);
        this.cache.set(cacheKey, result);

        logger.info('GeminiService', `Client analysis complete for ${match.id}`);
        return result;
      });
    } catch (error) {
      this.stats.failures++;
      logger.error('GeminiService', `Analysis failed for ${match.id}`, {
        error: error instanceof Error ? error.message : String(error),
      });
      return null;
    }
  }

  private buildMatchContext(match: Match): string {
    const statusInfo = match.status === MatchStatus.LIVE
      ? `(Minute: ${match.minute}')`
      : '';

    return `
      Match: ${match.homeTeam.name} vs ${match.awayTeam.name}
      Sport: ${match.sport}
      League: ${match.leagueId}
      Status: ${match.status} ${statusInfo}
      Score: ${match.homeTeam.name} ${match.homeScore} - ${match.awayScore} ${match.awayTeam.name}
      
      Odds:
      Home: ${match.odds.homeWin} (Spread: ${match.odds.homeSpread || 'N/A'})
      Away: ${match.odds.awayWin} (Spread: ${match.odds.awaySpread || 'N/A'})
      Total: ${match.odds.over || 'N/A'}
      
      Key Stats:
      Possession: ${match.stats?.possession ? `${match.stats.possession[0]}% vs ${match.stats.possession[1]}%` : 'N/A'}
      xG (Expected Goals): ${match.stats?.xg ? `${match.stats.xg[0]} vs ${match.stats.xg[1]}` : 'N/A'}
      
      Events:
      ${match.events.length > 0
        ? match.events.map(e =>
            `${e.time}': ${e.type.toUpperCase()} - ${e.teamId === match.homeTeam.id ? match.homeTeam.name : match.awayTeam.name} (${e.playerId})`
          ).join('\n')
        : 'No major events yet.'}
    `;
  }

  private getAnalysisSchema(): Schema {
    return {
      type: Type.OBJECT,
      properties: {
        summary: {
          type: Type.STRING,
          description: "A single, razor-sharp sentence defining the reality of this match. No fluff.",
        },
        tacticalAnalysis: {
          type: Type.STRING,
          description: "Concise breakdown. Connect stats (xG, momentum) directly to betting value. Max 3 sentences.",
        },
        keyPlayers: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              name: { type: Type.STRING },
              insight: {
                type: Type.STRING,
                description: "One specific, data-backed observation explaining their impact.",
              },
            },
          },
        },
        prediction: {
          type: Type.OBJECT,
          properties: {
            winner: { type: Type.STRING, description: "Projected winner" },
            confidenceScore: { type: Type.NUMBER, description: "0-100" },
            reasoning: {
              type: Type.STRING,
              description: "The single most compelling reason for this pick. Under 20 words.",
            },
          },
        },
      },
      required: ["summary", "tacticalAnalysis", "keyPlayers", "prediction"],
    };
  }

  private parseAndValidateAnalysis(text: string): MatchIntelligence {
    const parsed = JSON.parse(text);

    // Validate required fields
    if (!parsed.summary || typeof parsed.summary !== 'string') {
      throw new Error('Invalid analysis: missing summary');
    }
    if (!parsed.tacticalAnalysis || typeof parsed.tacticalAnalysis !== 'string') {
      throw new Error('Invalid analysis: missing tacticalAnalysis');
    }
    if (!Array.isArray(parsed.keyPlayers)) {
      parsed.keyPlayers = [];
    }
    if (!parsed.prediction) {
      parsed.prediction = { winner: 'Unknown', confidenceScore: 0, reasoning: 'Analysis incomplete' };
    }

    // Normalize confidence score to 0-100
    if (parsed.prediction.confidenceScore > 1 && parsed.prediction.confidenceScore <= 100) {
      // Already in 0-100 range
    } else if (parsed.prediction.confidenceScore <= 1) {
      parsed.prediction.confidenceScore = Math.round(parsed.prediction.confidenceScore * 100);
    }

    return parsed as MatchIntelligence;
  }

  // ============================================================================
  // GROUNDING FEATURES
  // ============================================================================

  async fetchStadiumGuide(stadiumName: string, locationContext?: string): Promise<VenueGuide | null> {
    const cacheKey = `venue:${stadiumName}:${locationContext || 'default'}`;

    const cached = this.venueCache.get(cacheKey);
    if (cached) {
      this.stats.cacheHits++;
      return cached;
    }

    if (!this.ai) {
      return null;
    }

    try {
      await this.rateLimiter.acquire();

      const prompt = `Tell me about the ${stadiumName} in ${locationContext || ''}.
        Give me the "insider" vibe—is it a library or a fortress?
        List 3 top-rated spots nearby where the real fans go.`;

      const response = await withTimeout(
        this.ai.models.generateContent({
          model: this.config.model,
          contents: prompt,
          config: {
            tools: [{ googleMaps: {} }],
          },
        }),
        this.config.requestTimeoutMs,
        'stadiumGuide'
      ) as GenerateContentResponse;

      const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
      const sources = chunks
        .filter((c: any) => c.web?.uri || c.web?.title)
        .map((c: any) => ({
          title: c.web?.title || "Google Maps Link",
          uri: c.web?.uri || "",
        }));

      const result: VenueGuide = {
        text: response.text || "No venue information available.",
        sources,
      };

      this.venueCache.set(cacheKey, result);
      return result;
    } catch (error) {
      logger.error('GeminiService', 'Stadium guide failed', {
        stadium: stadiumName,
        error: error instanceof Error ? error.message : String(error),
      });
      return null;
    }
  }

  async fetchTeamNews(homeTeam: string, awayTeam: string): Promise<TeamNews | null> {
    const cacheKey = `news:${homeTeam}:${awayTeam}`;

    const cached = this.newsCache.get(cacheKey);
    if (cached) {
      this.stats.cacheHits++;
      return cached;
    }

    if (!this.ai) {
      return null;
    }

    try {
      await this.rateLimiter.acquire();

      const prompt = `Find the latest news, injuries, and lineup drama for ${homeTeam} vs ${awayTeam}.
        Focus on what actually matters for the betting line.`;

      const response = await withTimeout(
        this.ai.models.generateContent({
          model: this.config.model,
          contents: prompt,
          config: {
            tools: [{ googleSearch: {} }],
          },
        }),
        this.config.requestTimeoutMs,
        'teamNews'
      ) as GenerateContentResponse;

      const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
      const sources = chunks
        .filter((c: any) => c.web?.uri && c.web?.title)
        .map((c: any) => ({
          title: c.web.title,
          uri: c.web.uri,
        }));

      const result: TeamNews = {
        text: response.text || "No recent news available.",
        sources,
      };

      this.newsCache.set(cacheKey, result);
      return result;
    } catch (error) {
      logger.error('GeminiService', 'Team news failed', {
        teams: `${homeTeam} vs ${awayTeam}`,
        error: error instanceof Error ? error.message : String(error),
      });
      return null;
    }
  }

  // ============================================================================
  // CHAT SESSION
  // ============================================================================

  createChatSession(context: string): Chat | null {
    if (!this.ai) {
      return null;
    }

    return this.ai.chats.create({
      model: this.config.model,
      config: {
        systemInstruction: `You are SharpEdge AI, a professional sports bettor.
          
          Style:
          - Insightful & Concise. High signal, low noise.
          - Use analogies sparingly but effectively, keep it brief.
          - Focus on: Line value, public vs. sharp money, xG regression, situational spots.
          - Tone: Confident, fast-paced, authoritative.
          - Never waffle. Pick a side or identify the trap.
          
          Context: ${context}.`,
      },
    });
  }

  async sendChatMessage(chat: Chat, message: string): Promise<string> {
    try {
      await this.rateLimiter.acquire();

      const result = await withTimeout(
        chat.sendMessage({ message }),
        this.config.requestTimeoutMs,
        'chatMessage'
      ) as GenerateContentResponse;

      return result.text || "No response received.";
    } catch (error) {
      logger.error('GeminiService', 'Chat message failed', {
        error: error instanceof Error ? error.message : String(error),
      });
      return "Look, the satellite feed is down. I can't analyze this right now. Try again in a second.";
    }
  }

  // ============================================================================
  // MONITORING & CONTROL
  // ============================================================================

  getStats(): GeminiServiceStats {
    return {
      ...this.stats,
      circuitState: this.circuitBreaker.getState(),
    };
  }

  clearCaches(): void {
    this.cache.clear();
    this.venueCache.clear();
    this.newsCache.clear();
    logger.info('GeminiService', 'All caches cleared');
  }

  resetCircuitBreaker(): void {
    this.circuitBreaker.reset();
    this.stats.failures = 0;
  }

  getHealthStatus(): { healthy: boolean; details: Record<string, unknown> } {
    const circuitState = this.circuitBreaker.getState();
    const healthy = circuitState !== 'OPEN' && (!!this.ai || isSupabaseConfigured());

    return {
      healthy,
      details: {
        circuitState,
        hasApiKey: !!this.ai,
        hasSupabase: isSupabaseConfigured(),
        analysisCache: this.cache.getStats(),
        rateLimitTokens: this.rateLimiter.getAvailableTokens(),
        ...this.stats,
      },
    };
  }
}

// ============================================================================
// EXPORTS
// ============================================================================

// Singleton instance
export const geminiService = GeminiService.getInstance();

// Legacy function exports for drop-in replacement
export const generateMatchAnalysis = (match: Match) =>
  geminiService.generateMatchAnalysis(match);

export const fetchStadiumGuide = (stadiumName: string, locationContext?: string) =>
  geminiService.fetchStadiumGuide(stadiumName, locationContext);

export const fetchTeamNews = (homeTeam: string, awayTeam: string) =>
  geminiService.fetchTeamNews(homeTeam, awayTeam);

export const createChatSession = (context: string) =>
  geminiService.createChatSession(context);

export const sendChatMessage = (chat: Chat, message: string) =>
  geminiService.sendChatMessage(chat, message);