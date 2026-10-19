import type { EmotionLabel } from '../types';
import { EMOTION_COLORS, EMOTION_EMOJIS, EMOTION_LABELS, formatConfidence } from '../utils/emotionUtils';

interface ConfidenceBarProps {
  emotion: EmotionLabel;
  confidence: number;
  showEmoji?: boolean;
  animated?: boolean;
}

export function ConfidenceBar({ emotion, confidence, showEmoji = true, animated = true }: ConfidenceBarProps) {
  const color = EMOTION_COLORS[emotion];
  const percent = Math.round(confidence * 100);

  return (
    <div className="flex items-center gap-3">
      {showEmoji && (
        <span className="text-base w-6 text-center" aria-hidden="true">
          {EMOTION_EMOJIS[emotion]}
        </span>
      )}
      <div className="flex-1">
        <div className="flex justify-between mb-1">
          <span className="text-xs font-medium text-slate-300">{EMOTION_LABELS[emotion]}</span>
          <span className="text-xs text-slate-400">Score {formatConfidence(confidence)}</span>
        </div>
        <div className="h-2 bg-white/5 rounded-full overflow-hidden">
          <div
            className={`h-full rounded-full ${animated ? 'emotion-bar' : ''}`}
            style={{ width: `${percent}%`, backgroundColor: color }}
            role="progressbar"
            aria-valuenow={percent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`${EMOTION_LABELS[emotion]} model score ${percent}%`}
          />
        </div>
      </div>
    </div>
  );
}
