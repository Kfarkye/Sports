// Follow this setup guide to deploy: https://supabase.com/docs/guides/functions/deploy
import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { GoogleGenAI, Schema, Type } from "npm:@google/genai"

declare const Deno: any;

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const { match } = await req.json()
    
    // 1. Retrieve Secret securely from Vault/Env
    const apiKey = Deno.env.get('GEMINI_API_KEY')
    if (!apiKey) {
        throw new Error('GEMINI_API_KEY not set in Supabase Secrets')
    }

    // 2. Initialize AI
    const ai = new GoogleGenAI({ apiKey });

    // 3. Reconstruct Context (Server-Side)
    const matchContext = `
      Match: ${match.homeTeam.name} vs ${match.awayTeam.name}
      Sport: ${match.sport}
      League: ${match.leagueId}
      Status: ${match.status}
      Score: ${match.homeTeam.name} ${match.homeScore} - ${match.awayScore} ${match.awayTeam.name}
      
      Odds:
      Home: ${match.odds.homeWin}
      Away: ${match.odds.awayWin}
      Total: ${match.odds.over}
      
      Key Stats:
      Possession: ${match.stats?.possession ? `${match.stats.possession[0]}% vs ${match.stats.possession[1]}%` : 'N/A'}
      xG: ${match.stats?.xg ? `${match.stats.xg[0]} vs ${match.stats.xg[1]}` : 'N/A'}
    `;

    // 4. Define Schema (Must match frontend type MatchIntelligence)
    const responseSchema: Schema = {
      type: Type.OBJECT,
      properties: {
        summary: { type: Type.STRING, description: "A single, razor-sharp sentence defining the reality of this match. No fluff." },
        tacticalAnalysis: { type: Type.STRING, description: "Concise breakdown. Connect stats (xG, momentum) directly to the betting value. Max 3 sentences." },
        keyPlayers: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              name: { type: Type.STRING },
              insight: { type: Type.STRING, description: "One specific, data-backed observation explaining their impact." }
            }
          }
        },
        prediction: {
          type: Type.OBJECT,
          properties: {
            winner: { type: Type.STRING, description: "Projected winner" },
            confidenceScore: { type: Type.NUMBER, description: "0-100" },
            reasoning: { type: Type.STRING, description: "The single most compelling reason for this pick. Keep it under 20 words." }
          }
        }
      },
      required: ["summary", "tacticalAnalysis", "keyPlayers", "prediction"]
    };

    const prompt = `
      Act as an elite sports handicapper. 
      Analyze the match data to find the "Sharp" angle.
      
      Directives:
      1. Be Insightful: Don't state the obvious. Find the discrepancy between the score/stats and the odds.
      2. Be Concise: Cut the fluff. Every word must add value.
      3. Focus on leverage: Where is the market wrong? Is the favorite sleeping? Is the underdog live?
      
      ${matchContext}
    `;

    // 5. Generate Content
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: responseSchema,
      },
    });

    const result = response.text ? JSON.parse(response.text) : null;

    return new Response(JSON.stringify(result), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 200,
    })

  } catch (error) {
    return new Response(JSON.stringify({ error: error.message }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 500,
    })
  }
})