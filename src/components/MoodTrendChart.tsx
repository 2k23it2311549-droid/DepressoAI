import {
  XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, Area, AreaChart,
} from 'recharts';
import type { MoodTrendPoint } from '../types';
import { EMOTION_EMOJIS, EMOTION_LABELS } from '../utils/emotionUtils';

interface MoodTrendChartProps {
  data: MoodTrendPoint[];
  height?: number;
}

const CustomTooltip = ({ active, payload }: any) => {
  if (!active || !payload?.length) return null;
  const point = payload[0]?.payload as MoodTrendPoint;
  return (
    <div className="glass rounded-xl p-3 border border-white/10 shadow-xl">
      <p className="text-xs text-slate-400 mb-1">{point.date}</p>
      <p className="text-sm font-semibold text-white">
        {EMOTION_EMOJIS[point.emotion]} {EMOTION_LABELS[point.emotion]}
      </p>
      <p className="text-xs text-violet-400">Intensity: {point.mood}/5</p>
    </div>
  );
};

export function MoodTrendChart({ data, height = 220 }: MoodTrendChartProps) {
  return (
    <div className="w-full min-w-0" style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 5, right: 10, left: -20, bottom: 5 }}>
          <defs>
            <linearGradient id="moodGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#a78bfa" stopOpacity={0.3} />
              <stop offset="95%" stopColor="#a78bfa" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
          <XAxis
            dataKey="day"
            tick={{ fill: '#64748b', fontSize: 11 }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            domain={[0, 5]}
            ticks={[1, 2, 3, 4, 5]}
            tick={{ fill: '#64748b', fontSize: 11 }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip content={<CustomTooltip />} />
          <Area
            type="monotone"
            dataKey="mood"
            stroke="#a78bfa"
            strokeWidth={2.5}
            fill="url(#moodGradient)"
            dot={{ fill: '#a78bfa', r: 4, strokeWidth: 0 }}
            activeDot={{ r: 6, fill: '#a78bfa', strokeWidth: 2, stroke: '#1e1b4b' }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
