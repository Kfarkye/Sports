import React from 'react';
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, ReferenceLine } from 'recharts';
import { MomentumPoint, Team } from '../types';

interface MomentumChartProps {
  data: MomentumPoint[];
  homeTeam: Team;
  awayTeam: Team;
}

const MomentumChart: React.FC<MomentumChartProps> = ({ data, homeTeam, awayTeam }) => {
  if (!data || data.length === 0) return null;

  // Split data for coloring: positive for Home, negative for Away
  const gradientOffset = () => {
    const dataMax = Math.max(...data.map((i) => i.value));
    const dataMin = Math.min(...data.map((i) => i.value));
  
    if (dataMax <= 0) {
      return 0;
    }
    if (dataMin >= 0) {
      return 1;
    }
  
    return dataMax / (dataMax - dataMin);
  };
  
  const off = gradientOffset();

  return (
    <div className="w-full h-48 bg-[#111] rounded-xl p-4 shadow-sm border border-slate-800">
        <div className="flex justify-between text-[10px] font-bold tracking-widest text-slate-500 mb-2 px-2 uppercase font-mono">
            <span style={{color: homeTeam.color}}>{homeTeam.name}</span>
            <span style={{color: awayTeam.color}}>{awayTeam.name}</span>
        </div>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart
          data={data}
          margin={{ top: 5, right: 0, left: 0, bottom: 5 }}
        >
          <defs>
            <linearGradient id="splitColor" x1="0" y1="0" x2="0" y2="1">
              <stop offset={off} stopColor={homeTeam.color} stopOpacity={0.8} />
              <stop offset={off} stopColor={awayTeam.color} stopOpacity={0.8} />
            </linearGradient>
          </defs>
          <XAxis dataKey="minute" hide />
          <YAxis hide domain={[-100, 100]} />
          <Tooltip 
            content={({ active, payload }) => {
                if (active && payload && payload.length) {
                const val = payload[0].value as number;
                return (
                    <div className="bg-slate-900 border border-slate-700 text-white text-xs p-2 rounded shadow-xl">
                    <p className="font-mono text-slate-400 mb-1">{`Minute: ${payload[0].payload.minute}'`}</p>
                    <p className="font-bold" style={{color: val > 0 ? homeTeam.color : awayTeam.color}}>
                        {val > 0 ? `${homeTeam.shortName} Pressure` : `${awayTeam.shortName} Pressure`}
                    </p>
                    </div>
                );
                }
                return null;
            }}
          />
          <ReferenceLine y={0} stroke="#333" strokeDasharray="3 3" />
          <Area
            type="monotone"
            dataKey="value"
            stroke="#111"
            strokeWidth={1}
            fill="url(#splitColor)"
            animationDuration={1500}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
};

export default MomentumChart;