import { AlertCircle, Clock, Zap } from 'lucide-react';
import type { FaceAnalysisResult, TextAnalysisResult, VoiceAnalysisResult } from '../types';
import { ConfidenceBar } from './ConfidenceBar';
import { EmotionCard } from './EmotionCard';
import { formatDateTime } from '../utils/emotionUtils';

type AnyResult = FaceAnalysisResult | TextAnalysisResult | VoiceAnalysisResult;

interface AnalysisResultCardProps {
  result: AnyResult;
  type: 'face' | 'text' | 'voice';
}

export function AnalysisResultCard({ result, type }: AnalysisResultCardProps) {
  const isFace = type === 'face';
  const isVoice = type === 'voice';

  return (
    <div className="space-y-5 animate-fade-in-up">
      {/* Model disclaimer banner */}
      <div className="flex items-start gap-2 p-3 rounded-xl bg-amber-500/10 border border-amber-500/20">
        <AlertCircle className="w-4 h-4 text-amber-400 mt-0.5 shrink-0" />
        <p className="text-xs text-amber-300">{result.disclaimer}</p>
      </div>

      {isFace && 'faceDetected' in result && !result.faceDetected && (
        <div className="flex items-start gap-2 p-3 rounded-xl bg-slate-800/80 border border-slate-700 text-xs text-slate-300">
          <AlertCircle className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
          <span>Face detector was unavailable offline — estimated using centered portrait framing.</span>
        </div>
      )}

      {/* Dominant emotion */}
      <div className="flex items-center gap-4">
        <EmotionCard emotion={result.dominantEmotion} confidence={result.emotions[0]?.confidence} size="lg" />
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-1">
            <Zap className="w-4 h-4 text-violet-400" />
            <span className="text-xs text-slate-400 uppercase tracking-wider">
              {isVoice ? 'Spoken Vocal Sentiment' : 'Possible Expression'}
            </span>
          </div>
          <h3 className="text-2xl font-bold text-white capitalize mb-1">{result.dominantEmotion}</h3>
          <div className="flex items-center gap-1 text-xs text-slate-500">
            <Clock className="w-3 h-3" />
            <span>{formatDateTime(result.timestamp)}</span>
          </div>
          {isFace && (
            <span className="inline-block mt-2 px-2 py-0.5 rounded-full text-xs bg-violet-500/20 text-violet-300 border border-violet-500/30">
              FER2013 on-device
            </span>
          )}
          {isVoice && (
            <span className="inline-block mt-2 px-2 py-0.5 rounded-full text-xs bg-teal-500/20 text-teal-300 border border-teal-500/30">
              Voice Sentiment &amp; Acoustic Tone
            </span>
          )}
        </div>
      </div>

      {/* Confidence bars for all emotions */}
      <div className="space-y-3">
        <h4 className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Emotion Breakdown</h4>
        {result.emotions.map(es => (
          <ConfidenceBar
            key={es.emotion}
            emotion={es.emotion}
            confidence={es.confidence}
            animated
          />
        ))}
      </div>
    </div>
  );
}
