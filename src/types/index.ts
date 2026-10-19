// ============================================================
// TypeScript Interfaces for EmotionVision AI
// ============================================================

// --- Emotion & Analysis Types ---

export type EmotionLabel =
  | 'happy'
  | 'sad'
  | 'angry'
  | 'neutral'
  | 'fearful'
  | 'surprised'
  | 'disgusted'
  | 'anxious'
  | 'excited'
  | 'calm';

export interface EmotionScore {
  emotion: EmotionLabel;
  confidence: number; // 0–1
  label: string;      // Display name
}

export interface FaceAnalysisResult {
  id: string;
  timestamp: string;
  dominantEmotion: EmotionLabel;
  emotions: EmotionScore[];
  confidence: number;         // Overall confidence 0–1
  faceDetected: boolean;
  wellnessTip: string;
  disclaimer: string;
  isDemo: boolean;
}

export interface TextAnalysisResult {
  id: string;
  timestamp: string;
  inputText: string;
  dominantEmotion: EmotionLabel;
  emotions: EmotionScore[];
  keyThemes: string[];
  journalingPrompts: string[];
  selfCareRecommendations: string[];
  disclaimer: string;
  isDemo: boolean;
}

export interface VoiceAnalysisResult {
  id: string;
  timestamp: string;
  transcript: string;
  dominantEmotion: EmotionLabel;
  emotions: EmotionScore[];
  confidence: number;
  acousticTone: string;
  speechRate: string;
  vocalEnergy: string;
  keyThemes: string[];
  spokenReflection: string;
  wellnessTip: string;
  disclaimer: string;
  isDemo: boolean;
  audioDurationSeconds?: number;
}

export type AnalysisType = 'face' | 'text' | 'voice' | 'manual';

export interface AnalysisHistoryEntry {
  id: string;
  type: AnalysisType;
  timestamp: string;
  dominantEmotion: EmotionLabel;
  confidence?: number;
  summary: string;
}

// --- Mood Entry Types ---

export type MoodIntensity = 1 | 2 | 3 | 4 | 5;

export interface MoodEntry {
  id: string;
  date: string;           // ISO date string YYYY-MM-DD
  timestamp: string;      // ISO datetime string
  mood: EmotionLabel;
  intensity: MoodIntensity;
  notes?: string;
  tags?: string[];
  source: AnalysisType;
}

export interface DailyMoodSummary {
  date: string;
  entries: MoodEntry[];
  dominantMood: EmotionLabel;
  averageIntensity: number;
}

export interface WeeklyTrend {
  week: string;
  days: DailyMoodSummary[];
  averageMood: EmotionLabel;
}

// --- Wellness Recommendation Types ---

export type WellnessCategory =
  | 'breathing'
  | 'mindfulness'
  | 'journaling'
  | 'sleep'
  | 'activity'
  | 'social'
  | 'study';

export type DifficultyLevel = 'easy' | 'moderate' | 'challenging';

export interface WellnessActivity {
  id: string;
  category: WellnessCategory;
  title: string;
  description: string;
  duration: string;           // e.g. "5 minutes"
  durationMinutes: number;
  difficulty: DifficultyLevel;
  emoji: string;
  tags: string[];
  steps?: string[];
  benefits?: string[];
}

export interface BreathingPattern {
  name: string;
  inhale: number;   // seconds
  hold: number;     // seconds
  exhale: number;   // seconds
  holdOut?: number; // seconds (optional)
  cycles: number;
  description: string;
}

// --- User & Settings Types ---

export interface UserProfile {
  id: string;
  displayName: string;
  avatarInitials: string;
  joinedDate: string;
  totalCheckIns: number;
  streakDays: number;
}

export interface AppSettings {
  theme: 'dark' | 'light' | 'system';
  saveMoodHistory: boolean;
  cameraPermission: boolean;
  notifications: boolean;
  language: string;
  dataRetentionDays: number;
  privacyAcknowledged: boolean;
}

export interface Notification {
  id: string;
  type: 'info' | 'success' | 'warning' | 'reminder';
  title: string;
  message: string;
  timestamp: string;
  read: boolean;
}

// --- Chart Data Types ---

export interface ChartDataPoint {
  label: string;
  value: number;
  color?: string;
}

export interface MoodTrendPoint {
  day: string;
  date: string;
  mood: number;       // 1–5 intensity
  emotion: EmotionLabel;
}

// --- Service Layer Types ---

export interface ServiceResponse<T> {
  data: T | null;
  error: string | null;
  loading: boolean;
  isDemo: boolean;
}

export interface ApiError {
  code: string;
  message: string;
  details?: string;
}

// --- Navigation Types ---

export interface NavItem {
  id: string;
  label: string;
  path: string;
  icon: string;
  badge?: number;
}

// --- Toast Notification ---

export type ToastType = 'success' | 'error' | 'info' | 'warning';

export interface Toast {
  id: string;
  type: ToastType;
  message: string;
  duration?: number;
}
