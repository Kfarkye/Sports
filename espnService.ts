import { League, Match, MatchStatus, Sport, Team, MatchEvent } from '../types';

const BASE_URL = 'https://site.api.espn.com/apis/site/v2/sports';

const mapStatus = (status: any): MatchStatus => {
  if (!status || !status.type) return MatchStatus.SCHEDULED;
  const type = status.type.name;
  if (type === 'STATUS_SCHEDULED') return MatchStatus.SCHEDULED;
  if (type === 'STATUS_IN_PROGRESS') return MatchStatus.LIVE;
  if (type === 'STATUS_FINAL') return MatchStatus.FINISHED;
  if (type === 'STATUS_HALFTIME') return MatchStatus.HALFTIME;
  if (type === 'STATUS_POSTPONED') return MatchStatus.POSTPONED;
  return MatchStatus.SCHEDULED;
};

const safeParseScore = (score: any): number => {
    if (!score) return 0;
    // Handle tennis "Adv" or string scores by falling back to 0 if NaN
    const parsed = parseInt(score);
    return isNaN(parsed) ? 0 : parsed;
};

export const fetchLeagueMatches = async (league: League, date: Date): Promise<Match[]> => {
  try {
    // Format date to YYYYMMDD using local time to respect user's "today"
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const dateStr = `${year}${month}${day}`;

    const response = await fetch(`${BASE_URL}/${league.apiEndpoint}/scoreboard?dates=${dateStr}`);
    if (!response.ok) throw new Error('Failed to fetch');
    const data = await response.json();

    if (!data.events) return [];

    return data.events.map((event: any) => {
      // Safety check: Ensure competitions array exists
      const competition = event.competitions?.[0];
      if (!competition) return null;

      const competitors = competition.competitors || [];
      const home = competitors.find((c: any) => c.homeAway === 'home') || competitors[0];
      const away = competitors.find((c: any) => c.homeAway === 'away') || competitors[1];
      
      // Safety check for sports like Golf/Racing where structure might differ slightly, 
      // but usually competition.competitors exists.
      if (!home || !away) return null;

      const status = mapStatus(event.status);

      // Extract events/goals if available (ESPN structure for details is complex, usually in 'details' array)
      const mappedEvents: MatchEvent[] = [];
      if (competition.details) {
          competition.details.forEach((d: any) => {
              const typeText = d.type?.text?.toLowerCase();
              if (typeText && (typeText.includes('goal') || typeText.includes('card'))) {
                  const clockVal = d.clock?.value ? Math.floor(d.clock.value) : 0;
                  const player = d.athletesInvolved?.[0]?.displayName || 'Unknown';
                  const type = typeText.includes('goal') ? 'goal' : 'card';
                  // Create a deterministic ID to prevent UI flashing
                  const id = `${event.id}-${clockVal}-${type}-${player.replace(/\s/g,'')}`;
                  
                  mappedEvents.push({
                      id: id,
                      time: clockVal,
                      type: type,
                      teamId: d.team?.id || 'unknown',
                      playerId: player,
                      detail: d.type?.text || ''
                  });
              }
          });
      }

      return {
        id: event.id,
        leagueId: league.id,
        sport: league.sport,
        startTime: event.date,
        status: status,
        minute: event.status?.displayClock || 0,
        homeTeam: {
          id: home.team?.id || 'home',
          name: home.team?.displayName || home.athlete?.displayName || 'TBD',
          shortName: home.team?.abbreviation || home.athlete?.shortName || 'TBD',
          logo: home.team?.logo || home.athlete?.headshot?.href || 'https://www.thesportsdb.com/images/media/team/badge/placeholder.png',
          color: home.team?.color ? `#${home.team.color}` : '#333333',
          record: home.records?.[0]?.summary || home.score // Sometimes score is used as rank/seed in tennis
        },
        awayTeam: {
          id: away.team?.id || 'away',
          name: away.team?.displayName || away.athlete?.displayName || 'TBD',
          shortName: away.team?.abbreviation || away.athlete?.shortName || 'TBD',
          logo: away.team?.logo || away.athlete?.headshot?.href || 'https://www.thesportsdb.com/images/media/team/badge/placeholder.png',
          color: away.team?.color ? `#${away.team.color}` : '#333333',
          record: away.records?.[0]?.summary || away.score
        },
        homeScore: safeParseScore(home.score),
        awayScore: safeParseScore(away.score),
        // We do not simulate stats or momentum anymore. 
        // Real API integration would fetch these, but for "State of the Art" we prefer 
        // missing data over fake data.
        stats: undefined,
        momentum: [],
        events: mappedEvents,
        odds: competition.odds?.[0] ? {
            homeWin: competition.odds[0].details || '-',
            draw: '-',
            awayWin: '-',
            overUnder: competition.odds[0].overUnder
        } : {
            homeWin: '-',
            draw: '-',
            awayWin: '-'
        }
      };
    }).filter((m: any) => m !== null);
  } catch (error) {
    console.error(`Error fetching ${league.name}:`, error);
    return [];
  }
};

export const fetchAllMatches = async (leagues: League[], date: Date): Promise<Match[]> => {
    const promises = leagues.map(league => fetchLeagueMatches(league, date));
    const results = await Promise.all(promises);
    return results.flat().sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime());
};