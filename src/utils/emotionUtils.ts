import type { EmotionLabel, MoodIntensity } from '../types';

// ============================================================
// Emotion Utilities
// ============================================================

export const EMOTION_COLORS: Record<EmotionLabel, string> = {
  happy: '#fbbf24',
  sad: '#60a5fa',
  angry: '#f87171',
  neutral: '#94a3b8',
  fearful: '#c084fc',
  surprised: '#fb923c',
  disgusted: '#a3e635',
  anxious: '#f97316',
  excited: '#a78bfa',
  calm: '#2dd4bf',
};

export const EMOTION_BG_COLORS: Record<EmotionLabel, string> = {
  happy: 'bg-yellow-400/20',
  sad: 'bg-blue-400/20',
  angry: 'bg-red-400/20',
  neutral: 'bg-slate-400/20',
  fearful: 'bg-purple-400/20',
  surprised: 'bg-orange-400/20',
  disgusted: 'bg-lime-400/20',
  anxious: 'bg-orange-500/20',
  excited: 'bg-violet-400/20',
  calm: 'bg-teal-400/20',
};

export const EMOTION_EMOJIS: Record<EmotionLabel, string> = {
  happy: '😊',
  sad: '😢',
  angry: '😠',
  neutral: '😐',
  fearful: '😨',
  surprised: '😲',
  disgusted: '🤢',
  anxious: '😰',
  excited: '🤩',
  calm: '😌',
};

export const EMOTION_LABELS: Record<EmotionLabel, string> = {
  happy: 'Happy',
  sad: 'Sad',
  angry: 'Angry',
  neutral: 'Neutral',
  fearful: 'Fearful',
  surprised: 'Surprised',
  disgusted: 'Disgusted',
  anxious: 'Anxious',
  excited: 'Excited',
  calm: 'Calm',
};

export const MOOD_INTENSITY_LABELS: Record<MoodIntensity, string> = {
  1: 'Very Low',
  2: 'Low',
  3: 'Moderate',
  4: 'High',
  5: 'Very High',
};

export function getEmotionColor(emotion: EmotionLabel): string {
  return EMOTION_COLORS[emotion] ?? '#94a3b8';
}

export function getEmotionEmoji(emotion: EmotionLabel): string {
  return EMOTION_EMOJIS[emotion] ?? '😐';
}

export function getEmotionLabel(emotion: EmotionLabel): string {
  return EMOTION_LABELS[emotion] ?? emotion;
}

export function formatConfidence(score: number): string {
  return `${Math.round(score * 100)}%`;
}

// ============================================================
// Date Utilities
// ============================================================

export function formatDate(dateString: string): string {
  const date = new Date(dateString);
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function formatDateTime(isoString: string): string {
  const date = new Date(isoString);
  return date.toLocaleString('en-US', {
    month: 'short', day: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
}

export function formatRelativeTime(isoString?: string | null): string {
  if (!isoString) return 'Recently';
  const ts = new Date(isoString).getTime();
  if (isNaN(ts)) return 'Recently';
  const now = Date.now();
  const diff = Math.max(0, now - ts);
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return 'Yesterday';
  if (days < 30) return `${days}d ago`;
  return new Date(ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function getTimeOfDay(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'morning';
  if (hour < 17) return 'afternoon';
  return 'evening';
}

// ============================================================
// Local Storage Utilities
// ============================================================

export function safeGetItem<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export function safeSetItem(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    console.warn('localStorage write failed for key:', key);
  }
}

// ============================================================
// Misc Utilities
// ============================================================

export function generateId(prefix = 'id'): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

export function truncateText(text: string, maxLength: number): string {
  return text.length > maxLength ? text.slice(0, maxLength) + '…' : text;
}

export function capitalizeFirst(str: string): string {
  return str.charAt(0).toUpperCase() + str.slice(1);
}

/** Detect if the user prefers dark mode at the OS level */
export function prefersDarkMode(): boolean {
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}
