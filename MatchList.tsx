
import React from 'react';
import { League, Match, MatchStatus, Sport } from '../types';
import { ChevronRight, Star, Clock, Zap, TrendingUp } from 'lucide-react';

interface MatchListProps {
  leagues: League[];
  matches: Match[];
  onSelectMatch: (match: Match) => void;
  isLoading: boolean;
  pinnedMatchIds: string[];
  onTogglePin: (id: string, e: React.MouseEvent) => void;
  isMatchLive: (match: Match) => boolean;
  isMatchFinal: (match: Match) => boolean;
}

interface MatchRowProps {
  match: Match;
  onSelectMatch: (m: Match) => void;
  isPinned: boolean;
  onTogglePin: (id: string, e: React.MouseEvent) => void;
  isLive: boolean;
  isFinal: boolean;
}

// Helper for smart time formatting
const getDisplayTime = (match: Match) => {
    const status = String(match.status).toUpperCase();
    if (status === 'HALFTIME' || status === 'HT') return 'HT';
    
    const val = String(match.minute);
    if (!val || val === '0' || val === '0.0') return 'LIVE';
    
    // If it contains a colon (e.g. 12:00), assume US sport clock format -> No apostrophe
    if (val.includes(':')) return val;
    
    // If it's just a number (e.g. 45), assume Soccer minute -> Add apostrophe
    return `${val}'`;
};

// ============================================================================
// LIVE MATCH TABLE ROW - Compact, scannable table format
// ============================================================================

interface LiveMatchRowProps {
  match: Match;
  onSelectMatch: (m: Match) => void;
  isPinned: boolean;
  onTogglePin: (id: string, e: React.MouseEvent) => void;
}

const LiveMatchRow: React.FC<LiveMatchRowProps> = ({ match, onSelectMatch, isPinned, onTogglePin }) => {
  const showSpread = [Sport.NFL, Sport.COLLEGE_FOOTBALL, Sport.NBA, Sport.COLLEGE_BASKETBALL, Sport.HOCKEY].includes(match.sport);
  const homeOdd = showSpread && match.odds?.homeSpread !== '-' ? match.odds.homeSpread : match.odds?.homeWin;
  const awayOdd = showSpread && match.odds?.awaySpread !== '-' ? match.odds.awaySpread : match.odds?.awayWin;

  const homeWinning = match.homeScore > match.awayScore;
  const awayWinning = match.awayScore > match.homeScore;

  return (
    <tr
      onClick={() => onSelectMatch(match)}
      className="group cursor-pointer hover:bg-white/[0.03] transition-all border-b border-white/5 last:border-0"
    >
      {/* Pin/Favorite */}
      <td className="py-3 pl-3 pr-1 w-8 align-middle">
        <button
          onClick={(e) => onTogglePin(match.id, e)}
          className={`p-1 rounded-full transition-all ${
            isPinned
              ? 'text-yellow-400 bg-yellow-400/10'
              : 'text-white/20 hover:text-white/60 hover:bg-white/5'
          }`}
        >
          <Star size={12} className={isPinned ? 'fill-yellow-400' : ''} />
        </button>
      </td>

      {/* Live Time Indicator */}
      <td className="py-3 px-2 w-14 align-middle">
        <div className="flex flex-col items-center">
          <div className="relative flex h-1.5 w-1.5 mb-1">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-live opacity-75"></span>
            <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-live"></span>
          </div>
          <span className="text-live font-mono text-[10px] font-bold whitespace-nowrap">
            {getDisplayTime(match)}
          </span>
        </div>
      </td>

      {/* Home Team */}
      <td className="py-3 px-2 align-middle">
        <div className="flex items-center gap-2.5">
          <img
            src={match.homeTeam.logo}
            alt=""
            className="w-5 h-5 object-contain flex-shrink-0"
          />
          <span className={`text-sm font-medium truncate max-w-[140px] transition-colors ${
            homeWinning ? 'text-white font-semibold' : 'text-secondary group-hover:text-white'
          }`}>
            <span className="hidden sm:inline">{match.homeTeam.name}</span>
            <span className="sm:hidden">{match.homeTeam.shortName}</span>
          </span>
          {match.events.some(e => e.teamId === match.homeTeam.id && e.type === 'card' && e.detail?.includes('Red')) && (
            <div className="w-1.5 h-2.5 bg-red-500 rounded-[1px] flex-shrink-0" />
          )}
        </div>
      </td>

      {/* Score */}
      <td className="py-3 px-2 w-16 align-middle">
        <div className="bg-[#1a1a1a] border border-live/20 rounded-md px-2 py-1.5 text-center shadow-inner group-hover:border-live/40 transition-colors">
          <span className="text-white font-mono font-bold text-sm tracking-wider tabular-nums">
            {match.homeScore}
            <span className="text-live/60 mx-0.5">-</span>
            {match.awayScore}
          </span>
        </div>
      </td>

      {/* Away Team */}
      <td className="py-3 px-2 align-middle">
        <div className="flex items-center gap-2.5">
          <img
            src={match.awayTeam.logo}
            alt=""
            className="w-5 h-5 object-contain flex-shrink-0"
          />
          <span className={`text-sm font-medium truncate max-w-[140px] transition-colors ${
            awayWinning ? 'text-white font-semibold' : 'text-secondary group-hover:text-white'
          }`}>
            <span className="hidden sm:inline">{match.awayTeam.name}</span>
            <span className="sm:hidden">{match.awayTeam.shortName}</span>
          </span>
          {match.events.some(e => e.teamId === match.awayTeam.id && e.type === 'card' && e.detail?.includes('Red')) && (
            <div className="w-1.5 h-2.5 bg-red-500 rounded-[1px] flex-shrink-0" />
          )}
        </div>
      </td>

      {/* Live Odds */}
      <td className="py-3 px-2 align-middle hidden md:table-cell">
        {homeOdd && homeOdd !== '-' && (
          <div className="flex items-center gap-1.5">
            <span className="px-2 py-1 bg-black/40 border border-white/10 rounded text-[10px] font-mono font-bold text-secondary group-hover:text-white group-hover:border-live/30 transition-all min-w-[40px] text-center">
              {homeOdd}
            </span>
            <span className="px-2 py-1 bg-black/40 border border-white/10 rounded text-[10px] font-mono font-bold text-secondary group-hover:text-white group-hover:border-live/30 transition-all min-w-[40px] text-center">
              {awayOdd}
            </span>
          </div>
        )}
      </td>

      {/* Chevron */}
      <td className="py-3 pr-3 pl-1 w-8 align-middle">
        <ChevronRight
          size={14}
          className="text-secondary/30 group-hover:text-live group-hover:translate-x-0.5 transition-all"
        />
      </td>
    </tr>
  );
};

// ============================================================================
// STANDARD MATCH ROW - Card-style for scheduled/finished
// ============================================================================

const MatchRow: React.FC<MatchRowProps> = ({ match, onSelectMatch, isPinned, onTogglePin, isLive, isFinal }) => {
  const showSpread = [Sport.NFL, Sport.COLLEGE_FOOTBALL, Sport.NBA, Sport.COLLEGE_BASKETBALL, Sport.HOCKEY].includes(match.sport);
  const homeOdd = showSpread && match.odds?.homeSpread !== '-' ? match.odds.homeSpread : match.odds?.homeWin;
  const awayOdd = showSpread && match.odds?.awaySpread !== '-' ? match.odds.awaySpread : match.odds?.awayWin;

  const isScheduled = !isLive && !isFinal;

  return (
    <div
      onClick={() => onSelectMatch(match)}
      className="group px-4 py-4 md:px-6 hover:bg-white/[0.03] cursor-pointer transition-colors relative border-l-2 border-transparent hover:border-accent"
    >
      <div className="flex items-start justify-between mb-3">
        {/* Status Indicator */}
        <div className="flex items-center gap-2">
          {isLive ? (
            <div className="flex items-center gap-2 px-2 py-0.5 rounded bg-live/10 border border-live/20">
              <div className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-live opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-live"></span>
              </div>
              <span className="text-live font-mono text-[10px] font-bold tracking-wider uppercase whitespace-nowrap">
                {getDisplayTime(match)}
              </span>
            </div>
          ) : isFinal ? (
            <span className="text-secondary font-mono text-[10px] font-bold uppercase tracking-wider bg-white/5 px-1.5 py-0.5 rounded">
              FT
            </span>
          ) : (
            <div className="flex items-center gap-1.5 text-secondary">
              <Clock size={12} />
              <span className="font-mono text-[10px] font-bold tracking-wide">
                {new Date(match.startTime).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </span>
            </div>
          )}
        </div>

        {/* Action Area */}
        <div className="flex gap-3 items-center">
          {/* Odds Display */}
          {homeOdd && homeOdd !== '-' && (
            <div className="hidden sm:flex items-center gap-1.5">
              <div
                className="px-2 py-1 bg-black/40 border border-white/5 rounded text-[10px] font-mono font-bold text-secondary group-hover:text-white transition-colors min-w-[32px] text-center"
                title={showSpread ? 'Spread' : 'Moneyline'}
              >
                {homeOdd}
              </div>
              <div
                className="px-2 py-1 bg-black/40 border border-white/5 rounded text-[10px] font-mono font-bold text-secondary group-hover:text-white transition-colors min-w-[32px] text-center"
                title={showSpread ? 'Spread' : 'Moneyline'}
              >
                {awayOdd}
              </div>
            </div>
          )}

          {/* Pin Button */}
          <button
            onClick={(e) => onTogglePin(match.id, e)}
            className={`p-1.5 rounded-full transition-all ${
              isPinned
                ? 'text-yellow-400 bg-yellow-400/10'
                : 'text-secondary/50 hover:bg-white/10 hover:text-white'
            }`}
          >
            <Star size={14} className={isPinned ? 'fill-yellow-400' : ''} />
          </button>
        </div>
      </div>

      {/* Teams Grid */}
      <div className="space-y-2">
        {/* Home Team */}
        <div className="flex items-center justify-between group/team">
          <div className="flex items-center gap-3">
            <img
              src={match.homeTeam.logo}
              className="w-5 h-5 object-contain opacity-90 group-hover/team:opacity-100 transition-opacity"
              alt=""
            />
            <span
              className={`text-sm font-medium tracking-tight ${
                match.homeScore > match.awayScore
                  ? 'text-white font-semibold'
                  : 'text-secondary group-hover/team:text-white'
              } transition-colors`}
            >
              {match.homeTeam.name}
            </span>
            {isLive &&
              match.events.some(
                (e) =>
                  e.teamId === match.homeTeam.id &&
                  e.type === 'card' &&
                  e.detail === 'Red Card'
              ) && <div className="w-1.5 h-2.5 bg-red-600 rounded-[1px] shadow-sm"></div>}
          </div>
          <span
            className={`font-mono text-base font-bold tabular-nums ${
              isLive ? 'text-accent' : 'text-white'
            }`}
          >
            {isScheduled ? '' : match.homeScore}
          </span>
        </div>

        {/* Away Team */}
        <div className="flex items-center justify-between group/team">
          <div className="flex items-center gap-3">
            <img
              src={match.awayTeam.logo}
              className="w-5 h-5 object-contain opacity-90 group-hover/team:opacity-100 transition-opacity"
              alt=""
            />
            <span
              className={`text-sm font-medium tracking-tight ${
                match.awayScore > match.homeScore
                  ? 'text-white font-semibold'
                  : 'text-secondary group-hover/team:text-white'
              } transition-colors`}
            >
              {match.awayTeam.name}
            </span>
            {isLive &&
              match.events.some(
                (e) =>
                  e.teamId === match.awayTeam.id &&
                  e.type === 'card' &&
                  e.detail === 'Red Card'
              ) && <div className="w-1.5 h-2.5 bg-red-600 rounded-[1px] shadow-sm"></div>}
          </div>
          <span
            className={`font-mono text-base font-bold tabular-nums ${
              isLive ? 'text-accent' : 'text-white'
            }`}
          >
            {isScheduled ? '' : match.awayScore}
          </span>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// SKELETON LOADER
// ============================================================================

const SkeletonCard = () => (
  <div className="border border-white/5 rounded-2xl overflow-hidden bg-[#0F0F0F] mb-6">
    <div className="px-4 py-3 bg-white/[0.02] border-b border-white/5 flex items-center gap-3">
      <div className="w-5 h-5 bg-white/10 rounded-full animate-pulse" />
      <div className="h-4 w-32 bg-white/10 rounded animate-pulse" />
    </div>
    <div className="divide-y divide-white/5">
      {[1, 2].map((i) => (
        <div key={i} className="px-4 py-4">
          <div className="flex justify-between mb-3">
            <div className="h-3 w-12 bg-white/10 rounded animate-pulse" />
          </div>
          <div className="space-y-3">
            <div className="flex justify-between">
              <div className="flex items-center gap-3">
                <div className="w-5 h-5 bg-white/10 rounded animate-pulse" />
                <div className="h-4 w-24 bg-white/10 rounded animate-pulse" />
              </div>
              <div className="h-4 w-6 bg-white/10 rounded animate-pulse" />
            </div>
            <div className="flex justify-between">
              <div className="flex items-center gap-3">
                <div className="w-5 h-5 bg-white/10 rounded animate-pulse" />
                <div className="h-4 w-24 bg-white/10 rounded animate-pulse" />
              </div>
              <div className="h-4 w-6 bg-white/10 rounded animate-pulse" />
            </div>
          </div>
        </div>
      ))}
    </div>
  </div>
);

const SkeletonTable = () => (
  <div className="border border-live/20 rounded-2xl overflow-hidden bg-[#0F0F0F] mb-6">
    <div className="px-4 py-2.5 bg-live/5 border-b border-live/10 flex items-center gap-2">
      <div className="w-2 h-2 bg-live/50 rounded-full animate-pulse" />
      <div className="h-3 w-24 bg-live/20 rounded animate-pulse" />
    </div>
    <div className="p-2">
      {[1, 2, 3].map((i) => (
        <div key={i} className="flex items-center gap-3 py-3 px-2 border-b border-white/5 last:border-0">
          <div className="w-4 h-4 bg-white/10 rounded animate-pulse" />
          <div className="w-10 h-4 bg-white/10 rounded animate-pulse" />
          <div className="flex-1 flex items-center gap-2">
            <div className="w-5 h-5 bg-white/10 rounded animate-pulse" />
            <div className="h-4 w-20 bg-white/10 rounded animate-pulse" />
          </div>
          <div className="w-14 h-7 bg-white/10 rounded animate-pulse" />
          <div className="flex-1 flex items-center gap-2">
            <div className="w-5 h-5 bg-white/10 rounded animate-pulse" />
            <div className="h-4 w-20 bg-white/10 rounded animate-pulse" />
          </div>
        </div>
      ))}
    </div>
  </div>
);

// ============================================================================
// MAIN COMPONENT
// ============================================================================

const MatchList: React.FC<MatchListProps> = ({
  leagues,
  matches,
  onSelectMatch,
  isLoading,
  pinnedMatchIds,
  onTogglePin,
  isMatchLive,
  isMatchFinal,
}) => {
  
  if (isLoading && matches.length === 0) {
    return (
      <div className="space-y-6 animate-pulse-slow">
        <SkeletonTable />
        <SkeletonCard />
        <SkeletonCard />
      </div>
    );
  }

  const pinnedMatches = matches.filter((m) => pinnedMatchIds.includes(m.id));
  const liveMatches = matches.filter(isMatchLive);

  const matchesByLeague = leagues
    .map((league) => ({
      league,
      matches: matches.filter((m) => m.leagueId === league.id),
    }))
    .filter((group) => group.matches.length > 0);

  return (
    <div className="space-y-6 animate-fade-in">
      {/* ================================================================
          PINNED FAVORITES SECTION
          ================================================================ */}
      {pinnedMatches.length > 0 && (
        <div className="border border-yellow-500/20 rounded-2xl overflow-hidden bg-[#0F0F0F] relative shadow-[0_0_30px_rgba(234,179,8,0.05)]">
          <div className="absolute top-0 left-0 w-0.5 h-full bg-yellow-500/50" />
          <div className="px-4 py-2.5 bg-yellow-500/5 border-b border-yellow-500/10 flex items-center gap-2">
            <Star size={12} className="text-yellow-500 fill-yellow-500" />
            <h3 className="text-[10px] font-bold text-yellow-500 tracking-widest uppercase font-mono">
              Pinned Favorites
            </h3>
          </div>
          <div className="divide-y divide-white/5">
            {pinnedMatches.map((match) => (
              <MatchRow
                key={`pinned-${match.id}`}
                match={match}
                onSelectMatch={onSelectMatch}
                isPinned={true}
                onTogglePin={onTogglePin}
                isLive={isMatchLive(match)}
                isFinal={isMatchFinal(match)}
              />
            ))}
          </div>
        </div>
      )}

      {/* ================================================================
          LIVE GAMES TABLE - High-density scannable format
          ================================================================ */}
      {liveMatches.length > 0 && (
        <div className="border border-live/30 rounded-2xl overflow-hidden bg-[#0F0F0F] relative shadow-[0_0_30px_rgba(255,59,48,0.05)]">
          <div className="absolute top-0 left-0 w-0.5 h-full bg-live" />

          {/* Header */}
          <div className="px-4 py-2.5 bg-live/5 border-b border-live/10 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="relative flex h-2 w-2 mr-1">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-live opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-live"></span>
              </div>
              <h3 className="text-[10px] font-bold text-live tracking-widest uppercase font-mono">
                Live Now
              </h3>
              <span className="text-[10px] font-mono text-live/60 ml-1">
                {liveMatches.length} {liveMatches.length === 1 ? 'match' : 'matches'}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Zap size={10} className="text-live/60" />
              <span className="text-[9px] font-mono text-live/60 border border-live/20 px-2 py-0.5 rounded bg-live/5 hidden sm:inline-block">
                LIVE ODDS
              </span>
            </div>
          </div>

          {/* Table */}
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="hidden">
                <tr>
                  <th>Pin</th>
                  <th>Time</th>
                  <th>Home</th>
                  <th>Score</th>
                  <th>Away</th>
                  <th>Odds</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {liveMatches.map((match) => (
                  <LiveMatchRow
                    key={`live-${match.id}`}
                    match={match}
                    onSelectMatch={onSelectMatch}
                    isPinned={pinnedMatchIds.includes(match.id)}
                    onTogglePin={onTogglePin}
                  />
                ))}
              </tbody>
            </table>
          </div>

          {/* Footer hint */}
          <div className="px-4 py-2 bg-live/5 border-t border-live/10 flex items-center justify-center gap-2">
            <TrendingUp size={10} className="text-live/40" />
            <span className="text-[9px] text-live/40 font-mono">
              Click any match for live analysis
            </span>
          </div>
        </div>
      )}

      {/* ================================================================
          LEAGUE SECTIONS - Standard card format
          ================================================================ */}
      {matchesByLeague.map(({ league, matches }) => (
        <div
          key={league.id}
          className="border border-white/5 rounded-2xl overflow-hidden bg-[#0F0F0F]"
        >
          {/* League Header */}
          <div className="px-4 py-3 bg-white/[0.02] border-b border-white/5 flex items-center gap-3 backdrop-blur-sm sticky top-[120px] lg:static z-10">
            <span className="text-lg filter grayscale opacity-90">{league.flag}</span>
            <div>
              <h3 className="text-sm font-bold text-white tracking-tight">{league.name}</h3>
              <p className="text-[10px] uppercase tracking-wider text-secondary font-mono">
                {league.country}
              </p>
            </div>
            <ChevronRight className="ml-auto text-secondary opacity-50" size={16} />
          </div>

          {/* Matches */}
          <div className="divide-y divide-white/5">
            {matches.map((match) => (
              <MatchRow
                key={match.id}
                match={match}
                onSelectMatch={onSelectMatch}
                isPinned={pinnedMatchIds.includes(match.id)}
                onTogglePin={onTogglePin}
                isLive={isMatchLive(match)}
                isFinal={isMatchFinal(match)}
              />
            ))}
          </div>
        </div>
      ))}

      {/* Empty State */}
      {matches.length === 0 && !isLoading && (
        <div className="text-center py-16 px-4">
          <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-white/5 flex items-center justify-center">
            <Clock size={24} className="text-secondary" />
          </div>
          <h3 className="text-white font-semibold mb-2">No matches scheduled</h3>
          <p className="text-secondary text-sm">
            Check back later or select a different date
          </p>
        </div>
      )}
    </div>
  );
};

export default MatchList;
