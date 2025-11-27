
import React, { useState, useEffect } from 'react';
import { Match, MatchStatus, MatchIntelligence, VenueGuide, TeamNews, MatchEvent, Sport, Team } from '../types';
import MomentumChart from './MomentumChart';
import HockeyRink from './HockeyRink';
import { generateMatchAnalysis, fetchStadiumGuide, fetchTeamNews } from '../services/geminiService';
import { fetchNhlGameDetails } from '../services/nhlService';
import { enrichTeamData } from '../services/theSportsDbService';
import { supabase } from '../lib/supabase';
import { ArrowLeft, BrainCircuit, Star, Trophy, Target, MapPin, Info, Snowflake, AlertTriangle, ExternalLink, Newspaper, Loader2 as LoaderIcon, Activity, BarChart2, DollarSign, PlusCircle, CheckCircle2 } from 'lucide-react';
import ReactMarkdown from 'react-markdown';

interface MatchDetailsProps {
  match: Match;
  onBack: () => void;
  isLive: boolean;
  isFinal: boolean;
}

const EventItem: React.FC<{ event: MatchEvent, match: Match }> = ({ event, match }) => {
    const isGoal = event.type === 'goal';
    const isHome = event.teamId === match.homeTeam.id;

    return (
        <div className="flex flex-col gap-2 animate-slide-up">
            <div className={`flex items-center ${isHome ? 'flex-row' : 'flex-row-reverse'} gap-4 group`}>
                <span className="text-secondary font-mono text-xs w-8 text-center">{event.time}'</span>
                <div className={`flex items-center gap-2 ${isHome ? '' : 'flex-row-reverse'} bg-[#1a1a1a] p-2 rounded-lg border border-transparent hover:border-white/10 transition-colors`}>
                    {event.type === 'goal' && <Trophy size={14} className="text-accent" />}
                    {event.type === 'card' && <div className="w-2.5 h-3.5 bg-yellow-400 rounded-[1px]" />}
                    <span className="font-bold text-white text-sm">{event.playerId}</span>
                    <span className="text-secondary text-xs uppercase tracking-wider">{event.detail}</span>
                </div>
            </div>
        </div>
    );
}

// Sub-component for Odds Selection Row
const OddsRow: React.FC<{ 
    team: Team, 
    spread: string, 
    total: string, 
    moneyline: string, 
    match: Match, 
    type: 'home' | 'away'
}> = ({ team, spread, total, moneyline, match, type }) => {
    const [tracking, setTracking] = useState<string | null>(null);

    const handleTrackBet = async (selection: string, odds: string) => {
        if (odds === '-') return;
        
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) {
            alert("Sign in to track picks.");
            return;
        }

        setTracking(selection);
        
        try {
            const { error } = await supabase.from('virtual_bets').insert({
                user_id: user.id,
                match_id: match.id,
                match_name: `${match.homeTeam.name} vs ${match.awayTeam.name}`,
                selection: selection,
                odds: odds,
                wager_amount: 100 // Default unit
            });
            
            if (error) throw error;
            
            // Show success briefly
            setTimeout(() => setTracking(null), 2000);
        } catch (e) {
            console.error(e);
            setTracking(null);
            alert("Failed to track bet.");
        }
    };

    return (
        <div className="grid grid-cols-4 gap-4 items-center py-4 border-t border-white/5 hover:bg-white/[0.02] transition-colors rounded-lg group">
            <div className="flex items-center gap-3 pl-2">
                <img src={team.logo} className="w-6 h-6 object-contain" />
                <span className="text-sm font-bold text-white">{team.shortName}</span>
            </div>
            
            <button 
                onClick={() => handleTrackBet(`${team.shortName} Spread`, spread)}
                disabled={spread === '-'}
                className="text-center font-mono text-sm text-white hover:text-brand hover:bg-white/5 py-1 rounded transition-colors disabled:opacity-50"
            >
                {spread || '-'}
            </button>
            
            <button 
                onClick={() => handleTrackBet(type === 'home' ? 'Over' : 'Under', total)}
                disabled={total === '-'}
                className="text-center font-mono text-sm text-white hover:text-brand hover:bg-white/5 py-1 rounded transition-colors disabled:opacity-50"
            >
                {total || '-'}
            </button>
            
            <button 
                onClick={() => handleTrackBet(`${team.shortName} ML`, moneyline)}
                disabled={moneyline === '-'}
                className="flex items-center justify-center gap-2 text-center font-mono text-sm font-bold text-accent hover:bg-accent/10 py-1 rounded transition-colors disabled:opacity-50"
            >
                {tracking ? <CheckCircle2 size={14} /> : moneyline || '-'}
            </button>
        </div>
    );
}

const MatchDetails: React.FC<MatchDetailsProps> = ({ match, onBack, isLive, isFinal }) => {
  const [activeTab, setActiveTab] = useState<'DETAILS' | 'STATS' | 'AI' | 'SHOT MAP' | 'VENUE' | 'NEWS' | 'ODDS'>('DETAILS');
  const [aiData, setAiData] = useState<MatchIntelligence | null>(null);
  const [venueData, setVenueData] = useState<VenueGuide | null>(null);
  const [newsData, setNewsData] = useState<TeamNews | null>(null);
  const [nhlData, setNhlData] = useState<any>(null);
  const [richTeamData, setRichTeamData] = useState<Partial<Team> | null>(null);
  const [isLoadingAi, setIsLoadingAi] = useState(false);

  // Check availability of stats
  const hasStats = match.stats && (match.stats.possession || match.stats.shots || match.stats.xg);
  const hasMomentum = match.momentum && match.momentum.length > 0;
  // Check availability of odds (basic check if provider exists or at least one line exists)
  const hasOdds = match.odds.provider || match.odds.homeWin !== '-' || match.odds.homeSpread !== '-';

  // Generate valid tabs
  const tabs = ['DETAILS'];
  if (hasStats) tabs.push('STATS');
  tabs.push('AI');
  if (hasOdds) tabs.push('ODDS');
  tabs.push('VENUE', 'NEWS');
  if (match.sport === Sport.HOCKEY) tabs.push('SHOT MAP');

  useEffect(() => {
    window.scrollTo(0,0);

    // Fetch rich team data (backgrounds, stadium images) on mount
    enrichTeamData(match.homeTeam.name).then(data => {
        if (data) setRichTeamData(data);
    });

    if (activeTab === 'AI' && !aiData) {
        setIsLoadingAi(true);
        generateMatchAnalysis(match).then(data => {
            setAiData(data);
            setIsLoadingAi(false);
        });
    }
    if (activeTab === 'VENUE' && !venueData) {
        setIsLoadingAi(true);
        fetchStadiumGuide(match.homeTeam.stadium || match.homeTeam.name + ' Stadium', match.homeTeam.name).then(data => {
            setVenueData(data);
            setIsLoadingAi(false);
        });
    }
    if (activeTab === 'NEWS' && !newsData) {
        setIsLoadingAi(true);
        fetchTeamNews(match.homeTeam.name, match.awayTeam.name).then(data => {
            setNewsData(data);
            setIsLoadingAi(false);
        });
    }
    if (activeTab === 'SHOT MAP' && !nhlData && match.sport === Sport.HOCKEY) {
        setIsLoadingAi(true);
        fetchNhlGameDetails(match.homeTeam.name, match.awayTeam.name, new Date(match.startTime)).then(data => {
            setNhlData(data);
            setIsLoadingAi(false);
        });
    }
  }, [activeTab, match]);

  return (
    <div className="max-w-[1400px] mx-auto pb-20 pt-4 px-4">
      <button onClick={onBack} className="flex items-center text-secondary hover:text-white mb-6 transition-colors group">
        <ArrowLeft size={18} className="mr-2 group-hover:-translate-x-1 transition-transform" /> 
        <span className="text-sm font-medium">Back to matches</span>
      </button>

      {/* Hero Header */}
      <div className="bg-[#0F0F0F] border border-white/5 rounded-3xl p-8 mb-8 relative overflow-hidden">
        {/* Background Gradients or Rich Image */}
        {richTeamData?.fanArt ? (
            <>
                <div className="absolute inset-0 bg-cover bg-center opacity-20" style={{backgroundImage: `url(${richTeamData.fanArt})`}}></div>
                <div className="absolute inset-0 bg-gradient-to-t from-[#0F0F0F] via-[#0F0F0F]/80 to-transparent"></div>
            </>
        ) : (
            <>
                <div className="absolute top-0 right-0 p-40 bg-accent/5 blur-[100px] rounded-full pointer-events-none"></div>
                <div className="absolute bottom-0 left-0 p-32 bg-brand/5 blur-[100px] rounded-full pointer-events-none"></div>
            </>
        )}
        
        <div className="flex flex-col md:flex-row justify-between items-center relative z-10 gap-8">
            <div className="flex items-center gap-12 w-full justify-center md:justify-start">
                <div className="flex flex-col items-center gap-4 w-28">
                    <img src={match.homeTeam.logo} className="w-20 h-20 object-contain drop-shadow-2xl" />
                    <span className="font-bold text-xl text-center leading-tight">{match.homeTeam.shortName}</span>
                </div>
                
                <div className="text-center flex flex-col items-center">
                    <div className="text-5xl md:text-6xl font-black font-mono tracking-tighter mb-2 text-glow">
                        {match.homeScore} - {match.awayScore}
                    </div>
                    {isLive ? (
                        <span className="text-live font-bold text-sm bg-live/10 border border-live/20 px-3 py-1 rounded-full flex items-center justify-center gap-2">
                            <span className="w-2 h-2 bg-live rounded-full animate-ping"></span> 
                            {match.minute}'
                        </span>
                    ) : (
                        <span className="text-secondary font-mono text-sm uppercase tracking-widest border border-white/10 px-3 py-1 rounded-full">
                            {isFinal ? 'Final' : match.status}
                        </span>
                    )}
                </div>
                
                <div className="flex flex-col items-center gap-4 w-28">
                    <img src={match.awayTeam.logo} className="w-20 h-20 object-contain drop-shadow-2xl" />
                    <span className="font-bold text-xl text-center leading-tight">{match.awayTeam.shortName}</span>
                </div>
            </div>
            
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 overflow-x-auto pb-4 mb-6 no-scrollbar sticky top-[80px] z-30 bg-[#020202]/95 backdrop-blur-xl py-2 -mx-4 px-4 border-b border-white/5">
         {tabs.map((tab) => (
             <button
                key={tab}
                onClick={() => setActiveTab(tab as any)}
                className={`px-5 py-2.5 rounded-full text-[11px] font-bold tracking-widest uppercase transition-all border ${
                    activeTab === tab 
                    ? tab === 'AI' 
                        ? 'bg-brand/10 text-brand border-brand/50 shadow-[0_0_15px_rgba(109,40,217,0.2)]'
                        : 'bg-white text-black border-white shadow-[0_0_15px_rgba(255,255,255,0.2)]'
                    : 'bg-[#111] text-secondary border-white/5 hover:border-white/20 hover:text-white hover:bg-white/5'
                }`}
             >
                 {tab === 'AI' && <BrainCircuit size={14} className="inline mr-2 -mt-0.5" />}
                 {tab === 'VENUE' && <MapPin size={14} className="inline mr-2 -mt-0.5" />}
                 {tab === 'NEWS' && <Newspaper size={14} className="inline mr-2 -mt-0.5" />}
                 {tab === 'ODDS' && <DollarSign size={14} className="inline mr-2 -mt-0.5" />}
                 {tab}
             </button>
         ))}
      </div>

      {/* Content */}
      <div className="min-h-[500px] animate-fade-in">
          {activeTab === 'DETAILS' && (
              <div className="grid lg:grid-cols-3 gap-6">
                  <div className="lg:col-span-2 space-y-6">
                      {hasMomentum && (
                          <div className="bg-[#0F0F0F] border border-white/5 rounded-2xl p-1 overflow-hidden">
                              <div className="px-5 py-4 border-b border-white/5 flex items-center justify-between">
                                 <h3 className="text-xs font-bold text-secondary uppercase tracking-widest font-mono">Game Momentum</h3>
                                 <Activity size={14} className="text-secondary" />
                              </div>
                              <div className="p-4">
                                  <MomentumChart data={match.momentum} homeTeam={match.homeTeam} awayTeam={match.awayTeam} />
                              </div>
                          </div>
                      )}
                      
                      <div className="bg-[#0F0F0F] border border-white/5 rounded-2xl p-1 overflow-hidden">
                          <div className="px-5 py-4 border-b border-white/5 flex items-center justify-between">
                             <h3 className="text-xs font-bold text-secondary uppercase tracking-widest font-mono">Match Timeline</h3>
                             <div className="flex gap-2 text-[10px] font-mono text-secondary">
                                 <span className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-accent"></div> Goal</span>
                                 <span className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-yellow-400"></div> Card</span>
                             </div>
                          </div>
                          <div className="p-6 space-y-6">
                              {match.events.length === 0 ? (
                                  <div className="text-center text-secondary py-12 flex flex-col items-center">
                                      <div className="w-12 h-12 rounded-full bg-white/5 flex items-center justify-center mb-3">
                                        <Info className="opacity-50" />
                                      </div>
                                      <span className="text-xs font-mono">No major events recorded yet</span>
                                  </div>
                              ) : (
                                 match.events.slice().reverse().map((event) => (
                                     <EventItem key={event.id} event={event} match={match} />
                                 ))
                              )}
                          </div>
                      </div>
                  </div>
                  
                  {/* Side Stats */}
                  <div className="space-y-6">
                       <div className="bg-[#0F0F0F] border border-white/5 rounded-2xl p-6">
                           <h3 className="text-xs font-bold text-secondary uppercase tracking-widest font-mono mb-6">Quick Stats</h3>
                           {hasStats ? (
                               <div className="space-y-5">
                                   {[
                                      { label: 'Possession', val: match.stats?.possession, suffix: '%' },
                                      { label: 'xG', val: match.stats?.xg },
                                      { label: 'Shots', val: match.stats?.shots },
                                   ].map((stat, i) => (
                                      stat.val && (
                                          <div key={i}>
                                              <div className="flex justify-between text-[10px] text-secondary mb-2 font-mono uppercase tracking-wider">
                                                  <span>{stat.label}</span>
                                              </div>
                                              <div className="flex items-center gap-3">
                                                  <span className="w-8 text-right font-bold text-white text-xs font-mono">{stat.val[0]}{stat.suffix}</span>
                                                  <div className="flex-1 h-2 bg-white/5 rounded-full overflow-hidden flex">
                                                      <div className="bg-white h-full" style={{width: `${(Number(stat.val[0]) / (Number(stat.val[0]) + Number(stat.val[1]) || 1)) * 100}%`}}></div>
                                                  </div>
                                                  <span className="w-8 font-bold text-white text-xs font-mono">{stat.val[1]}{stat.suffix}</span>
                                              </div>
                                          </div>
                                      )
                                   ))}
                                   <button onClick={() => setActiveTab('STATS')} className="w-full mt-6 py-3 border border-white/10 rounded-xl text-xs font-bold text-secondary hover:text-white hover:bg-white/5 transition-colors uppercase tracking-wider">
                                       View Full Stats
                                   </button>
                               </div>
                           ) : (
                               <div className="text-center py-6 text-secondary text-xs">
                                   <BarChart2 className="w-8 h-8 mx-auto mb-2 opacity-50" />
                                   Live statistics unavailable for this match.
                               </div>
                           )}
                       </div>
                  </div>
              </div>
          )}

          {activeTab === 'STATS' && (
              <div className="bg-[#0F0F0F] border border-white/5 rounded-2xl p-8 max-w-3xl mx-auto">
                  <h3 className="text-sm font-bold text-white mb-8 uppercase tracking-widest text-center border-b border-white/5 pb-4">Full Match Statistics</h3>
                  {hasStats ? (
                      <div className="space-y-8">
                          {[
                              { label: 'Possession', val: match.stats?.possession, suffix: '%' },
                              { label: 'Expected Goals (xG)', val: match.stats?.xg },
                              { label: 'Shots on Target', val: match.stats?.shotsOnTarget },
                              { label: 'Total Shots', val: match.stats?.shots },
                              { label: 'Corners', val: match.stats?.corners },
                              { label: 'Fouls', val: match.stats?.fouls },
                              { label: 'Yellow Cards', val: match.stats?.yellowCards },
                          ].map((stat) => (
                              stat.val && (
                                  <div key={stat.label}>
                                      <div className="flex justify-between items-center mb-2 px-2">
                                          <span className="font-bold text-lg font-mono text-white">{stat.val[0]}{stat.suffix}</span>
                                          <span className="text-xs font-bold text-secondary uppercase tracking-widest">{stat.label}</span>
                                          <span className="font-bold text-lg font-mono text-white">{stat.val[1]}{stat.suffix}</span>
                                      </div>
                                      <div className="h-2.5 bg-white/5 rounded-full overflow-hidden flex">
                                          <div className="bg-white h-full transition-all duration-1000" style={{width: `${(Number(stat.val[0]) / (Number(stat.val[0]) + Number(stat.val[1]) || 1)) * 100}%`}}></div>
                                          <div className="bg-[#333] h-full transition-all duration-1000 flex-1"></div>
                                      </div>
                                  </div>
                              )
                          ))}
                      </div>
                  ) : (
                      <div className="text-center py-12 text-secondary">
                          <BarChart2 className="w-12 h-12 mx-auto mb-3 opacity-30" />
                          <p>Detailed statistics are not available for this event.</p>
                      </div>
                  )}
              </div>
          )}

          {activeTab === 'ODDS' && (
              <div className="max-w-2xl mx-auto space-y-6">
                 <div className="bg-[#0F0F0F] border border-white/5 rounded-2xl overflow-hidden shadow-2xl">
                    <div className="bg-[#1a1a1a] px-6 py-4 border-b border-white/5 flex justify-between items-center">
                        <div className="flex items-center gap-2 text-white font-bold">
                            <DollarSign size={18} className="text-accent"/>
                            Betting Lines
                        </div>
                        <div className="flex items-center gap-2">
                            <span className="text-[10px] font-mono text-secondary uppercase tracking-widest">
                                Click lines to track
                            </span>
                        </div>
                    </div>
                    
                    <div className="p-6">
                        {/* Table Header */}
                        <div className="grid grid-cols-4 gap-4 mb-4 text-[10px] font-bold text-secondary uppercase tracking-widest font-mono text-center">
                            <div className="text-left pl-2">Team</div>
                            <div>Spread</div>
                            <div>Total</div>
                            <div>Moneyline</div>
                        </div>
                        
                        <OddsRow 
                            team={match.homeTeam}
                            spread={match.odds.homeSpread || '-'}
                            total={match.odds.over || '-'}
                            moneyline={match.odds.homeWin || '-'}
                            match={match}
                            type="home"
                        />
                        
                        <OddsRow 
                            team={match.awayTeam}
                            spread={match.odds.awaySpread || '-'}
                            total={match.odds.under || '-'}
                            moneyline={match.odds.awayWin || '-'}
                            match={match}
                            type="away"
                        />

                        {match.odds.draw && match.odds.draw !== '-' && (
                             <div className="grid grid-cols-4 gap-4 items-center py-4 border-t border-white/5">
                                 <div className="col-span-3 text-right text-xs text-secondary font-mono uppercase tracking-widest pr-4">Draw</div>
                                 <div className="text-center font-mono text-sm font-bold text-white">{match.odds.draw}</div>
                             </div>
                        )}
                    </div>
                    <div className="px-6 py-3 bg-black/20 border-t border-white/5 text-[10px] text-secondary text-center">
                        Gambling Problem? Call 1-800-GAMBLER. Odds subject to change. Tracking for entertainment only.
                    </div>
                 </div>
              </div>
          )}
          
          {activeTab === 'AI' && (
              <div className="space-y-6 max-w-4xl mx-auto">
                 {isLoadingAi ? (
                     <div className="flex flex-col items-center justify-center h-80 text-secondary bg-[#0F0F0F] rounded-2xl border border-white/5">
                         <LoaderIcon className="animate-spin mb-4 text-brand" size={32} />
                         <span className="text-sm font-mono animate-pulse tracking-widest uppercase">Processing with Gemini 2.5...</span>
                     </div>
                 ) : aiData ? (
                     <div className="space-y-6 animate-slide-up">
                         {/* Insight Hero */}
                         <div className="bg-gradient-to-br from-brand/20 via-[#1a0b2e] to-[#0F0F0F] border border-brand/20 rounded-2xl p-8 relative overflow-hidden shadow-[0_0_50px_rgba(109,40,217,0.1)]">
                             <div className="absolute top-0 right-0 p-8 opacity-20"><BrainCircuit className="text-brand" size={120} /></div>
                             <div className="relative z-10">
                                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-brand/20 text-brand text-[10px] font-bold uppercase tracking-widest border border-brand/30 mb-4">
                                    <BrainCircuit size={12} /> AI Analysis
                                </div>
                                <h3 className="text-2xl font-bold text-white leading-tight max-w-2xl mb-4">{aiData.summary}</h3>
                                <div className="flex gap-4">
                                    <div className="bg-black/30 backdrop-blur rounded-lg p-3 border border-white/10">
                                        <div className="text-[10px] text-secondary uppercase tracking-wider mb-1">Predicted Winner</div>
                                        <div className="text-lg font-bold text-white">{aiData.prediction.winner}</div>
                                    </div>
                                    <div className="bg-black/30 backdrop-blur rounded-lg p-3 border border-white/10">
                                        <div className="text-[10px] text-secondary uppercase tracking-wider mb-1">Confidence</div>
                                        <div className="text-lg font-bold text-accent font-mono">{aiData.prediction.confidenceScore}%</div>
                                    </div>
                                </div>
                             </div>
                         </div>

                         <div className="grid md:grid-cols-2 gap-6">
                             <div className="bg-[#0F0F0F] border border-white/5 rounded-2xl p-6 hover:border-white/10 transition-colors">
                                 <h3 className="text-secondary font-bold text-xs uppercase tracking-widest mb-6 flex items-center gap-2">
                                     <Target size={14} className="text-white" /> Tactical Breakdown
                                 </h3>
                                 <p className="text-slate-300 text-sm leading-relaxed">{aiData.tacticalAnalysis}</p>
                             </div>
                             
                             <div className="bg-[#0F0F0F] border border-white/5 rounded-2xl p-6 hover:border-white/10 transition-colors">
                                 <h3 className="text-secondary font-bold text-xs uppercase tracking-widest mb-6 flex items-center gap-2">
                                     <Star size={14} className="text-white" /> Key Performers
                                 </h3>
                                 <ul className="space-y-4">
                                     {aiData.keyPlayers.map((player, i) => (
                                         <li key={i} className="flex gap-4 items-start group">
                                             <div className="w-8 h-8 rounded-lg bg-white/5 flex items-center justify-center text-xs font-bold text-secondary font-mono border border-white/5 group-hover:text-white group-hover:bg-white/10 transition-colors">{i+1}</div>
                                             <div>
                                                 <span className="block text-sm font-bold text-white mb-1 group-hover:text-brand transition-colors">{player.name}</span>
                                                 <span className="text-xs text-secondary leading-relaxed">{player.insight}</span>
                                             </div>
                                         </li>
                                     ))}
                                 </ul>
                             </div>
                         </div>
                     </div>
                 ) : (
                     <div className="text-center text-secondary py-12">Analysis unavailable.</div>
                 )}
              </div>
          )}

          {activeTab === 'SHOT MAP' && (
              <div className="bg-[#0F0F0F] border border-white/5 rounded-2xl p-6">
                  {isLoadingAi ? (
                     <div className="flex justify-center p-24"><LoaderIcon className="animate-spin text-secondary" size={32} /></div>
                  ) : nhlData ? (
                     <div className="space-y-6">
                        <div className="flex justify-between items-center">
                            <h3 className="text-xs font-bold text-secondary uppercase tracking-widest">Shot Location Map</h3>
                            <div className="flex gap-4 text-[10px] font-bold uppercase tracking-wider">
                                <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-accent"></span> Goal</span>
                                <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-white/50"></span> Shot</span>
                            </div>
                        </div>
                        <div className="aspect-[2/1] w-full bg-white rounded-lg overflow-hidden shadow-2xl">
                            <HockeyRink shots={nhlData.shots} homeTeam={match.homeTeam} awayTeam={match.awayTeam} />
                        </div>
                     </div>
                  ) : (
                     <div className="text-center text-secondary py-12">Shot map data unavailable.</div>
                  )}
              </div>
          )}

          {activeTab === 'VENUE' && (
              <div className="space-y-4 max-w-4xl mx-auto">
                  {isLoadingAi ? (
                     <div className="flex justify-center p-24"><LoaderIcon className="animate-spin text-secondary" size={32} /></div>
                  ) : venueData ? (
                      <div className="bg-[#0F0F0F] border border-white/5 rounded-2xl overflow-hidden">
                           <div className="h-32 relative overflow-hidden group">
                               {richTeamData?.stadiumThumb ? (
                                   <div className="absolute inset-0 bg-cover bg-center transition-transform duration-700 group-hover:scale-105" style={{backgroundImage: `url(${richTeamData.stadiumThumb})`}}></div>
                               ) : (
                                   <div className="absolute inset-0 bg-gradient-to-r from-blue-900/20 to-[#0F0F0F]"></div>
                               )}
                               <div className="absolute inset-0 bg-black/40"></div>
                               <div className="absolute bottom-6 left-6 flex items-center gap-3 z-10">
                                   <div className="w-10 h-10 rounded-xl bg-blue-500/20 flex items-center justify-center border border-blue-500/30 text-blue-400 backdrop-blur-sm">
                                       <MapPin size={20} />
                                   </div>
                                   <h3 className="text-2xl font-bold text-white drop-shadow-lg">
                                       {match.homeTeam.stadium || 'Stadium Guide'}
                                   </h3>
                               </div>
                           </div>
                           <div className="p-8">
                               <div className="prose prose-invert prose-sm max-w-none text-slate-300 leading-relaxed mb-8">
                                   <ReactMarkdown>{venueData.text}</ReactMarkdown>
                               </div>
                               {venueData.sources.length > 0 && (
                                   <div className="pt-6 border-t border-white/5">
                                       <h4 className="text-[10px] font-bold text-secondary uppercase tracking-widest mb-4">Nearby & Sources</h4>
                                       <div className="grid sm:grid-cols-2 gap-3">
                                           {venueData.sources.map((s, i) => (
                                               <a key={i} href={s.uri} target="_blank" rel="noopener noreferrer" className="flex items-center justify-between px-4 py-3 bg-white/[0.02] rounded-xl border border-white/5 hover:border-white/10 hover:bg-white/[0.05] transition-all group">
                                                   <span className="text-xs font-medium text-white truncate pr-4">{s.title}</span>
                                                   <ExternalLink size={12} className="text-secondary group-hover:text-white" />
                                               </a>
                                           ))}
                                       </div>
                                   </div>
                               )}
                           </div>
                      </div>
                  ) : (
                      <div className="text-center text-secondary">Venue info unavailable.</div>
                  )}
              </div>
          )}

          {activeTab === 'NEWS' && (
              <div className="space-y-4 max-w-4xl mx-auto">
                  {isLoadingAi ? (
                     <div className="flex justify-center p-24"><LoaderIcon className="animate-spin text-secondary" size={32} /></div>
                  ) : newsData ? (
                      <div className="bg-[#0F0F0F] border border-white/5 rounded-2xl overflow-hidden">
                           <div className="h-32 relative overflow-hidden group">
                               {richTeamData?.fanArt ? (
                                   <div className="absolute inset-0 bg-cover bg-center transition-transform duration-700 group-hover:scale-105" style={{backgroundImage: `url(${richTeamData.fanArt})`}}></div>
                               ) : (
                                   <div className="absolute inset-0 bg-gradient-to-r from-orange-900/20 to-[#0F0F0F]"></div>
                               )}
                               <div className="absolute inset-0 bg-black/40"></div>
                               <div className="absolute bottom-6 left-6 flex items-center gap-3 z-10">
                                   <div className="w-10 h-10 rounded-xl bg-orange-500/20 flex items-center justify-center border border-orange-500/30 text-orange-400 backdrop-blur-sm">
                                       <Newspaper size={20} />
                                   </div>
                                   <h3 className="text-2xl font-bold text-white drop-shadow-lg">
                                       Pre-Match Intel
                                   </h3>
                               </div>
                           </div>
                           <div className="p-8">
                               <div className="prose prose-invert prose-sm max-w-none text-slate-300 leading-relaxed mb-8">
                                   <ReactMarkdown>{newsData.text}</ReactMarkdown>
                               </div>
                               {newsData.sources.length > 0 && (
                                   <div className="pt-6 border-t border-white/5">
                                       <h4 className="text-[10px] font-bold text-secondary uppercase tracking-widest mb-4">Sources</h4>
                                       <div className="flex flex-wrap gap-2">
                                           {newsData.sources.map((s, i) => (
                                               <a key={i} href={s.uri} target="_blank" rel="noopener noreferrer" className="px-3 py-1.5 bg-white/[0.02] rounded-lg border border-white/5 hover:border-orange-500/30 hover:text-orange-400 text-xs text-secondary transition-all">
                                                   {s.title}
                                               </a>
                                           ))}
                                       </div>
                                   </div>
                               )}
                           </div>
                      </div>
                  ) : (
                      <div className="text-center text-secondary">News unavailable.</div>
                  )}
              </div>
          )}
      </div>
    </div>
  );
};

export default MatchDetails;
