// Sharp Edge — Refined
// Design Philosophy: Reduction. Intention. Feeling.
// Every pixel earns its place.

import React, { useState, useEffect, useCallback, useMemo } from 'react';

import {
  Search, Menu, Trophy,
  Activity, RefreshCw, ChevronLeft, ChevronRight, LogIn,
  Radio, Clock
} from 'lucide-react';

import MatchList from './components/MatchList';
import MatchDetails from './components/MatchDetails';
import CommandPalette from './components/CommandPalette';
import ChatWidget from './components/ChatWidget';
import AuthModal from './components/AuthModal';

import { useMatchData } from './hooks/useMatchData';
import { supabase, isSupabaseConfigured } from './lib/supabase';
import { User as SupabaseUser } from '@supabase/supabase-js';

import { LEAGUES } from './constants';
import { Match, Sport, League, MatchStatus } from './types';

// =======================================================================================
// Design Tokens & Layout Configuration
// =======================================================================================

// Timing curves that feel physical
const TIMING = {
  snap: 'cubic-bezier(0.2, 0, 0, 1)',      // Quick, decisive
  smooth: 'cubic-bezier(0.4, 0, 0.2, 1)',   // Natural movement
  bounce: 'cubic-bezier(0.34, 1.56, 0.64, 1)', // Playful spring
  ease: 'cubic-bezier(0.4, 0, 0.6, 1)',     // Gentle
} as const;

/* 
  Layout Constants for Perfect Scrolling:
  Calculated precisely from Tailwind classes.
  Header Nav (h-16): 64px
  Sport Selector (py-4 tabs): 48px
  TOTAL HEADER HEIGHT: 112px
  
  Date Control (py-3 + h-8 buttons): 56px
*/

// Sticky Offsets
const STICKY = {
  HEADER_H: '112px',
  DATE_CONTROL_TOP: '112px',
  LIVE_BANNER_TOP: '168px', // 112 + 56
  SIDEBAR_TOP: '128px',     // 112 + 16px gap (pt-4)
  // 100vh - SidebarTop (128px) - BottomMargin (20px for breathing room)
  SIDEBAR_MAX_H: 'calc(100vh - 148px)', 
};

type MatchStatusType = 'LIVE' | 'FINAL' | 'UPCOMING';

const SPORT_DISPLAY_NAMES: Record<Sport, string> = {
  [Sport.NFL]: 'NFL',
  [Sport.NBA]: 'NBA',
  [Sport.COLLEGE_FOOTBALL]: 'NCAAF',
  [Sport.COLLEGE_BASKETBALL]: 'NCAAB',
  [Sport.BASEBALL]: 'MLB',
  [Sport.HOCKEY]: 'NHL',
  [Sport.SOCCER]: 'Soccer',
  [Sport.MMA]: 'MMA',
  [Sport.GOLF]: 'Golf',
  [Sport.TENNIS]: 'Tennis',
};

const ORDERED_SPORTS: Sport[] = [
  Sport.NFL, Sport.NBA, Sport.COLLEGE_FOOTBALL, Sport.COLLEGE_BASKETBALL,
  Sport.BASEBALL, Sport.HOCKEY, Sport.SOCCER, Sport.MMA, Sport.GOLF, Sport.TENNIS
];

const ESTIMATED_DURATIONS_MS: Record<Sport, number> = {
  [Sport.SOCCER]: 130 * 60 * 1000,
  [Sport.NBA]: 160 * 60 * 1000,
  [Sport.COLLEGE_BASKETBALL]: 140 * 60 * 1000,
  [Sport.NFL]: 210 * 60 * 1000,
  [Sport.COLLEGE_FOOTBALL]: 220 * 60 * 1000,
  [Sport.HOCKEY]: 160 * 60 * 1000,
  [Sport.BASEBALL]: 240 * 60 * 1000,
  [Sport.MMA]: 90 * 60 * 1000,
  [Sport.TENNIS]: 300 * 60 * 1000,
  [Sport.GOLF]: 360 * 60 * 1000,
};

const PIN_STORAGE_KEY = 'sharpedge_pinned_v3_2';
const DEFAULT_DURATION_MS = 150 * 60 * 1000;

// =======================================================================================
// State Management (useAppState logic remains unchanged)
// =======================================================================================

const useAppState = () => {
  const [selectedMatch, setSelectedMatch] = useState<Match | null>(null);
  const [selectedSport, setSelectedSport] = useState<Sport>(Sport.NFL);
  const [selectedDate, setSelectedDate] = useState<Date>(() => {
    // NFL games are primarily Sunday, Monday (MNF), Thursday (TNF)
    // Start on the nearest likely game day
    const today = new Date();
    const dayOfWeek = today.getDay(); // 0 = Sunday, 1 = Monday, 4 = Thursday
    
    // If today is a game day, use today
    if (dayOfWeek === 0 || dayOfWeek === 1 || dayOfWeek === 4) {
      return today;
    }
    
    // Find nearest game day
    const daysToGameDay: Record<number, number> = {
      2: -1,  // Tuesday -> Monday (yesterday)
      3: 1,   // Wednesday -> Thursday (tomorrow)
      5: 2,   // Friday -> Sunday
      6: 1,   // Saturday -> Sunday
    };
    
    const offset = daysToGameDay[dayOfWeek] || 0;
    const targetDate = new Date(today);
    targetDate.setDate(today.getDate() + offset);
    return targetDate;
  });
  const [isCmdkOpen, setIsCmdkOpen] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [user, setUser] = useState<SupabaseUser | null>(null);
  const [pinnedMatchIds, setPinnedMatchIds] = useState<string[]>([]);

  const { matches, isLoading, isValidating, error } = useMatchData(LEAGUES, selectedDate);

  const getMatchStatusType = useCallback((match: Match): MatchStatusType => {
    const status = String(match.status).toUpperCase().trim();
    const now = Date.now();
    const startTime = new Date(match.startTime).getTime();
    const duration = (match.sport && ESTIMATED_DURATIONS_MS[match.sport]) || DEFAULT_DURATION_MS;

    const finalStatuses = ['FINISHED', 'COMPLETED', 'STATUS_FINAL', 'FINAL', 'FT', 'AET', 'PEN', 'ENDED', 'AWARDED', 'CANCELED', 'POSTPONED', 'END'];
    if (finalStatuses.includes(status)) return 'FINAL';

    const liveStatuses = [
      'LIVE', 'IN_PROGRESS', 'STATUS_IN_PROGRESS', 'HALFTIME', 'HT', 'STATUS_HALFTIME', '1H', '2H', 'PAUSED',
      '1Q', '2Q', '3Q', '4Q', 'OT', '1P', '2P', '3P',
      String(MatchStatus.LIVE).toUpperCase(), String(MatchStatus.HALFTIME).toUpperCase()
    ];

    const isTimeStatus = /^\d{1,3}'(?:\+\d+)?$/.test(status);

    if (liveStatuses.includes(status) || isTimeStatus) {
      if (startTime + duration < now) return 'FINAL';
      return 'LIVE';
    }

    if (startTime <= now) {
      return startTime + duration >= now ? 'LIVE' : 'FINAL';
    }

    return 'UPCOMING';
  }, []);

  const isMatchLive = useCallback((match: Match): boolean => getMatchStatusType(match) === 'LIVE', [getMatchStatusType]);
  const isMatchFinal = useCallback((match: Match): boolean => getMatchStatusType(match) === 'FINAL', [getMatchStatusType]);

  useEffect(() => {
    if (isSupabaseConfigured()) {
      supabase.auth.getSession().then(({ data: { session } }) => setUser(session?.user ?? null));
      const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => setUser(session?.user ?? null));
      return () => subscription.unsubscribe();
    }
  }, []);

  useEffect(() => {
    if (user && isSupabaseConfigured()) {
      const fetchPins = async () => {
        const { data } = await supabase.from('user_pins').select('match_id').eq('user_id', user.id);
        if (data) setPinnedMatchIds(data.map(p => p.match_id));
      };
      fetchPins();
    } else if (!user) {
      try {
        const saved = localStorage.getItem(PIN_STORAGE_KEY);
        if (saved) setPinnedMatchIds(JSON.parse(saved));
      } catch { localStorage.removeItem(PIN_STORAGE_KEY); }
    }
  }, [user]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'k' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setIsCmdkOpen(o => !o);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, []);

  const togglePin = useCallback(async (id: string, e: React.MouseEvent | React.KeyboardEvent) => {
    e.stopPropagation();
    const isPinned = pinnedMatchIds.includes(id);
    const previousPins = [...pinnedMatchIds];
    const newPins = isPinned ? pinnedMatchIds.filter(p => p !== id) : [...pinnedMatchIds, id];
    setPinnedMatchIds(newPins);

    if (user && isSupabaseConfigured()) {
      try {
        const { error } = isPinned
          ? await supabase.from('user_pins').delete().eq('match_id', id).eq('user_id', user.id)
          : await supabase.from('user_pins').insert({ user_id: user.id, match_id: id });
        if (error) throw error;
      } catch { setPinnedMatchIds(previousPins); }
    } else {
      try { localStorage.setItem(PIN_STORAGE_KEY, JSON.stringify(newPins)); }
      catch { setPinnedMatchIds(previousPins); }
    }
  }, [pinnedMatchIds, user]);

  const changeDate = useCallback((days: number) => {
    setSelectedDate(prev => {
      if (days === 0) return new Date();
      const next = new Date(prev);
      next.setDate(prev.getDate() + days);
      return next;
    });
  }, []);

  const handleSelectMatch = useCallback((match: Match | null) => setSelectedMatch(match), []);

  const handleSignOut = useCallback(async () => {
    if (isSupabaseConfigured()) await supabase.auth.signOut();
    setPinnedMatchIds([]);
    setUser(null);
    localStorage.removeItem(PIN_STORAGE_KEY);
  }, []);

  const liveMatches = useMemo(() => matches.filter(isMatchLive), [matches, isMatchLive]);
  const filteredMatches = useMemo(() => matches.filter(m => m.sport === selectedSport), [matches, selectedSport]);

  const liveCountsBySport = useMemo(() => {
    const counts = {} as Record<Sport, number>;
    Object.values(Sport).forEach(s => counts[s] = 0);
    liveMatches.forEach(m => { if (m.sport) counts[m.sport]++; });
    return counts;
  }, [liveMatches]);

  // Final matches - sorted by recency (most recently finished first)
  const finalMatches = useMemo(() => {
    return matches
      .filter(isMatchFinal)
      .sort((a, b) => new Date(b.startTime).getTime() - new Date(a.startTime).getTime());
  }, [matches, isMatchFinal]);

  // Organized finals for right sidebar
  const organizedFinals = useMemo(() => {
    const now = new Date();
    const twoHoursAgo = new Date(now.getTime() - 2 * 60 * 60 * 1000);
    const sixHoursAgo = new Date(now.getTime() - 6 * 60 * 60 * 1000);
    
    // Just ended (within 2 hours)
    const justEnded = finalMatches.filter(m => {
      const startTime = new Date(m.startTime);
      const estimatedEnd = new Date(startTime.getTime() + (ESTIMATED_DURATIONS_MS[m.sport as Sport] || DEFAULT_DURATION_MS));
      return estimatedEnd >= twoHoursAgo;
    }).slice(0, 3);
    
    // Earlier today (2-6 hours ago)
    const earlier = finalMatches.filter(m => {
      const startTime = new Date(m.startTime);
      const estimatedEnd = new Date(startTime.getTime() + (ESTIMATED_DURATIONS_MS[m.sport as Sport] || DEFAULT_DURATION_MS));
      return estimatedEnd < twoHoursAgo && estimatedEnd >= sixHoursAgo;
    }).slice(0, 3);
    
    // Featured/Popular (from major leagues, not in above)
    const usedIds = new Set([...justEnded, ...earlier].map(m => m.id));
    const featured = finalMatches
      .filter(m => !usedIds.has(m.id))
      .filter(m => ['eng.1', 'nba', 'nfl', 'usa.1', 'mlb', 'nhl', 'esp.1', 'ger.1', 'ita.1'].includes(m.leagueId))
      .slice(0, 2);
    
    return { justEnded, earlier, featured };
  }, [finalMatches]);

  return {
    selectedMatch, selectedSport, selectedDate, user, pinnedMatchIds,
    isCmdkOpen, isAuthModalOpen,
    matches, filteredMatches, liveMatches, finalMatches, organizedFinals, liveCountsBySport,
    isLoading, isValidating, error,
    handleSelectMatch, setSelectedSport, changeDate, togglePin, handleSignOut,
    setCmdkOpen: setIsCmdkOpen,
    setAuthModalOpen: setIsAuthModalOpen,
    isMatchLive, isMatchFinal, getMatchStatusType
  };
};

// =======================================================================================
// Primitives — Building Blocks (Unchanged)
// =======================================================================================

// The pulse that feels alive — subtle, not anxious
const LivePulse = React.memo(() => (
  <span className="relative flex h-1.5 w-1.5">
    <span className="absolute inline-flex h-full w-full rounded-full bg-emerald-400/60 opacity-75 animate-[ping_2s_ease-in-out_infinite]" />
    <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-400/80" />
  </span>
));

// Glass surface — depth without weight
const Glass: React.FC<{ 
  children: React.ReactNode; 
  className?: string;
  intensity?: 'subtle' | 'medium' | 'strong';
}> = ({ children, className = '', intensity = 'medium' }) => {
  const intensityMap = {
    subtle: 'bg-white/[0.02] border-white/[0.04]',
    medium: 'bg-white/[0.03] border-white/[0.06]',
    strong: 'bg-white/[0.05] border-white/[0.08]',
  };
  
  return (
    <div className={`
      ${intensityMap[intensity]}
      backdrop-blur-2xl backdrop-saturate-150
      border rounded-2xl
      shadow-[0_8px_32px_rgba(0,0,0,0.12),inset_0_1px_0_rgba(255,255,255,0.04)]
      ${className}
    `}>
      {children}
    </div>
  );
};

// =======================================================================================
// Header Components (Unchanged)
// =======================================================================================

const Logo = React.memo(() => (
  <div className="flex items-center gap-3 cursor-pointer group select-none">
    <div className="relative">
      {/* Ambient glow */}
      <div className="absolute inset-0 bg-white/20 rounded-xl blur-xl opacity-0 group-hover:opacity-100 transition-opacity duration-700" />
      
      {/* Mark */}
      <div className="relative w-9 h-9 bg-gradient-to-br from-white to-white/90 rounded-xl flex items-center justify-center shadow-[0_2px_8px_rgba(0,0,0,0.15),0_0_0_1px_rgba(255,255,255,0.1)] group-hover:shadow-[0_4px_20px_rgba(255,255,255,0.2)] group-hover:scale-105 transition-all duration-500">
        <span className="text-black font-black text-lg tracking-tighter">S</span>
      </div>
    </div>
    
    {/* Wordmark */}
    <div className="hidden sm:block">
      <span className="font-bold text-[17px] tracking-tight text-white">
        Sharp Edge
      </span>
    </div>
  </div>
));

const NavItem: React.FC<{ label: string; isActive?: boolean }> = ({ label, isActive }) => (
  <a
    href="#"
    className={`
      relative px-4 py-2 text-[13px] font-medium rounded-full
      transition-all duration-300
      ${isActive 
        ? 'text-white' 
        : 'text-white/50 hover:text-white/80'
      }
    `}
  >
    {label}
    {isActive && (
      <span className="absolute inset-0 bg-white/[0.08] rounded-full" />
    )}
  </a>
);

const DesktopNav = React.memo(() => (
  <nav className="hidden lg:flex items-center gap-1">
    {['Matches', 'Standings', 'Insights', 'News'].map((item, i) => (
      <NavItem key={item} label={item} isActive={i === 0} />
    ))}
  </nav>
));

interface LiveCounterProps {
  count: number;
  onClick?: () => void;
}

const LiveCounter = React.memo(({ count, onClick }: LiveCounterProps) => {
  if (count === 0) return null;

  return (
    <button
      onClick={onClick}
      className="
        hidden sm:flex items-center gap-2 px-3 py-2 rounded-full
        bg-emerald-500/[0.05] border border-emerald-500/10
        hover:bg-emerald-500/[0.08] hover:border-emerald-500/15
        transition-all duration-300
        group
      "
    >
      <LivePulse />
      <span className="text-emerald-400/70 text-xs font-medium tracking-wide">
        {count} Live
      </span>
    </button>
  );
});

const SearchTrigger = React.memo(({ onClick }: { onClick: () => void }) => (
  <button
    onClick={onClick}
    className="
      hidden md:flex items-center gap-3
      bg-white/[0.04] hover:bg-white/[0.06]
      border border-white/[0.06] hover:border-white/[0.1]
      rounded-xl px-4 py-2.5 w-64
      transition-all duration-300
      group
    "
  >
    <Search className="w-4 h-4 text-white/30 group-hover:text-white/50 transition-colors" />
    <span className="text-sm text-white/30 group-hover:text-white/50 flex-1 text-left transition-colors">
      Search...
    </span>
    <kbd className="text-[10px] font-mono text-white/20 bg-white/[0.04] px-1.5 py-0.5 rounded border border-white/[0.06]">
      ⌘K
    </kbd>
  </button>
));

interface UserControlsProps {
  onOpenCmdk: () => void;
  onOpenAuth: () => void;
  onSignOut: () => void;
  user: SupabaseUser | null;
  liveCount: number;
}

const UserControls = React.memo(({ onOpenCmdk, onOpenAuth, onSignOut, user, liveCount }: UserControlsProps) => (
  <div className="flex items-center gap-2">
    <LiveCounter count={liveCount} />
    <SearchTrigger onClick={onOpenCmdk} />

    {user ? (
      <button
        onClick={onSignOut}
        className="
          w-9 h-9 rounded-xl
          bg-gradient-to-br from-violet-500 to-purple-600
          flex items-center justify-center
          text-xs font-bold text-white
          shadow-[0_2px_8px_rgba(139,92,246,0.3)]
          hover:shadow-[0_4px_16px_rgba(139,92,246,0.4)]
          hover:scale-105
          transition-all duration-300
        "
        title="Sign Out"
      >
        {user.email?.[0].toUpperCase()}
      </button>
    ) : (
      <button
        onClick={onOpenAuth}
        className="
          flex items-center gap-2 px-4 py-2.5 rounded-xl
          bg-white text-black
          text-xs font-semibold
          shadow-[0_2px_8px_rgba(255,255,255,0.1)]
          hover:shadow-[0_4px_16px_rgba(255,255,255,0.15)]
          hover:scale-[1.02]
          active:scale-[0.98]
          transition-all duration-200
        "
      >
        <LogIn size={14} />
        <span className="hidden sm:inline">Sign In</span>
      </button>
    )}
  </div>
));

// =======================================================================================
// Sport Selector (Unchanged)
// =======================================================================================

interface SportTabProps {
  sport: Sport;
  isActive: boolean;
  liveCount: number;
  onClick: () => void;
}

const SportTab = React.memo(({ sport, isActive, liveCount, onClick }: SportTabProps) => (
  <button
    onClick={onClick}
    className={`
      relative py-4 px-1 text-[11px] font-semibold tracking-wider uppercase
      whitespace-nowrap transition-all duration-300
      ${isActive ? 'text-white' : 'text-white/40 hover:text-white/60'}
    `}
  >
    <span className="flex items-center gap-2">
      {SPORT_DISPLAY_NAMES[sport]}
      {liveCount > 0 && (
        <span className={`
          px-1.5 py-0.5 rounded text-[9px] font-bold tabular-nums
          transition-all duration-300
          ${isActive
            ? 'bg-emerald-500/[0.08] text-emerald-400/70'
            : 'bg-white/[0.04] text-white/30'
          }
        `}>
          {liveCount}
        </span>
      )}
    </span>
    
    {/* Active indicator — subtle line */}
    <span className={`
      absolute bottom-0 left-0 right-0 h-[2px] rounded-full
      transition-all duration-300 origin-center
      ${isActive 
        ? 'bg-white scale-x-100' 
        : 'bg-transparent scale-x-0'
      }
    `} />
  </button>
));

interface SportSelectorProps {
  selectedSport: Sport;
  onSelectSport: (sport: Sport) => void;
  liveCounts: Record<Sport, number>;
}

const SportSelector = React.memo(({ selectedSport, onSelectSport, liveCounts }: SportSelectorProps) => (
  <div className="border-b border-white/[0.04]">
    <div className="max-w-7xl mx-auto px-4 flex gap-6 overflow-x-auto no-scrollbar">
      {ORDERED_SPORTS.map(sport => (
        <SportTab
          key={sport}
          sport={sport}
          isActive={selectedSport === sport}
          liveCount={liveCounts[sport] || 0}
          onClick={() => onSelectSport(sport)}
        />
      ))}
    </div>
  </div>
));

// =======================================================================================
// Header Assembly (Unchanged structure, relies on fixed positioning)
// =======================================================================================

interface AppHeaderProps {
  selectedSport: Sport;
  setSelectedSport: (sport: Sport) => void;
  onOpenCmdk: () => void;
  onOpenAuth: () => void;
  onSignOut: () => void;
  user: SupabaseUser | null;
  liveCount: number;
  liveCounts: Record<Sport, number>;
}

const AppHeader = React.memo((props: AppHeaderProps) => (
  <header className="fixed top-0 w-full z-40">
    {/* Frosted glass effect */}
    <div className="absolute inset-0 bg-[#0a0a0a]/80 backdrop-blur-2xl backdrop-saturate-150 border-b border-white/[0.04]" />
    
    <div className="relative">
      <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
        <div className="flex items-center gap-8">
          <button className="lg:hidden p-2 text-white/50 hover:text-white/80 transition-colors" aria-label="Menu">
            <Menu size={22} />
          </button>
          <Logo />
          <DesktopNav />
        </div>
        <UserControls
          onOpenCmdk={props.onOpenCmdk}
          onOpenAuth={props.onOpenAuth}
          onSignOut={props.onSignOut}
          user={props.user}
          liveCount={props.liveCount}
        />
      </div>
      <SportSelector
        selectedSport={props.selectedSport}
        onSelectSport={props.setSelectedSport}
        liveCounts={props.liveCounts}
      />
    </div>
  </header>
));

// =======================================================================================
// Sidebar Widgets (Internal components unchanged)
// =======================================================================================

interface UpcomingWidgetProps {
  matches: Match[];
  onSelectMatch: (match: Match) => void;
  getMatchStatusType: (match: Match) => MatchStatusType;
}

// Compact upcoming game row - mirrors FinalGameRow
const UpcomingGameRow = React.memo(({ 
  match, 
  onSelect 
}: { 
  match: Match; 
  onSelect: (match: Match) => void;
}) => {
  const startTime = new Date(match.startTime);
  const timeStr = startTime.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

  return (
    <button
      onClick={() => onSelect(match)}
      className="
        w-full flex items-center gap-2 py-2.5 px-1
        hover:bg-white/[0.03] rounded-lg
        transition-colors duration-150
        text-left group
      "
    >
      {/* Time */}
      <span className="text-[10px] text-white/30 tabular-nums w-14 flex-shrink-0">
        {timeStr}
      </span>
      
      {/* Teams */}
      <div className="flex-1 min-w-0 flex items-center gap-1.5">
        <img src={match.homeTeam.logo} className="w-4 h-4 object-contain flex-shrink-0" alt="" />
        <span className="text-[12px] text-white/60 font-medium truncate group-hover:text-white/80 transition-colors">
          {match.homeTeam.shortName}
        </span>
        <span className="text-white/20 text-[10px]">–</span>
        <span className="text-[12px] text-white/60 font-medium truncate group-hover:text-white/80 transition-colors">
          {match.awayTeam.shortName}
        </span>
        <img src={match.awayTeam.logo} className="w-4 h-4 object-contain flex-shrink-0" alt="" />
      </div>
    </button>
  );
});

// Section within upcoming
const UpcomingSection = React.memo(({ 
  label, 
  matches, 
  onSelectMatch 
}: { 
  label: string;
  matches: Match[]; 
  onSelectMatch: (match: Match) => void;
}) => {
  if (matches.length === 0) return null;
  
  return (
    <div className="mb-4 last:mb-0">
      <p className="text-[9px] font-medium text-white/20 uppercase tracking-[0.2em] mb-2 px-1">
        {label}
      </p>
      <div className="space-y-0.5">
        {matches.map(match => (
          <UpcomingGameRow 
            key={match.id} 
            match={match} 
            onSelect={onSelectMatch} 
          />
        ))}
      </div>
    </div>
  );
});

// Upcoming Widget - organized by time blocks
const UpcomingWidget = React.memo(({ matches, onSelectMatch, getMatchStatusType }: UpcomingWidgetProps) => {
  const organizedUpcoming = useMemo(() => {
    const now = new Date();
    const oneHour = new Date(now.getTime() + 60 * 60 * 1000);
    const tonight = new Date(now);
    tonight.setHours(23, 59, 59, 999);
    
    const upcoming = matches
      .filter(m => getMatchStatusType(m) === 'UPCOMING')
      .sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime());
    
    // Starting soon (within 1 hour)
    const soon = upcoming.filter(m => {
      const start = new Date(m.startTime);
      return start <= oneHour;
    }).slice(0, 4);
    
    // Later today (1+ hours but today)
    const soonIds = new Set(soon.map(m => m.id));
    const later = upcoming.filter(m => {
      if (soonIds.has(m.id)) return false;
      const start = new Date(m.startTime);
      return start <= tonight;
    }).slice(0, 4);
    
    // Tomorrow
    const todayIds = new Set([...soon, ...later].map(m => m.id));
    const tomorrow = upcoming.filter(m => {
      if (todayIds.has(m.id)) return false;
      const start = new Date(m.startTime);
      const tomorrowEnd = new Date(tonight);
      tomorrowEnd.setDate(tomorrowEnd.getDate() + 1);
      return start <= tomorrowEnd;
    }).slice(0, 3);
    
    return { soon, later, tomorrow };
  }, [matches, getMatchStatusType]);

  const totalCount = organizedUpcoming.soon.length + organizedUpcoming.later.length + organizedUpcoming.tomorrow.length;
  
  if (totalCount === 0) return null;

  return (
    <div className="bg-white/[0.015] border border-white/[0.03] rounded-2xl p-4">
      {/* Header */}
      <div className="flex items-baseline justify-between mb-4 px-1">
        <h3 className="text-[10px] font-medium text-white/30 uppercase tracking-[0.2em]">
          Upcoming
        </h3>
        <span className="text-[10px] text-white/15 tabular-nums">
          {totalCount}
        </span>
      </div>
      
      {/* Sections */}
      <UpcomingSection 
        label="Starting Soon" 
        matches={organizedUpcoming.soon} 
        onSelectMatch={onSelectMatch} 
      />
      <UpcomingSection 
        label="Later Today" 
        matches={organizedUpcoming.later} 
        onSelectMatch={onSelectMatch} 
      />
      <UpcomingSection 
        label="Tomorrow" 
        matches={organizedUpcoming.tomorrow} 
        onSelectMatch={onSelectMatch} 
      />
    </div>
  );
});

interface LeagueContextWidgetProps {
  leagues: League[];
}

// Simple row for league navigation
const LeagueRow = React.memo(({ 
  label, 
  flag, 
  href = "#" 
}: { 
  label: string; 
  flag?: string;
  href?: string;
}) => (
  <a
    href={href}
    className="
      flex items-center gap-2.5 py-2 px-1
      text-[12px] text-white/50 hover:text-white/80
      hover:bg-white/[0.03] rounded-lg
      transition-all duration-150 group
    "
  >
    {flag ? (
      <span className="text-sm opacity-60 group-hover:opacity-90 transition-opacity w-5 text-center">
        {flag}
      </span>
    ) : (
      <span className="w-5 flex justify-center">
        <span className="w-1 h-1 rounded-full bg-white/20 group-hover:bg-white/40 transition-colors" />
      </span>
    )}
    <span className="truncate font-medium">{label}</span>
  </a>
));

// Soccer leagues only
const LeagueContextWidget = React.memo(({ leagues }: LeagueContextWidgetProps) => {
  const soccerLeagues = useMemo(() => 
    leagues.filter(l => l.sport === Sport.SOCCER).slice(0, 8),
    [leagues]
  );

  if (soccerLeagues.length === 0) return null;

  return (
    <div className="bg-white/[0.015] border border-white/[0.03] rounded-2xl p-4">
      <div className="flex items-baseline justify-between mb-2 px-1">
        <h3 className="text-[10px] font-medium text-white/30 uppercase tracking-[0.2em]">
          Leagues
        </h3>
      </div>
      <nav className="space-y-0">
        {soccerLeagues.map(league => (
          <LeagueRow 
            key={league.id} 
            label={league.name} 
            flag={league.flag} 
          />
        ))}
      </nav>
    </div>
  );
});

const PremiumWidget = React.memo(() => (
  <button className="
    relative w-full p-6 rounded-2xl overflow-hidden
    bg-gradient-to-br from-violet-600/[0.08] via-purple-600/[0.04] to-transparent
    border border-white/[0.04]
    hover:border-white/[0.08]
    transition-all duration-300
    group text-left
  ">
    {/* Ambient glow */}
    <div className="absolute top-0 right-0 w-32 h-32 bg-violet-500/10 blur-[60px] rounded-full opacity-0 group-hover:opacity-100 transition-opacity duration-700" />

    <div className="relative">
      <p className="text-[10px] font-medium text-white/25 uppercase tracking-[0.2em] mb-3">
        Upgrade
      </p>
      
      <h4 className="text-[17px] font-semibold text-white tracking-tight mb-2">
        Sharp Edge Pro
      </h4>
      
      <p className="text-[13px] text-white/35 leading-relaxed mb-5">
        AI predictions. Real-time alerts. Deep analytics.
      </p>
      
      <span className="
        inline-flex items-center gap-1
        text-[11px] font-medium text-violet-400/80 
        group-hover:text-violet-400 group-hover:gap-2
        transition-all duration-300
      ">
        Learn more
        <ChevronRight size={12} />
      </span>
    </div>
  </button>
));

// =======================================================================================
// Sidebar Layouts
// =======================================================================================

interface LeftSidebarProps {
  leagues: League[];
  selectedSport: Sport;
  matches: Match[];
  onSelectMatch: (match: Match) => void;
  getMatchStatusType: (match: Match) => MatchStatusType;
}

// SCROLL UPDATE: Implemented independent scrolling and updated sticky offset.
const LeftSidebar = React.memo(({ leagues, selectedSport, matches, onSelectMatch, getMatchStatusType }: LeftSidebarProps) => (
  // Sticky container positioned using constants. Removed h-fit.
  <aside className={`hidden lg:block w-64 flex-shrink-0 sticky top-[${STICKY.SIDEBAR_TOP}] self-start`}>
    {/* Scrollable content area with max height. 'no-scrollbar' assumes a CSS utility exists. */}
    {/* Added pr-2 and pb-4 for better spacing during internal scroll. */}
    <div className={`space-y-4 overflow-y-auto max-h-[${STICKY.SIDEBAR_MAX_H}] pr-2 no-scrollbar pb-4`}>
      <UpcomingWidget matches={matches} onSelectMatch={onSelectMatch} getMatchStatusType={getMatchStatusType} />
      {selectedSport === Sport.SOCCER && (
        <LeagueContextWidget leagues={leagues} />
      )}
    </div>
  </aside>
));

// =======================================================================================
// Featured Match Card (Internal components unchanged)
// =======================================================================================

// Compact final game row - minimal, scannable
const FinalGameRow = React.memo(({ 
  match, 
  onSelect 
}: { 
  match: Match; 
  onSelect: (match: Match) => void;
}) => {
  const homeWinner = match.homeScore > match.awayScore;
  const awayWinner = match.awayScore > match.homeScore;

  return (
    <button
      onClick={() => onSelect(match)}
      className="
        w-full flex items-center gap-3 py-2.5 px-1
        hover:bg-white/[0.03] rounded-lg
        transition-colors duration-150
        text-left group
      "
    >
      {/* Home */}
      <div className={`flex items-center gap-2 flex-1 min-w-0 ${!homeWinner && homeWinner !== awayWinner ? 'opacity-40' : ''}`}>
        <img src={match.homeTeam.logo} className="w-4 h-4 object-contain flex-shrink-0" alt="" />
        <span className="text-[12px] text-white/70 font-medium truncate group-hover:text-white/90 transition-colors">
          {match.homeTeam.shortName}
        </span>
      </div>
      
      {/* Score */}
      <div className="flex items-center gap-1 tabular-nums flex-shrink-0 px-2">
        <span className={`text-[13px] font-semibold ${homeWinner ? 'text-white' : 'text-white/35'}`}>
          {match.homeScore}
        </span>
        <span className="text-white/15 text-[10px]">–</span>
        <span className={`text-[13px] font-semibold ${awayWinner ? 'text-white' : 'text-white/35'}`}>
          {match.awayScore}
        </span>
      </div>
      
      {/* Away */}
      <div className={`flex items-center gap-2 flex-1 min-w-0 justify-end ${!awayWinner && homeWinner !== awayWinner ? 'opacity-40' : ''}`}>
        <span className="text-[12px] text-white/70 font-medium truncate text-right group-hover:text-white/90 transition-colors">
          {match.awayTeam.shortName}
        </span>
        <img src={match.awayTeam.logo} className="w-4 h-4 object-contain flex-shrink-0" alt="" />
      </div>
    </button>
  );
});

// Section within finals
const FinalsSection = React.memo(({ 
  label, 
  matches, 
  onSelectMatch 
}: { 
  label: string;
  matches: Match[]; 
  onSelectMatch: (match: Match) => void;
}) => {
  if (matches.length === 0) return null;
  
  return (
    <div className="mb-4 last:mb-0">
      <p className="text-[9px] font-medium text-white/20 uppercase tracking-[0.2em] mb-2 px-1">
        {label}
      </p>
      <div className="space-y-0.5">
        {matches.map(match => (
          <FinalGameRow 
            key={match.id} 
            match={match} 
            onSelect={onSelectMatch} 
          />
        ))}
      </div>
    </div>
  );
});

// Finals Widget for right sidebar - organized by time
const FinalsWidget = React.memo(({ 
  organizedFinals, 
  onSelectMatch 
}: { 
  organizedFinals: { justEnded: Match[]; earlier: Match[]; featured: Match[] }; 
  onSelectMatch: (match: Match) => void;
}) => {
  const totalCount = organizedFinals.justEnded.length + organizedFinals.earlier.length + organizedFinals.featured.length;
  
  if (totalCount === 0) return null;

  return (
    <div className="bg-white/[0.015] border border-white/[0.03] rounded-2xl p-4">
      {/* Header */}
      <div className="flex items-baseline justify-between mb-4 px-1">
        <h3 className="text-[10px] font-medium text-white/30 uppercase tracking-[0.2em]">
          Results
        </h3>
        <span className="text-[10px] text-white/15 tabular-nums">
          {totalCount}
        </span>
      </div>
      
      {/* Sections */}
      <FinalsSection 
        label="Just Ended" 
        matches={organizedFinals.justEnded} 
        onSelectMatch={onSelectMatch} 
      />
      <FinalsSection 
        label="Earlier" 
        matches={organizedFinals.earlier} 
        onSelectMatch={onSelectMatch} 
      />
      <FinalsSection 
        label="Featured" 
        matches={organizedFinals.featured} 
        onSelectMatch={onSelectMatch} 
      />
    </div>
  );
});

const FooterInfo = React.memo(() => (
  <footer className="text-center pt-6">
    <p className="text-[10px] text-white/20 font-mono tracking-wider">
      © 2025 Sharp Edge
    </p>
  </footer>
));

interface RightSidebarProps {
  organizedFinals: { justEnded: Match[]; earlier: Match[]; featured: Match[] };
  onSelectMatch: (match: Match) => void;
}

// SCROLL UPDATE: Implemented independent scrolling and updated sticky offset.
const RightSidebar = React.memo(({ organizedFinals, onSelectMatch }: RightSidebarProps) => (
  // Sticky container positioned using constants. Removed h-fit.
  <aside className={`hidden xl:block w-80 flex-shrink-0 sticky top-[${STICKY.SIDEBAR_TOP}] self-start`}>
    {/* Scrollable content area. Added pl-2 and pb-4. */}
    <div className={`space-y-4 overflow-y-auto max-h-[${STICKY.SIDEBAR_MAX_H}] pl-2 no-scrollbar pb-4`}>
      <FinalsWidget organizedFinals={organizedFinals} onSelectMatch={onSelectMatch} />
      <PremiumWidget />
      <FooterInfo />
    </div>
  </aside>
));

// =======================================================================================
// Main Feed
// =======================================================================================

interface DateControlProps {
  selectedDate: Date;
  onChangeDate: (days: number) => void;
  isValidating: boolean;
}

// SCROLL UPDATE: Updated top offset, removed negative margins, added frosted glass.
const DateControl = React.memo(({ selectedDate, onChangeDate, isValidating }: DateControlProps) => {
  const isToday = selectedDate.toDateString() === new Date().toDateString();
  
  const formattedDate = useMemo(() => {
    if (isToday) return 'Today';
    
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    if (selectedDate.toDateString() === tomorrow.toDateString()) return 'Tomorrow';
    
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    if (selectedDate.toDateString() === yesterday.toDateString()) return 'Yesterday';
    
    return selectedDate.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
  }, [selectedDate, isToday]);

  return (
    // Sticky positioning below the header. Removed -mx-4 px-4.
    // Added backdrop-blur for visual depth.
    <div className={`
      sticky top-[${STICKY.DATE_CONTROL_TOP}] z-20 
      py-3
      bg-[#0a0a0a]/80 backdrop-blur-xl backdrop-saturate-150
      border-b border-white/[0.04]
    `}>
      <div className="flex items-center justify-between">
        {/* Date Navigation */}
        <div className="flex items-center">
          <button
            onClick={() => onChangeDate(-1)}
            className="
              w-8 h-8 flex items-center justify-center rounded-lg
              text-white/40 hover:text-white hover:bg-white/[0.04]
              active:scale-95
              transition-all duration-150
            "
            aria-label="Previous day"
          >
            <ChevronLeft size={18} />
          </button>

          <button
            onClick={() => onChangeDate(0)}
            className="
              min-w-[140px] px-4 py-1.5 mx-1
              text-center
              rounded-lg hover:bg-white/[0.04]
              active:scale-[0.98]
              transition-all duration-150
            "
            title="Go to today"
          >
            <span className="text-[15px] font-semibold text-white tracking-tight">
              {formattedDate}
            </span>
          </button>

          <button
            onClick={() => onChangeDate(1)}
            className="
              w-8 h-8 flex items-center justify-center rounded-lg
              text-white/40 hover:text-white hover:bg-white/[0.04]
              active:scale-95
              transition-all duration-150
            "
            aria-label="Next day"
          >
            <ChevronRight size={18} />
          </button>
        </div>

        {/* Sync Status */}
        <div className={`
          flex items-center gap-1.5 px-2.5 py-1 rounded-full
          text-[10px] font-medium tracking-wide
          transition-colors duration-300
          ${isValidating
            ? 'text-blue-400/70'
            : 'text-white/25'
          }
        `}>
          <RefreshCw size={10} className={isValidating ? 'animate-spin' : ''} />
          <span className="uppercase">{isValidating ? 'Syncing' : 'Live'}</span>
        </div>
      </div>
    </div>
  );
});

const ErrorState = React.memo(({ error }: { error: string }) => (
  <div className="mb-5 p-4 rounded-xl bg-red-500/[0.05] border border-red-500/10 flex items-center gap-3">
    <Activity size={14} className="text-red-400/70" />
    <p className="text-[13px] text-red-400/70">
      <span className="font-medium">Connection issue:</span> {error}
    </p>
  </div>
));

const EmptyState = React.memo(() => (
  <div className="flex flex-col items-center justify-center py-20 text-center">
    <div className="w-12 h-12 rounded-2xl bg-white/[0.03] border border-white/[0.04] flex items-center justify-center mb-4">
      <Trophy size={20} className="text-white/20" />
    </div>
    <p className="text-[13px] font-medium text-white/40">No matches scheduled</p>
    <p className="text-[11px] text-white/20 mt-1">Try another date</p>
  </div>
));

interface MatchFeedProps {
  selectedDate: Date;
  changeDate: (days: number) => void;
  isValidating: boolean;
  error: string | null;
  matches: Match[];
  isLoading: boolean;
  onSelectMatch: (match: Match) => void;
  pinnedMatchIds: string[];
  onTogglePin: (id: string, e: React.MouseEvent | React.KeyboardEvent) => void;
  leagues: League[];
  isMatchLive: (match: Match) => boolean;
  isMatchFinal: (match: Match) => boolean;
}

// Compact live match card for the live banner
const LiveMatchCard = React.memo(({ 
  match, 
  onSelect 
}: { 
  match: Match; 
  onSelect: (match: Match) => void;
}) => (
  <button
    onClick={() => onSelect(match)}
    className="
      flex items-center gap-4 px-4 py-3
      bg-white/[0.02] border border-white/[0.04] rounded-xl
      hover:bg-white/[0.04] hover:border-white/[0.08]
      active:scale-[0.98]
      transition-all duration-150
      flex-shrink-0
    "
  >
    {/* Home */}
    <div className="flex items-center gap-2">
      <img src={match.homeTeam.logo} className="w-5 h-5 object-contain" alt="" />
      <span className="text-[13px] text-white/70 font-medium w-10 truncate">
        {match.homeTeam.shortName}
      </span>
    </div>
    
    {/* Score */}
    <div className="flex items-center gap-1.5 tabular-nums">
      <span className="text-[15px] font-bold text-white w-5 text-right">{match.homeScore}</span>
      <span className="text-white/20 text-xs">-</span>
      <span className="text-[15px] font-bold text-white w-5 text-left">{match.awayScore}</span>
    </div>
    
    {/* Away */}
    <div className="flex items-center gap-2">
      <span className="text-[13px] text-white/70 font-medium w-10 truncate text-right">
        {match.awayTeam.shortName}
      </span>
      <img src={match.awayTeam.logo} className="w-5 h-5 object-contain" alt="" />
    </div>
    
    {/* Time */}
    {match.minute && (
      <span className="text-[10px] font-mono text-emerald-400/60 tabular-nums ml-1">
        {match.minute}'
      </span>
    )}
  </button>
));

// Live games banner - horizontal scroll
// SCROLL UPDATE: Updated top offset, removed negative margins and mb-4, added frosted glass.
const LiveBanner = React.memo(({ 
  matches, 
  onSelectMatch 
}: { 
  matches: Match[]; 
  onSelectMatch: (match: Match) => void;
}) => {
  if (matches.length === 0) return null;

  return (
    // Sticky positioning below DateControl. Removed -mx-4 px-4 and mb-4.
    <div className={`
      sticky top-[${STICKY.LIVE_BANNER_TOP}] z-10
      py-3
      bg-[#0a0a0a]/80 backdrop-blur-xl backdrop-saturate-150
      border-b border-white/[0.04]
    `}>
      {/* Header */}
      <div className="flex items-center gap-2.5 mb-3 px-1">
        <LivePulse />
        <span className="text-[10px] font-medium text-white/30 uppercase tracking-[0.2em]">
          In Progress
        </span>
      </div>
      
      {/* Scrollable cards. Removed -mx-4 px-4. */}
      <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
        {matches.map(match => (
          <LiveMatchCard 
            key={match.id} 
            match={match} 
            onSelect={onSelectMatch} 
          />
        ))}
      </div>
    </div>
  );
});

// SCROLL UPDATE: Restructured padding to prevent jumps and ensure smooth stacking.
const MatchFeed = React.memo((props: MatchFeedProps) => {
  // Separate live matches from the rest
  const liveMatches = useMemo(() => 
    props.matches.filter(props.isMatchLive),
    [props.matches, props.isMatchLive]
  );
  
  // Non-live matches for the main list
  const scheduledMatches = useMemo(() => 
    props.matches.filter(m => !props.isMatchLive(m)),
    [props.matches, props.isMatchLive]
  );

  const hasNoMatches = scheduledMatches.length === 0 && liveMatches.length === 0 && !props.isLoading && !props.error;

  return (
    // Added pt-4 (16px) to the main container. 
    // This creates the initial gap to align the feed start (DateControl) with the sidebars (at 128px).
    // This padding scrolls away naturally before DateControl sticks (at 112px), preventing jumps.
    <main className="flex-1 min-w-0 pt-4">
      {/* Sticky Element 1: Date Navigation */}
      <DateControl
        selectedDate={props.selectedDate}
        onChangeDate={props.changeDate}
        isValidating={props.isValidating}
      />

      {/* Sticky Element 2: Live Games (if present) */}
      {/* Placed immediately after DateControl for correct stacking calculation */}
      {liveMatches.length > 0 && (
        <LiveBanner matches={liveMatches} onSelectMatch={props.onSelectMatch} />
      )}

      {/* Content Area */}
      {/* pt-4 provides consistent spacing below the sticky elements (whether DateControl or LiveBanner) */}
      <div className="pt-4 space-y-0">
        {/* Error State */}
        {props.error && <ErrorState error={props.error} />}

        {/* Main Schedule (Scrolls) */}
        {hasNoMatches ? (
          <EmptyState />
        ) : scheduledMatches.length > 0 ? (
          <MatchList
            leagues={props.leagues}
            matches={scheduledMatches}
            onSelectMatch={props.onSelectMatch}
            isLoading={props.isLoading}
            pinnedMatchIds={props.pinnedMatchIds}
            onTogglePin={props.onTogglePin}
            isMatchLive={props.isMatchLive}
            isMatchFinal={props.isMatchFinal}
          />
        ) : null}
      </div>
    </main>
  );
});

// =======================================================================================
// App Root
// =======================================================================================

const App: React.FC = () => {
  const state = useAppState();

  // Match Details View (Unchanged)
  if (state.selectedMatch) {
    return (
      <div className="bg-[#0a0a0a] min-h-screen font-sans text-white antialiased">
        <MatchDetails
          match={state.selectedMatch}
          onBack={() => state.handleSelectMatch(null)}
          isLive={state.isMatchLive(state.selectedMatch)}
          isFinal={state.isMatchFinal(state.selectedMatch)}
        />
        <ChatWidget currentMatch={state.selectedMatch} />
        <AuthModal isOpen={state.isAuthModalOpen} onClose={() => state.setAuthModalOpen(false)} />
      </div>
    );
  }

  // Main Dashboard
  return (
    <div className="bg-[#0a0a0a] min-h-screen font-sans text-white antialiased selection:bg-violet-500/20 selection:text-violet-200">
      
      {/* Modals */}
      <AuthModal isOpen={state.isAuthModalOpen} onClose={() => state.setAuthModalOpen(false)} />
      <CommandPalette
        matches={state.matches}
        isOpen={state.isCmdkOpen}
        onClose={() => state.setCmdkOpen(false)}
        onSelect={state.handleSelectMatch}
      />
      <ChatWidget currentMatch={null} />

      {/* Header */}
      <AppHeader
        selectedSport={state.selectedSport}
        setSelectedSport={state.setSelectedSport}
        onOpenCmdk={() => state.setCmdkOpen(true)}
        onOpenAuth={() => state.setAuthModalOpen(true)}
        onSignOut={state.handleSignOut}
        user={state.user}
        liveCount={state.liveMatches.length}
        liveCounts={state.liveCountsBySport}
      />

      {/* Main Layout */}
      {/* SCROLL UPDATE: Updated pt-[104px] to use the calculated constant (112px) */}
      <div className={`max-w-7xl mx-auto flex flex-col lg:flex-row lg:items-start pt-[${STICKY.HEADER_H}] px-4 gap-6 pb-20`}>
        <LeftSidebar
          leagues={LEAGUES}
          selectedSport={state.selectedSport}
          matches={state.matches}
          onSelectMatch={state.handleSelectMatch}
          getMatchStatusType={state.getMatchStatusType}
        />

        <MatchFeed
          selectedDate={state.selectedDate}
          changeDate={state.changeDate}
          isValidating={state.isValidating}
          error={state.error}
          matches={state.filteredMatches}
          isLoading={state.isLoading}
          onSelectMatch={state.handleSelectMatch}
          pinnedMatchIds={state.pinnedMatchIds}
          onTogglePin={state.togglePin}
          leagues={LEAGUES}
          isMatchLive={state.isMatchLive}
          isMatchFinal={state.isMatchFinal}
        />

        <RightSidebar
          organizedFinals={state.organizedFinals}
          onSelectMatch={state.handleSelectMatch}
        />
      </div>
    </div>
  );
};

export default App;