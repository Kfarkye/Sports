/**
 * Enhanced Odds API Service
 * Production-grade with circuit breaker, retry, rate limiting, caching
 */

import { Match, MatchOdds } from '../types';
import {
  CircuitBreaker,
  Cache,
  RateLimiter,
  RequestQueue,
  withRetry,
  withTimeout,
  resilientFetch,
  logger,
} from '../lib/resilience';

// ============================================================================
// CONFIGURATION
// ============================================================================

interface OddsServiceConfig {
  apiKey: string;
  baseUrl: string;
  cacheTtlMs: number;
  requestTimeoutMs: number;
  maxConcurrentRequests: number;
  rateLimitPerMinute: number;
}

const DEFAULT_CONFIG: OddsServiceConfig = {
  // @ts-ignore
  apiKey: import.meta.env?.VITE_ODDS_API_KEY || '0e8fada7d6991609b61646b39e36c699',
  baseUrl: 'https://api.the-odds-api.com/v4/sports',
  cacheTtlMs: 15 * 60 * 1000, // 15 minutes
  requestTimeoutMs: 10000,
  maxConcurrentRequests: 2,
  rateLimitPerMinute: 8, // Conservative for 500 req/month free tier
};

// ============================================================================
// TYPES
// ============================================================================

interface OddsApiEvent {
  id: string;
  sport_key: string;
  commence_time: string;
  home_team: string;
  away_team: string;
  bookmakers: OddsApiBookmaker[];
}

interface OddsApiBookmaker {
  key: string;
  title: string;
  last_update: string;
  markets: OddsApiMarket[];
}

interface OddsApiMarket {
  key: 'h2h' | 'spreads' | 'totals';
  outcomes: OddsApiOutcome[];
}

interface OddsApiOutcome {
  name: string;
  price: number;
  point?: number;
}

interface CachedOddsData {
  events: OddsApiEvent[];
  fetchedAt: number;
  remainingRequests?: number;
}

interface OddsServiceStats {
  cacheHits: number;
  cacheMisses: number;
  apiCalls: number;
  failures: number;
  circuitState: string;
}

// ============================================================================
// SERVICE CLASS
// ============================================================================

export class OddsService {
  private readonly config: OddsServiceConfig;
  private readonly cache: Cache<CachedOddsData>;
  private readonly circuitBreaker: CircuitBreaker;
  private readonly requestQueue: RequestQueue;
  private readonly rateLimiter: RateLimiter;
  private stats: OddsServiceStats = {
    cacheHits: 0,
    cacheMisses: 0,
    apiCalls: 0,
    failures: 0,
    circuitState: 'CLOSED',
  };

  private static instance: OddsService | null = null;

  static getInstance(config?: Partial<OddsServiceConfig>): OddsService {
    if (!OddsService.instance) {
      OddsService.instance = new OddsService(config);
    }
    return OddsService.instance;
  }

  private constructor(config: Partial<OddsServiceConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };

    this.cache = new Cache<CachedOddsData>(50, this.config.cacheTtlMs);

    this.circuitBreaker = new CircuitBreaker('OddsAPI', {
      failureThreshold: 3,
      resetTimeoutMs: 60000, // 1 minute
      halfOpenMaxAttempts: 2,
    });

    this.rateLimiter = new RateLimiter({
      maxRequests: this.config.rateLimitPerMinute,
      windowMs: 60000,
    });

    this.requestQueue = new RequestQueue(
      this.config.maxConcurrentRequests,
      { maxRequests: this.config.rateLimitPerMinute, windowMs: 60000 }
    );

    logger.info('OddsService', 'Initialized', {
      cacheTtl: this.config.cacheTtlMs,
      rateLimit: this.config.rateLimitPerMinute,
    });
  }

  // ============================================================================
  // CORE API
  // ============================================================================

  async fetchOddsForSport(sportKey: string): Promise<OddsApiEvent[]> {
    const cacheKey = `odds:${sportKey}`;

    // Check cache first
    const cached = this.cache.get(cacheKey);
    if (cached) {
      this.stats.cacheHits++;
      logger.debug('OddsService', `Cache hit for ${sportKey}`, {
        eventCount: cached.events.length,
        age: Date.now() - cached.fetchedAt,
      });
      return cached.events;
    }

    this.stats.cacheMisses++;

    // Queue the request
    return this.requestQueue.enqueue(async () => {
      try {
        const events = await this.executeOddsFetch(sportKey);

        this.cache.set(cacheKey, {
          events,
          fetchedAt: Date.now(),
        });

        return events;
      } catch (error) {
        this.stats.failures++;
        logger.error('OddsService', `Failed to fetch odds for ${sportKey}`, {
          error: error instanceof Error ? error.message : String(error),
        });
        
        // Return empty array on failure (graceful degradation)
        return [];
      }
    });
  }

  private async executeOddsFetch(sportKey: string): Promise<OddsApiEvent[]> {
    const url = `${this.config.baseUrl}/${sportKey}/odds/?` +
      `apiKey=${this.config.apiKey}&` +
      `regions=us&` +
      `markets=h2h,spreads,totals&` +
      `oddsFormat=american`;

    this.stats.apiCalls++;

    return this.circuitBreaker.execute(async () => {
      // Wait for rate limiter
      await this.rateLimiter.acquire();

      const response = await resilientFetch(url, {}, {
        timeoutMs: this.config.requestTimeoutMs,
        retry: {
          maxAttempts: 2,
          baseDelayMs: 2000,
        },
      });

      // Track remaining requests from API headers
      const remaining = response.headers.get('x-requests-remaining');
      if (remaining) {
        logger.info('OddsService', `API requests remaining: ${remaining}`);
      }

      const data = await response.json();

      // Validate response structure
      if (!Array.isArray(data)) {
        throw new Error('Invalid API response: expected array');
      }

      logger.info('OddsService', `Fetched ${data.length} events for ${sportKey}`);
      return data as OddsApiEvent[];
    });
  }

  // ============================================================================
  // MERGE ODDS INTO MATCHES
  // ============================================================================

  async mergeOddsIntoMatches(matches: Match[], leagueKeys: string[]): Promise<Match[]> {
    if (matches.length === 0 || leagueKeys.length === 0) {
      return matches;
    }

    const startTime = Date.now();
    logger.info('OddsService', 'Merging odds into matches', {
      matchCount: matches.length,
      leagueCount: leagueKeys.length,
    });

    // Fetch odds for all leagues in parallel
    const oddsResults = await Promise.allSettled(
      leagueKeys.map(key => this.fetchOddsForSport(key))
    );

    // Collect successful results
    const allOddsEvents: OddsApiEvent[] = [];
    for (const result of oddsResults) {
      if (result.status === 'fulfilled') {
        allOddsEvents.push(...result.value);
      }
    }

    if (allOddsEvents.length === 0) {
      logger.warn('OddsService', 'No odds data available for any league');
      return matches;
    }

    // Build lookup map for faster matching
    const oddsMap = this.buildOddsLookupMap(allOddsEvents);

    // Merge odds into matches
    const enrichedMatches = matches.map(match => {
      const oddsEvent = this.findMatchingOddsEvent(match, oddsMap, allOddsEvents);
      
      if (oddsEvent) {
        const newOdds = this.extractOddsFromEvent(oddsEvent, match);
        return { ...match, odds: newOdds };
      }

      return match;
    });

    const duration = Date.now() - startTime;
    const matchedCount = enrichedMatches.filter(m => m.odds.provider && m.odds.provider !== '-').length;

    logger.info('OddsService', 'Odds merge complete', {
      duration,
      matched: matchedCount,
      total: matches.length,
    });

    return enrichedMatches;
  }

  private buildOddsLookupMap(events: OddsApiEvent[]): Map<string, OddsApiEvent[]> {
    const map = new Map<string, OddsApiEvent[]>();

    for (const event of events) {
      const homeNorm = this.normalizeName(event.home_team);
      const awayNorm = this.normalizeName(event.away_team);
      const key = `${homeNorm}:${awayNorm}`;

      if (!map.has(key)) {
        map.set(key, []);
      }
      map.get(key)!.push(event);
    }

    return map;
  }

  private findMatchingOddsEvent(
    match: Match,
    oddsMap: Map<string, OddsApiEvent[]>,
    allEvents: OddsApiEvent[]
  ): OddsApiEvent | null {
    const matchTime = new Date(match.startTime).getTime();
    const homeNorm = this.normalizeName(match.homeTeam.name);
    const awayNorm = this.normalizeName(match.awayTeam.name);

    // Try direct lookup first
    const directKey = `${homeNorm}:${awayNorm}`;
    const directMatches = oddsMap.get(directKey);

    if (directMatches) {
      for (const event of directMatches) {
        const evTime = new Date(event.commence_time).getTime();
        if (Math.abs(matchTime - evTime) < 24 * 60 * 60 * 1000) {
          return event;
        }
      }
    }

    // Fallback to fuzzy matching
    for (const event of allEvents) {
      const evTime = new Date(event.commence_time).getTime();
      if (Math.abs(matchTime - evTime) > 24 * 60 * 60 * 1000) continue;

      const evHome = this.normalizeName(event.home_team);
      const evAway = this.normalizeName(event.away_team);

      const homeMatch = evHome.includes(homeNorm) || homeNorm.includes(evHome);
      const awayMatch = evAway.includes(awayNorm) || awayNorm.includes(evAway);

      if (homeMatch && awayMatch) {
        return event;
      }
    }

    return null;
  }

  private extractOddsFromEvent(event: OddsApiEvent, match: Match): MatchOdds {
    const preferredBooks = ['draftkings', 'fanduel', 'betmgm', 'bovada', 'pinnacle'];
    const bookmaker = event.bookmakers.find(b => preferredBooks.includes(b.key)) 
      || event.bookmakers[0];

    if (!bookmaker) {
      return this.createEmptyOdds();
    }

    const odds: MatchOdds = {
      provider: bookmaker.title,
      homeWin: '-',
      awayWin: '-',
      draw: '-',
      homeSpread: '-',
      awaySpread: '-',
      over: '-',
      under: '-',
    };

    const homeNorm = this.normalizeName(match.homeTeam.name);
    const awayNorm = this.normalizeName(match.awayTeam.name);

    // Parse H2H (Moneyline)
    const h2h = bookmaker.markets.find(m => m.key === 'h2h');
    if (h2h) {
      for (const outcome of h2h.outcomes) {
        const outcomeNorm = this.normalizeName(outcome.name);
        if (outcomeNorm.includes(homeNorm) || homeNorm.includes(outcomeNorm)) {
          odds.homeWin = this.formatPrice(outcome.price);
        } else if (outcomeNorm.includes(awayNorm) || awayNorm.includes(outcomeNorm)) {
          odds.awayWin = this.formatPrice(outcome.price);
        } else if (outcomeNorm.includes('draw')) {
          odds.draw = this.formatPrice(outcome.price);
        }
      }
    }

    // Parse Spreads
    const spreads = bookmaker.markets.find(m => m.key === 'spreads');
    if (spreads) {
      for (const outcome of spreads.outcomes) {
        const outcomeNorm = this.normalizeName(outcome.name);
        if (outcomeNorm.includes(homeNorm) || homeNorm.includes(outcomeNorm)) {
          odds.homeSpread = this.formatPointPrice(outcome.point, outcome.price);
        } else if (outcomeNorm.includes(awayNorm) || awayNorm.includes(outcomeNorm)) {
          odds.awaySpread = this.formatPointPrice(outcome.point, outcome.price);
        }
      }
    }

    // Parse Totals
    const totals = bookmaker.markets.find(m => m.key === 'totals');
    if (totals) {
      for (const outcome of totals.outcomes) {
        const name = outcome.name.toLowerCase();
        if (name === 'over') {
          odds.over = `O ${this.formatPointPrice(outcome.point, outcome.price)}`;
        } else if (name === 'under') {
          odds.under = `U ${this.formatPointPrice(outcome.point, outcome.price)}`;
        }
      }
    }

    return odds;
  }

  // ============================================================================
  // HELPERS
  // ============================================================================

  private normalizeName(name: string): string {
    return name
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '')
      .replace(/(fc|cf|united|city|sc|real|atletico|inter|ac|sv)$/g, '')
      .replace(/^(fc|cf|the)/g, '');
  }

  private formatPrice(price: number): string {
    return price > 0 ? `+${price}` : `${price}`;
  }

  private formatPointPrice(point: number | undefined, price: number): string {
    if (point === undefined) return this.formatPrice(price);
    const pStr = point > 0 ? `+${point}` : `${point}`;
    return `${pStr} (${this.formatPrice(price)})`;
  }

  private createEmptyOdds(): MatchOdds {
    return {
      provider: '-',
      homeWin: '-',
      awayWin: '-',
      draw: '-',
      homeSpread: '-',
      awaySpread: '-',
      over: '-',
      under: '-',
    };
  }

  // ============================================================================
  // MONITORING & CONTROL
  // ============================================================================

  getStats(): OddsServiceStats {
    return {
      ...this.stats,
      circuitState: this.circuitBreaker.getState(),
    };
  }

  clearCache(): void {
    this.cache.clear();
    logger.info('OddsService', 'Cache cleared');
  }

  resetCircuitBreaker(): void {
    this.circuitBreaker.reset();
    this.stats.failures = 0;
  }

  getHealthStatus(): { healthy: boolean; details: Record<string, unknown> } {
    const circuitState = this.circuitBreaker.getState();
    const healthy = circuitState !== 'OPEN';

    return {
      healthy,
      details: {
        circuitState,
        cacheStats: this.cache.getStats(),
        queueLength: this.requestQueue.getQueueLength(),
        activeRequests: this.requestQueue.getActiveCount(),
        rateLimitTokens: this.rateLimiter.getAvailableTokens(),
        ...this.stats,
      },
    };
  }
}

// ============================================================================
// EXPORTS
// ============================================================================

// Singleton instance for backward compatibility
export const oddsService = OddsService.getInstance();

// Legacy function exports for drop-in replacement
export const fetchOddsForSport = (sportKey: string) => 
  oddsService.fetchOddsForSport(sportKey);

export const mergeOddsIntoMatches = (matches: Match[], leagueKeys: string[]) =>
  oddsService.mergeOddsIntoMatches(matches, leagueKeys);