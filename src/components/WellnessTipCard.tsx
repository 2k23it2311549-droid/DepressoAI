import { Lightbulb, RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { wellnessTips } from '../data/mockData';

interface WellnessTipCardProps {
  tip?: string;
  showRefresh?: boolean;
}

export function WellnessTipCard({ tip, showRefresh = true }: WellnessTipCardProps) {
  const [tipIndex, setTipIndex] = useState(() => Math.floor(Math.random() * wellnessTips.length));
  const displayTip = tip ?? wellnessTips[tipIndex];

  const nextTip = () => {
    setTipIndex(prev => (prev + 1) % wellnessTips.length);
  };

  return (
    <div className="p-5 rounded-2xl bg-gradient-to-br from-teal-500/10 to-violet-500/10 border border-teal-500/20">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="p-2 rounded-xl bg-teal-500/20 shrink-0">
            <Lightbulb className="w-5 h-5 text-teal-400" />
          </div>
          <div>
            <h4 className="text-sm font-semibold text-teal-300 mb-1">Daily Wellness Tip</h4>
            <p className="text-sm text-slate-300 leading-relaxed">{displayTip}</p>
          </div>
        </div>
        {showRefresh && (
          <button
            onClick={nextTip}
            className="p-2 rounded-xl text-slate-400 hover:text-teal-400 hover:bg-teal-500/10 transition-colors shrink-0"
            aria-label="Get another tip"
            title="Another tip"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );
}
