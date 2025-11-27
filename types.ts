/**
 * SharpEdge Type Definitions
 */

// ============================================================================
// ENUMS
// ============================================================================

export enum MatchStatus {
  SCHEDULED = 'SCHEDULED',
  LIVE = 'LIVE',
  HALFTIME = 'HALFTIME',
  FINISHED = 'FINISHED',
  POSTPONED = 'POSTPONED',
  CANCELLED = 'CANCELLED',
}

export enum Sport {
  SOCCER = 'soccer',
  NBA = 'nba',
  COLLEGE_BASKETBALL = 'college-basketball',
  BASEBALL = 'baseball',
  HOCKEY = 'hockey',
  NFL = 'nfl',
  COLLEGE_FOOTBALL = 'college-football',
  MMA = 'mma',
  TENNIS = 'tennis',
  GOLF = 'golf',
}

// ============================================================================
// CORE TYPES
// ============================================================================

export interface Team {
  id: string;
  name: string;
  shortName: string;
  logo: string;
  color: string;
  record?: string;
  stadium?: string;
  stadiumThumb?: string;
  fanArt?: string;
}

export interface MatchEvent {
  id: string;
  time: number;
  type: 'goal' | 'card' | 'substitution' | 'other';
  teamId: string;
  playerId: string;
  detail: string;
}

export interface MatchStats {
  possession?: [number, number];
  shots?: [number, number];
  shotsOnTarget?: [number, number];
  corners?: [number, number];
  fouls?: [number, number];
  xg?: [number, number];
  yellowCards?: [number, number];
}

export interface MatchOdds {
  provider?: string;
  homeWin: string;
  awayWin: string;
  draw: string;
  homeSpread?: string;
  awaySpread?: string;
  over?: string;
  under?: string;
  overUnder?: number;
}

export interface MomentumPoint {
  minute: number;
  value: number;
}

export interface Match {
  id: string;
  leagueId: string;
  sport: Sport;
  startTime: string;
  status: MatchStatus;
  minute?: string | number;
  homeTeam: Team;
  awayTeam: Team;
  homeScore: number;
  awayScore: number;
  stats?: MatchStats;
  momentum: MomentumPoint[];
  events: MatchEvent[];
  odds: MatchOdds;
}

// ============================================================================
// LEAGUE & CONFIG
// ============================================================================

export interface League {
  id: string;
  name: string;
  shortName?: string;
  sport: Sport;
  country: string;
  logo?: string;
  apiEndpoint: string;
  oddsApiKey?: string;
  flag: string;
  oddsKey?: string;
}

// ============================================================================
// AI ANALYSIS
// ============================================================================

export interface KeyPlayer {
  name: string;
  insight: string;
}

export interface Prediction {
  winner: string;
  confidenceScore: number;
  reasoning: string;
}

export interface MatchIntelligence {
  summary: string;
  tacticalAnalysis: string;
  keyPlayers: KeyPlayer[];
  prediction: Prediction;
}

export interface GroundingSource {
  title: string;
  uri: string;
}

export interface VenueGuide {
  text: string;
  sources: GroundingSource[];
}

export interface TeamNews {
  text: string;
  sources: GroundingSource[];
}

// ============================================================================
// NHL SPECIFIC
// ============================================================================

export interface ShotEvent {
  id: string;
  x: number;
  y: number;
  type: 'goal' | 'shot';
  teamId: string;
  period: number;
  timeInPeriod: string;
  shooterName: string;
}

export interface HockeyGameData {
  gameId: string;
  shots: ShotEvent[];
  homeTeamAbbrev: string;
  awayTeamAbbrev: string;
}

// ============================================================================
// SERVICE HEALTH
// ============================================================================

export interface ServiceHealthDetails {
  circuitState: string;
  cacheHits?: number;
  cacheMisses?: number;
  apiCalls?: number;
  failures?: number;
  queueLength?: number;
  activeRequests?: number;
  rateLimitTokens?: number;
}

export interface ServiceHealth {
  service: string;
  healthy: boolean;
  circuitState: string;
  details: ServiceHealthDetails;
}

export interface SystemHealth {
  overall: 'healthy' | 'degraded' | 'unhealthy';
  services: ServiceHealth[];
  timestamp: string;
}