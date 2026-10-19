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
    sm: { card: 'p-3', emoji: 'text-2xl', label: 'text-xs' },
    md: { card: 'p-4', emoji: 'text-3xl', label: 'text-sm' },
    lg: { card: 'p-6', emoji: 'text-5xl', label: 'text-base' },
  };

  const s = sizes[size];

  return (
    <button
      onClick={onClick}
      className={`
        ${s.card} rounded-2xl border transition-all duration-200 text-center w-full
        ${bg} ${onClick ? 'cursor-pointer card-hover' : 'cursor-default'}
        ${selected
          ? 'border-2 shadow-lg scale-105'
          : 'border-white/10 hover:border-white/20'
        }
      `}
      style={selected ? { borderColor: color, boxShadow: `0 0 20px ${color}40` } : {}}
      aria-pressed={selected}
      aria-label={`${label} emotion${confidence !== undefined ? ` with score ${Math.round(confidence * 100)}%` : ''}`}
    >
      <div className={`${s.emoji} mb-2`} aria-hidden="true">{emoji}</div>
      <div className={`${s.label} font-semibold text-slate-200`}>{label}</div>
      {confidence !== undefined && (
        <div className="text-xs text-slate-400 mt-1">{Math.round(confidence * 100)}%</div>
      )}
      {subtitle && <div className="text-xs text-slate-500 mt-1">{subtitle}</div>}
    </button>
  );
}
