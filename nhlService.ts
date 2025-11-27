import { ShotEvent, HockeyGameData } from '../types';

const BASE_URL = 'https://api-web.nhle.com/v1';

// Helper to normalize team names for comparison (e.g. "Montreal Canadiens" -> "montreal")
const normalize = (name: string) => name.toLowerCase().replace(/[^a-z]/g, '');

export const fetchNhlGameDetails = async (homeTeamName: string, awayTeamName: string, date: Date): Promise<HockeyGameData | null> => {
  try {
    const dateStr = date.toISOString().split('T')[0];
    
    // 1. Fetch Schedule for the date to find the Game ID
    // The NHL API allows fetching schedule by date
    const scheduleRes = await fetch(`${BASE_URL}/score/${dateStr}`);
    if (!scheduleRes.ok) return null;
    const scheduleData = await scheduleRes.json();

    const game = scheduleData.games.find((g: any) => {
      const h = normalize(g.homeTeam.name.default);
      const a = normalize(g.awayTeam.name.default);
      const targetH = normalize(homeTeamName);
      // Check if our ESPN name is contained in NHL name or vice versa
      return h.includes(targetH) || targetH.includes(h);
    });

    if (!game) {
        console.warn("Could not match ESPN game to NHL API game");
        return null;
    }

    // 2. Fetch Play-by-Play Data for coordinates
    const pbpRes = await fetch(`${BASE_URL}/gamecenter/${game.id}/play-by-play`);
    if (!pbpRes.ok) return null;
    const pbpData = await pbpRes.json();

    const shots: ShotEvent[] = [];

    // Parse plays
    pbpData.plays.forEach((play: any) => {
        // Types: 505 (Goal), 506 (Shot), 507 (Missed), 508 (Blocked) are common internal IDs, 
        // but checking typeDescKey is safer
        const type = play.typeDescKey;
        if (['goal', 'shot-on-goal', 'missed-shot', 'blocked-shot'].includes(type)) {
            // Check for coordinates
            if (play.details && typeof play.details.xCoord === 'number' && typeof play.details.yCoord === 'number') {
                shots.push({
                    id: play.eventId,
                    x: play.details.xCoord,
                    y: play.details.yCoord,
                    type: type === 'goal' ? 'goal' : 'shot', // Simplify for UI
                    teamId: play.details.eventOwnerTeamId === game.homeTeam.id ? 'home' : 'away',
                    period: play.periodDescriptor.number,
                    timeInPeriod: play.timeInPeriod,
                    shooterName: play.details.shootingPlayerId ? `Player ${play.details.shootingPlayerId}` : 'Unknown' // Ideally fetch player names too
                });
            }
        }
    });

    return {
        gameId: game.id.toString(),
        shots: shots,
        homeTeamAbbrev: game.homeTeam.abbrev,
        awayTeamAbbrev: game.awayTeam.abbrev
    };

  } catch (error) {
    console.error("NHL API Error:", error);
    return null;
  }
};