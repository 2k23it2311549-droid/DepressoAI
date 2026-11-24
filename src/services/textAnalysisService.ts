import type { EmotionLabel, EmotionScore, TextAnalysisResult } from '../types';

const EMOTION_SYNONYMS: Record<string, EmotionLabel> = {
  anger: 'angry',
  angry: 'angry',
  disgust: 'disgusted',
  disgusted: 'disgusted',
  fear: 'fearful',
  fearful: 'fearful',
  joy: 'happy',
  happy: 'happy',
  happiness: 'happy',
  neutral: 'neutral',
  sadness: 'sad',
  sad: 'sad',
  surprise: 'surprised',
  surprised: 'surprised',
};

const ALL_EMOTIONS: EmotionLabel[] = ['happy', 'sad', 'angry', 'fearful', 'surprised', 'neutral', 'disgusted'];

const JOURNALING_PROMPTS: Partial<Record<EmotionLabel, string[]>> = {
  happy: ['What feels most important about this moment?', 'Is there someone you would like to share this with?'],
  sad: ['What kind of support would feel helpful right now?', 'What is one small, kind thing you can do for yourself today?'],
  angry: ['What feels important or unresolved here?', 'What would help you respond in a way that feels right to you?'],
  fearful: ['What is one thing that might help you feel a little more grounded?', 'Would it help to talk this through with someone you trust?'],
  surprised: ['What part of this felt unexpected?', 'What would you like to take away from this moment?'],
  neutral: ['What has been taking up most of your attention today?', 'What do you need most right now?'],
  disgusted: ['What boundary or value feels important to you here?', 'What might help you feel more settled?'],
};

type Prediction = { label: string; score: number };
type ProgressInfo = { type: 'progress'; status?: string; file?: string; progress?: number };
type WorkerMessage =
  | { id: number; type: 'progress'; status?: string; file?: string; progress?: number }
  | { id: number; type: 'status'; status: string }
  | { id: number; type: 'result'; predictions: Prediction[] }
  | { id: number; type: 'error'; message: string };

let worker: Worker | undefined;
let requestId = 0;
const pending = new Map<number, {
  resolve: (predictions: Prediction[]) => void;
  reject: (error: Error) => void;
  onProgress?: (message: string) => void;
}>();

function cleanModelName(fileName?: string): string {
  if (!fileName) return 'neural model weights';
  const name = fileName.split('/').at(-1) ?? fileName;
  if (/onnx/i.test(name)) {
    return 'neural model weights';
  }
  return name;
}

function displayProgress(message: WorkerMessage) {
  if (message.type === 'status') return message.status.replace(/onnx/gi, 'neural model');
  if (message.type !== 'progress') return undefined;
  const file = cleanModelName(message.file);
  if (typeof message.progress === 'number') {
    return `Downloading ${file}… ${Math.round(message.progress)}%`;
  }
  if (message.status === 'done') return `Loaded ${file}`;
  return `Preparing ${file}…`;
}

function getWorker() {
  if (worker) return worker;
  worker = new Worker(new URL('../workers/emotionWorker.ts', import.meta.url), { type: 'module' });
  worker.addEventListener('message', (event: MessageEvent<WorkerMessage>) => {
    const message = event.data;
    // id === -1 means a preload broadcast — no pending task to notify
    if (message.id === -1) return;
    const task = pending.get(message.id);
    if (!task) return;
    if (message.type === 'progress' || message.type === 'status') {
      const status = displayProgress(message);
      if (status) task.onProgress?.(status);
      return;
    }
    pending.delete(message.id);
    if (message.type === 'error') task.reject(new Error(message.message));
    else task.resolve(message.predictions);
  });
  worker.addEventListener('error', () => {
    for (const task of pending.values()) task.reject(new Error('The on-device model worker stopped unexpectedly.'));
    pending.clear();
    worker?.terminate();
    worker = undefined;
  });
  return worker;
}

/**
 * Eagerly spin up the text emotion Web Worker so the HuggingFace ONNX model
 * starts downloading in the background immediately when the TextAnalysis page
 * mounts — not on the user's first analysis click.
 */
export function warmupTextWorker(): void {
  getWorker();
}

function classify(text: string, onProgress?: (message: string) => void): Promise<Prediction[]> {
  const id = ++requestId;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject, onProgress });
    getWorker().postMessage({ id, text });
  });
}

export async function analyzeText(
  text: string,
  onProgress?: (message: string) => void,
): Promise<TextAnalysisResult> {
  const normalizedText = text.trim();
  if (normalizedText.length < 5) throw new Error('Please enter at least a few words to analyze.');
  if (normalizedText.length > 1000) throw new Error('Please keep your reflection under 1,000 characters.');

  const rawPredictions = await classify(normalizedText, onProgress);
  const scoresByEmotion = new Map<EmotionLabel, number>();
  for (const prediction of rawPredictions) {
    const key = prediction.label.toLowerCase().trim();
    const emotion = EMOTION_SYNONYMS[key];
    if (emotion && Number.isFinite(prediction.score)) {
      scoresByEmotion.set(emotion, prediction.score);
    }
  }

  const emotions: EmotionScore[] = ALL_EMOTIONS.map((emotion) => ({
    emotion,
    confidence: scoresByEmotion.get(emotion) ?? 0,
    label: emotion.charAt(0).toUpperCase() + emotion.slice(1),
  })).sort((a, b) => b.confidence - a.confidence);

  if (emotions.every(e => e.confidence === 0)) {
    throw new Error('The emotion model returned an unsupported result. Please try again.');
  }

  const dominantEmotion = emotions[0].emotion;
  return {
    id: `text-${Date.now()}`,
    timestamp: new Date().toISOString(),
    inputText: normalizedText,
    dominantEmotion,
    emotions,
    keyThemes: [],
    journalingPrompts: JOURNALING_PROMPTS[dominantEmotion] ?? JOURNALING_PROMPTS.neutral ?? [],
    selfCareRecommendations: [],
    disclaimer: 'AI-generated emotion labels are estimates from English text and may be wrong. They do not measure mental health or provide a diagnosis.',
    isDemo: false,
  };
}

export type { ProgressInfo };
