
import { League, Sport } from './types';

export const US_SPORT_DIVISIONS: Record<string, string[]> = {
    [Sport.NFL]: ['AFC North', 'AFC South', 'AFC East', 'AFC West', 'NFC North', 'NFC South', 'NFC East', 'NFC West'],
    [Sport.NBA]: ['Atlantic', 'Central', 'Southeast', 'Northwest', 'Pacific', 'Southwest'],
    [Sport.BASEBALL]: ['AL East', 'AL Central', 'AL West', 'NL East', 'NL Central', 'NL West'],
    [Sport.HOCKEY]: ['Atlantic', 'Metropolitan', 'Central', 'Pacific'],
    [Sport.COLLEGE_FOOTBALL]: ['SEC', 'Big Ten', 'ACC', 'Big 12', 'Pac-12', 'AAC', 'Mountain West', 'Sun Belt'],
    [Sport.COLLEGE_BASKETBALL]: ['ACC', 'Big 12', 'Big East', 'Big Ten', 'Pac-12', 'SEC', 'WCC', 'AAC'],
    [Sport.MMA]: ['Heavyweight', 'Light Heavyweight', 'Middleweight', 'Welterweight', 'Lightweight', 'Featherweight', 'Bantamweight'],
    [Sport.TENNIS]: ['Grand Slam', 'ATP 1000', 'ATP 500', 'WTA 1000', 'WTA 500'],
    [Sport.GOLF]: ['Majors', 'FedEx Cup', 'DP World Tour']
};

export const LEAGUES: League[] = [
  // American Football (Top US Priority)
  { id: 'nfl', name: 'NFL', country: 'USA', flag: '🇺🇸', sport: Sport.NFL, apiEndpoint: 'football/nfl', oddsKey: 'americanfootball_nfl' },
  { id: 'college-football', name: 'NCAA Football', country: 'USA', flag: '🇺🇸', sport: Sport.COLLEGE_FOOTBALL, apiEndpoint: 'football/college-football', oddsKey: 'americanfootball_ncaaf' },

  // Basketball (Second US Priority)
  { id: 'nba', name: 'NBA', country: 'USA', flag: '🇺🇸', sport: Sport.NBA, apiEndpoint: 'basketball/nba', oddsKey: 'basketball_nba' },
  { id: 'mens-college-basketball', name: 'NCAA Men\'s', country: 'USA', flag: '🇺🇸', sport: Sport.COLLEGE_BASKETBALL, apiEndpoint: 'basketball/mens-college-basketball', oddsKey: 'basketball_ncaab' },

  // Baseball
  { id: 'mlb', name: 'MLB', country: 'USA', flag: '🇺🇸', sport: Sport.BASEBALL, apiEndpoint: 'baseball/mlb', oddsKey: 'baseball_mlb' },

  // Hockey
  { id: 'nhl', name: 'NHL', country: 'USA', flag: '🇺🇸', sport: Sport.HOCKEY, apiEndpoint: 'hockey/nhl', oddsKey: 'icehockey_nhl' },

  // Soccer (Global Football)
  { id: 'eng.1', name: 'Premier League', country: 'England', flag: '🇬🇧', sport: Sport.SOCCER, apiEndpoint: 'soccer/eng.1', oddsKey: 'soccer_epl' },
  { id: 'usa.1', name: 'MLS', country: 'USA', flag: '🇺🇸', sport: Sport.SOCCER, apiEndpoint: 'soccer/usa.1', oddsKey: 'soccer_usa_mls' },
  { id: 'uefa.champions', name: 'Champions League', country: 'Europe', flag: '🇪🇺', sport: Sport.SOCCER, apiEndpoint: 'soccer/uefa.champions', oddsKey: 'soccer_uefa_champs_league' },
  { id: 'esp.1', name: 'La Liga', country: 'Spain', flag: '🇪🇸', sport: Sport.SOCCER, apiEndpoint: 'soccer/esp.1', oddsKey: 'soccer_spain_la_liga' },
  { id: 'mex.1', name: 'Liga MX', country: 'Mexico', flag: '🇲🇽', sport: Sport.SOCCER, apiEndpoint: 'soccer/mex.1' },

  // MMA
  { id: 'ufc', name: 'UFC', country: 'Global', flag: '🥊', sport: Sport.MMA, apiEndpoint: 'mma/ufc', oddsKey: 'mma_mixed_martial_arts' },
  
  // Golf
  { id: 'pga', name: 'PGA Tour', country: 'Global', flag: '⛳', sport: Sport.GOLF, apiEndpoint: 'golf/pga' },

  // Tennis
  { id: 'atp', name: 'ATP Tennis', country: 'Global', flag: '🎾', sport: Sport.TENNIS, apiEndpoint: 'tennis/atp' },
  { id: 'wta', name: 'WTA Tennis', country: 'Global', flag: '🎾', sport: Sport.TENNIS, apiEndpoint: 'tennis/wta' },
];