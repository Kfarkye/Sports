/**
 * CommandPalette.tsx
 *
 * A centralized, accessible, and performant command interface for searching
 * and navigating between live matches.
 */

import React, { useEffect, useState, useRef, useMemo, useCallback, KeyboardEvent } from 'react';
import { Search, ArrowRight, Zap } from 'lucide-react';
import { Match, MatchStatus } from '../types';

// ============================================================================
// Configuration Constants
// ============================================================================

const MAX_RESULTS = 5;
const FOCUS_DELAY = 50; // Milliseconds before focusing the input after opening

// ============================================================================
// Type Definitions
// ============================================================================

interface CommandPaletteProps {
  matches: Match[];
  onSelect: (match: Match) => void;
  isOpen: boolean;
  onClose: () => void;
}

interface MatchItemProps {
  match: Match;
  isActive: boolean;
  onSelect: (match: Match) => void;
  onMouseEnter: () => void;
  id: string; // Required for aria-activedescendant
}

// ============================================================================
// Helper Components (Memoized for Performance)
// ============================================================================

/**
 * Renders a stylized keyboard key hint (Kbd).
 */
const Kbd: React.FC<{ children: React.ReactNode }> = React.memo(({ children }) => (
  <kbd className="text-[11px] bg-slate-800 text-slate-400 px-1.5 py-0.5 rounded font-mono border border-slate-700 shadow-sm select-none">
    {children}
  </kbd>
));
Kbd.displayName = 'Kbd';

/**
 * Renders the overlapping team logos.
 */
const TeamLogos: React.FC<{ homeLogo: string; awayLogo: string }> = React.memo(({ homeLogo, awayLogo }) => (
  <div className="flex -space-x-2">
    {/* Added ring matching the background for better visual separation */}
    <img src={homeLogo} alt="Home team logo" className="w-6 h-6 object-contain z-10 ring-2 ring-[#1A1A1A] rounded-full" />
    <img src={awayLogo} alt="Away team logo" className="w-6 h-6 object-contain ring-2 ring-[#1A1A1A] rounded-full" />
  </div>
));
TeamLogos.displayName = 'TeamLogos';

/**
 * Renders the LIVE status badge with an icon.
 */
const LiveBadge: React.FC = React.memo(() => (
  <span className="flex items-center text-red-500 text-[10px] font-bold font-mono px-1.5 py-0.5 bg-red-500/10 rounded border border-red-500/30">
    <Zap size={10} className='mr-1 fill-red-500'/> LIVE
  </span>
));
LiveBadge.displayName = 'LiveBadge';

/**
 * Renders the state when no results are found or the search is empty.
 */
const EmptyState: React.FC<{ query: string }> = React.memo(({ query }) => (
    <div className="p-10 text-center text-slate-500 text-sm font-medium">
        {query ? (
             <>No matches found for "<strong>{query}</strong>".</>
        ) : (
            'Start typing to search for games, teams, or leagues.'
        )}
    </div>
));
EmptyState.displayName = 'EmptyState';

/**
 * Renders the footer with navigation instructions.
 */
const Footer: React.FC = React.memo(() => (
    <footer className="bg-[#111] border-t border-slate-800/70 p-3 px-4 flex items-center justify-between shadow-inner">
        <span className="text-xs text-slate-500 font-medium">
            Sharp Edge Command
        </span>
        <div className="flex gap-4 text-xs text-slate-500">
            <div className="flex items-center gap-2">
                <span>Navigate</span>
                <Kbd>↑</Kbd>
                <Kbd>↓</Kbd>
            </div>
            <div className="flex items-center gap-2">
                <span>Select</span>
                <Kbd>↵</Kbd>
            </div>
        </div>
    </footer>
));
Footer.displayName = 'Footer';

/**
 * Renders a single match result.
 * Uses <li> for semantic correctness within the listbox (ul).
 */
const MatchItem = React.memo(({ match, isActive, onSelect, onMouseEnter, id }: MatchItemProps) => {
  const handleClick = useCallback(() => {
    onSelect(match);
  }, [match, onSelect]);

  // Dynamic styling based on active state (keyboard navigation or focused hover)
  const containerStyles = isActive ? 'bg-slate-700' : 'hover:bg-slate-800/50';
  const textStyles = isActive ? 'text-white' : 'text-slate-200 group-hover:text-white';

  return (
    <li
      id={id}
      onClick={handleClick}
      onMouseEnter={onMouseEnter}
      className={`cursor-pointer w-full text-left flex items-center justify-between p-3 rounded-lg group transition-colors duration-150 ${containerStyles}`}
      role="option"
      aria-selected={isActive}
      // Prevent the item itself from being focusable by Tab, as focus is managed by the input (A11y requirement)
      tabIndex={-1}
    >
      {/* Match Info */}
      <div className="flex items-center gap-3">
        <TeamLogos homeLogo={match.homeTeam.logo} awayLogo={match.awayTeam.logo} />
        <div>
          <div className={`text-sm font-semibold transition-colors duration-150 ${textStyles}`}>
            {match.homeTeam.shortName} <span className="text-slate-500 font-normal">vs</span> {match.awayTeam.shortName}
          </div>
          <div className="text-[10px] text-slate-500 font-mono uppercase tracking-wider">{match.leagueId}</div>
        </div>
      </div>

      {/* Match Status & Score */}
      <div className="flex items-center gap-3">
        {match.status === MatchStatus.LIVE && <LiveBadge />}
        <span className="text-xs font-mono font-bold text-slate-300">
          {match.homeScore}-{match.awayScore}
        </span>
        <ArrowRight
          size={16}
          aria-hidden="true"
          // Ensure the arrow is clearly visible when active, otherwise rely on hover animation
          className={`text-slate-600 transition-all duration-150 transform ${
            isActive
              ? 'opacity-100 text-white translate-x-0'
              : 'opacity-0 group-hover:opacity-100 group-hover:text-white group-hover:translate-x-0 -translate-x-2'
          }`}
        />
      </div>
    </li>
  );
});
MatchItem.displayName = 'MatchItem';

// ============================================================================
// Main Component
// ============================================================================

const CommandPalette: React.FC<CommandPaletteProps> = ({ matches, onSelect, isOpen, onClose }) => {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const resultsRef = useRef<HTMLUListElement>(null);

  // --- Data Filtering (Memoized) ---

  const filteredMatches = useMemo(() => {
    // Return top results immediately if the query is empty (Discovery)
    if (!query) {
        return matches.slice(0, MAX_RESULTS);
    }

    const lowerCaseQuery = query.toLowerCase();
    return matches.filter(m =>
      m.homeTeam.name.toLowerCase().includes(lowerCaseQuery) ||
      m.awayTeam.name.toLowerCase().includes(lowerCaseQuery) ||
      m.leagueId.toLowerCase().includes(lowerCaseQuery)
    ).slice(0, MAX_RESULTS);
  }, [matches, query]);

  // --- Effects ---

  // Handle focus management, state reset, and body scroll lock
  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), FOCUS_DELAY);
      document.body.style.overflow = 'hidden'; // Lock body scroll
    } else {
      setQuery('');
      // Reset index when closed, although the next effect also handles this on query change
      setActiveIndex(0); 
      document.body.style.overflow = 'unset'; // Unlock body scroll
    }
    // Cleanup ensures scroll is unlocked if component unmounts while open
    return () => {
        document.body.style.overflow = 'unset';
    }
  }, [isOpen]);

  // Reset active index to the top whenever the query changes
  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  // Ensure the active item is scrolled into view when navigating via keyboard
  useEffect(() => {
    if (resultsRef.current && isOpen && filteredMatches.length > 0) {
        const activeElement = resultsRef.current.children[activeIndex] as HTMLElement;
        if (activeElement) {
            // Use 'nearest' to minimize unnecessary scrolling
            activeElement.scrollIntoView({ block: 'nearest' });
        }
    }
  }, [activeIndex, isOpen, filteredMatches.length]);

  // --- Event Handlers ---

  const handleSelect = useCallback((match: Match) => {
    onSelect(match);
    onClose();
  }, [onSelect, onClose]);

  // Enhanced keyboard navigation handler
  const handleKeyDown = useCallback((e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
    }

    const count = filteredMatches.length;
    if (count === 0) return;

    switch (e.key) {
      case 'Enter':
        if (activeIndex >= 0 && activeIndex < count) {
          e.preventDefault();
          handleSelect(filteredMatches[activeIndex]);
        }
        break;
      case 'ArrowDown':
        e.preventDefault(); // Prevent cursor movement in the input field
        // Cycle forward using modulo arithmetic
        setActiveIndex(prev => (prev + 1) % count);
        break;
      case 'ArrowUp':
        e.preventDefault(); // Prevent cursor movement in the input field
        // Cycle backward
        setActiveIndex(prev => (prev - 1 + count) % count);
        break;
    }
  }, [filteredMatches, activeIndex, onClose, handleSelect]);

  // Handle synchronization between mouse hover and keyboard navigation
  const handleMouseEnter = useCallback((index: number) => {
    setActiveIndex(index);
  }, []);

  // --- Rendering ---

  if (!isOpen) return null;

  const isExpanded = filteredMatches.length > 0;

  return (
    // Main container and positioning
    <div
        className="fixed inset-0 z-50 flex items-start justify-center pt-[15vh] px-4 sm:px-0"
        role="dialog"
        aria-modal="true"
        aria-label="Search Matches Command Palette"
    >

      {/* Backdrop Overlay */}
      <div
        className="absolute inset-0 bg-black/70 backdrop-blur-sm transition-opacity duration-200"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Modal Container */}
      {/* Increased max-width slightly (max-w-xl) and refined colors/borders */}
      <div className="relative w-full max-w-xl bg-[#1A1A1A] border border-slate-700/60 rounded-xl shadow-2xl overflow-hidden transform transition-all duration-150 ease-out animate-in fade-in zoom-in-95">

        {/* Search Input Header */}
        <header className="flex items-center px-4 border-b border-slate-800">
          <Search className="w-5 h-5 text-slate-500 mr-3" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            // h-14 provides a comfortable input area
            className="w-full bg-transparent border-none h-14 text-base text-white placeholder-slate-500 focus:outline-none focus:ring-0"
            placeholder="Search teams, leagues, or matches..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            // Implementing ARIA combobox pattern on the input
            role="combobox"
            aria-expanded={isExpanded}
            aria-autocomplete="list"
            aria-controls="command-palette-results"
            // Inform screen readers which item is currently active (Crucial A11y step)
            aria-activedescendant={isExpanded ? `result-item-${activeIndex}` : undefined}
            spellCheck={false}
            autoComplete="off"
          />
          <Kbd>ESC</Kbd>
        </header>

        {/* Results Area */}
        {/* Added scroll-smooth for better visual feedback during keyboard navigation */}
        <section className="max-h-[320px] overflow-y-auto p-2 scroll-smooth">
          {filteredMatches.length === 0 ? (
            <EmptyState query={query} />
          ) : (
            <ul
                id="command-palette-results"
                role="listbox"
                ref={resultsRef}
            >
                {filteredMatches.map((match, idx) => (
                <MatchItem
                    key={match.id}
                    // Assign ID for aria-activedescendant linkage
                    id={`result-item-${idx}`}
                    match={match}
                    isActive={idx === activeIndex}
                    onSelect={handleSelect}
                    onMouseEnter={() => handleMouseEnter(idx)}
                />
                ))}
            </ul>
          )}
        </section>

        {/* Footer */}
        <Footer />
      </div>
    </div>
  );
};

// Memoize the main component as a final optimization
export default React.memo(CommandPalette);