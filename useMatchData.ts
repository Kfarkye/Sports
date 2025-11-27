
import { useState, useEffect, useRef } from 'react';
import { Match, League } from '../types';
import { fetchAllMatches } from '../services/espnService';
import { mergeOddsIntoMatches } from '../services/oddsService';

// Simple in-memory cache to prevent layout thrashing
const MATCH_CACHE = new Map<string, { data: Match[], timestamp: number }>();
const CACHE_DURATION = 60000; // 1 minute cache validity

export const useMatchData = (leagues: League[], date: Date) => {
  const [data, setData] = useState<Match[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isValidating, setIsValidating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Use local YYYY-MM-DD to match the service logic and avoid UTC mismatch issues
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const dateKey = `${year}-${month}-${day}`;

  useEffect(() => {
    const fetchData = async () => {
      // 1. Check Cache first (Optimistic UI)
      const cached = MATCH_CACHE.get(dateKey);
      if (cached) {
        setData(cached.data);
        setIsLoading(false);
        // If cache is fresh, don't revalidate immediately
        if (Date.now() - cached.timestamp < CACHE_DURATION) {
          return;
        }
      }

      // 2. Fetch fresh data (Revalidation)
      setIsValidating(true);
      try {
        // Step A: Fetch Basic Match Data from ESPN
        const freshData = await fetchAllMatches(leagues, date);
        
        // Optimistic update with basic data before waiting for odds
        setData(freshData);

        // Step B: Fetch and Merge Odds (Side Effect)
        // Identify active leagues in the current dataset to minimize API calls
        const activeLeagueIds = new Set(freshData.map(m => m.leagueId));
        const activeLeagueKeys = leagues
            .filter(l => activeLeagueIds.has(l.id) && l.oddsKey)
            .map(l => l.oddsKey as string);
        
        if (activeLeagueKeys.length > 0) {
            const dataWithOdds = await mergeOddsIntoMatches(freshData, activeLeagueKeys);
            setData(dataWithOdds);
            // Update cache with the odds-enriched data
            MATCH_CACHE.set(dateKey, { data: dataWithOdds, timestamp: Date.now() });
        } else {
            // No odds needed, just cache basic data
            MATCH_CACHE.set(dateKey, { data: freshData, timestamp: Date.now() });
        }

        setError(null);
      } catch (err) {
        console.error("Failed to fetch matches", err);
        setError("Failed to load live data");
      } finally {
        setIsLoading(false);
        setIsValidating(false);
      }
    };

    fetchData();

    // Poll for updates if it's today's date
    const isToday = new Date().toDateString() === date.toDateString();
    let interval: any;
    
    if (isToday) {
      interval = setInterval(fetchData, 30000); // Poll every 30s
    }

    return () => clearInterval(interval);
  }, [dateKey]);

  return { matches: data, isLoading, isValidating, error };
};