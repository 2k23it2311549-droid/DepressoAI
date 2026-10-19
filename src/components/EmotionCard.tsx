import type { EmotionLabel } from '../types';
import { EMOTION_COLORS, EMOTION_EMOJIS, EMOTION_LABELS, EMOTION_BG_COLORS } from '../utils/emotionUtils';

interface EmotionCardProps {
  emotion: EmotionLabel;
  confidence?: number;
  subtitle?: string;
  size?: 'sm' | 'md' | 'lg';
  selected?: boolean;
  onClick?: () => void;
}

export function EmotionCard({
  emotion, confidence, subtitle,
  size = 'md', selected = false, onClick,
}: EmotionCardProps) {
  const color = EMOTION_COLORS[emotion];
  const emoji = EMOTION_EMOJIS[emotion];
  const label = EMOTION_LABELS[emotion];
  const bg = EMOTION_BG_COLORS[emotion];

  const sizes = {
    sm: { card: 'p-2 sm:p-3', emoji: 'text-xl sm:text-2xl', label: 'text-[11px] sm:text-xs' },
    md: { card: 'p-2 sm:p-4', emoji: 'text-2xl sm:text-3xl', label: 'text-xs sm:text-sm' },
    lg: { card: 'p-4 sm:p-6', emoji: 'text-3xl sm:text-5xl', label: 'text-sm sm:text-base' },
  };

  const s = sizes[size];

  return (
    <button
      onClick={onClick}
      className={`
        ${s.card} rounded-2xl border transition-all duration-300 text-center w-full touch-press relative overflow-hidden
        ${bg} ${onClick ? 'cursor-pointer card-hover active:scale-95' : 'cursor-default'}
        ${selected
          ? 'border-2 shadow-2xl scale-[1.05] ring-2 ring-violet-500/40'
          : 'border-white/10 hover:border-white/25 hover:shadow-md'
        }
      `}
      style={selected ? { borderColor: color, boxShadow: `0 0 28px ${color}55, inset 0 0 14px ${color}20` } : {}}
      aria-pressed={selected}
      aria-label={`${label} emotion${confidence !== undefined ? ` with score ${Math.round(confidence * 100)}%` : ''}`}
    >
      {selected && (
        <span
          className="absolute top-2 right-2 w-2 h-2 rounded-full animate-ping pointer-events-none"
          style={{ backgroundColor: color }}
        />
      )}
      <div className={`${s.emoji} mb-2 filter drop-shadow transition-transform duration-300 ${selected ? 'scale-110' : ''}`} aria-hidden="true">{emoji}</div>
      <div className={`${s.label} font-semibold text-slate-200`}>{label}</div>
      {confidence !== undefined && (
        <div className="text-xs text-slate-400 mt-1">{Math.round(confidence * 100)}%</div>
      )}
      {subtitle && <div className="text-xs text-slate-500 mt-1">{subtitle}</div>}
    </button>
  );
}
