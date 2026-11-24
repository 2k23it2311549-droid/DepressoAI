import type { EmotionLabel, EmotionScore, FaceAnalysisResult } from '../types';
import { emotionSelfCareSuggestions } from '../data/mockData';

const FER_MODEL_ID = 'onnx-community/face-emotion-detection-ONNX';
const FER_MODEL_REVISION = '905691b2f5f19e65b2dc909b01f0451a2e81d963';
const FER_LABELS: Array<{ label: string; emotion: EmotionLabel }> = [
  { label: 'Angry', emotion: 'angry' },
  { label: 'Disgust', emotion: 'disgusted' },
  { label: 'Fear', emotion: 'fearful' },
  { label: 'Happy', emotion: 'happy' },
  { label: 'Sad', emotion: 'sad' },
  { label: 'Surprise', emotion: 'surprised' },
  { label: 'Neutral', emotion: 'neutral' },
];

type RawPrediction = { label: string; score: number };
type FaceWorkerMessage =
  | { id: number; type: 'progress'; status?: string; file?: string; progress?: number }
  | { id: number; type: 'status'; status: string }
  | { id: number; type: 'result'; predictions: RawPrediction[] }
  | { id: number; type: 'error'; message: string };

let worker: Worker | undefined;
let requestId = 0;
const pending = new Map<number, {
  resolve: (predictions: RawPrediction[]) => void;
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

function getWorker() {
  if (worker) return worker;
  worker = new Worker(new URL('../workers/faceEmotionWorker.ts', import.meta.url), { type: 'module' });
  worker.addEventListener('message', (event: MessageEvent<FaceWorkerMessage>) => {
    const message = event.data;
    // id === -1 means a preload broadcast — no pending task to notify
    if (message.id === -1) return;
    const task = pending.get(message.id);
    if (!task) return;
    if (message.type === 'progress') {
      const file = cleanModelName(message.file);
      task.onProgress?.(typeof message.progress === 'number'
        ? `Downloading ${file}… ${Math.round(message.progress)}%`
        : message.status === 'done' ? `Loaded ${file}` : `Preparing ${file}…`);
      return;
    }
    if (message.type === 'status') {
      task.onProgress?.(message.status.replace(/onnx/gi, 'neural model'));
      return;
    }
    pending.delete(message.id);
    if (message.type === 'error') task.reject(new Error(message.message));
    else task.resolve(message.predictions);
  });
  worker.addEventListener('error', () => {
    for (const task of pending.values()) task.reject(new Error('The face emotion model worker stopped unexpectedly.'));
    pending.clear();
    worker?.terminate();
    worker = undefined;
  });
  return worker;
}

/**
 * Eagerly spin up the Web Worker so the HuggingFace ONNX model starts
 * downloading in the background immediately — not on the first user click.
 * Call this when the FaceAnalysis page mounts.
 */
export function warmupFaceWorker(): void {
  getWorker();
}

function classify(croppedFace: string, onProgress?: (message: string) => void): Promise<RawPrediction[]> {
  const id = ++requestId;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject, onProgress });
    getWorker().postMessage({ id, image: croppedFace, modelId: FER_MODEL_ID, revision: FER_MODEL_REVISION });
  });
}

const FER_SYNONYMS: Record<string, EmotionLabel> = {
  angry: 'angry',
  anger: 'angry',
  disgust: 'disgusted',
  disgusted: 'disgusted',
  fear: 'fearful',
  fearful: 'fearful',
  happy: 'happy',
  happiness: 'happy',
  joy: 'happy',
  sad: 'sad',
  sadness: 'sad',
  surprise: 'surprised',
  surprised: 'surprised',
  neutral: 'neutral',
};

// ---------------------------------------------------------------------------
// MediaPipe FaceDetector — singleton, never closed between analyses
// ---------------------------------------------------------------------------

/**
 * Cached promise for the MediaPipe FaceDetector instance.
 * Resolves to the detector or null when MediaPipe is unavailable (e.g. offline).
 */
let cachedDetectorPromise: Promise<any | null> | undefined;

async function createFaceDetector(): Promise<any> {
  // Use a plain dynamic import — no new Function() required when bundled via
  // Vite's optimizeDeps.exclude configuration (see vite.config.ts).
  // Falls back to a CDN dynamic import compatible with strict-mode bundlers.
  const importFromCdn = (url: string) =>
    // eslint-disable-next-line no-new-func
    (new Function('u', 'return import(u)') as (u: string) => Promise<Record<string, any>>)(url);

  const vision = await importFromCdn('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.22/+esm');
  const fileset = await vision.FilesetResolver.forVisionTasks(
    'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.22/wasm',
  );
  return vision.FaceDetector.createFromOptions(fileset, {
    baseOptions: {
      modelAssetPath:
        'https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite',
    },
    runningMode: 'IMAGE',
    minDetectionConfidence: 0.35,
  });
}

/**
 * Returns the cached FaceDetector, creating it on first call.
 * Subsequent calls reuse the same instance — MediaPipe is NOT re-downloaded.
 */
function getFaceDetector(): Promise<any | null> {
  if (!cachedDetectorPromise) {
    cachedDetectorPromise = createFaceDetector().catch((err) => {
      console.warn('MediaPipe FaceDetector could not be initialised, will fall back to center crop:', err);
      cachedDetectorPromise = undefined; // allow retry next time
      return null;
    });
  }
  return cachedDetectorPromise;
}

/**
 * Eagerly initialise the MediaPipe FaceDetector so it is ready before the
 * user clicks "Analyze". Call this when the FaceAnalysis page mounts.
 */
export function warmupFaceDetector(): void {
  getFaceDetector();
}

// ---------------------------------------------------------------------------
// Image preprocessing helpers
// ---------------------------------------------------------------------------

function renderGrayscaleCrop(
  image: HTMLImageElement,
  sx: number,
  sy: number,
  sw: number,
  sh: number,
): string {
  const canvas = document.createElement('canvas');
  canvas.width = 48;
  canvas.height = 48;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Your browser could not prepare this image for analysis.');
  context.fillStyle = '#808080';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.filter = 'grayscale(1)';
  context.drawImage(image, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 1);
}

function cropCenterFace(image: HTMLImageElement): string {
  const side = Math.min(image.width, image.height) * 0.75;
  const sourceX = (image.width - side) / 2;
  const sourceY = Math.max(0, (image.height - side) / 2 - image.height * 0.05);
  return renderGrayscaleCrop(image, sourceX, sourceY, side, side);
}

/**
 * Check whether an RGBA pixel buffer is effectively black or a uniform blank frame.
 * Used to reject covered webcams or blank images before running emotion inference.
 */
export function isFrameTooDarkOrBlank(pixels: Uint8ClampedArray): boolean {
  const count = pixels.length / 4;
  if (count === 0) return true;
  let sum = 0;
  let sumSq = 0;
  for (let i = 0; i < pixels.length; i += 4) {
    const lum = 0.299 * pixels[i] + 0.587 * pixels[i + 1] + 0.114 * pixels[i + 2];
    sum += lum;
    sumSq += lum * lum;
  }
  const mean = sum / count;
  const variance = Math.max(0, sumSq / count - mean * mean);
  const stdDev = Math.sqrt(variance);
  return mean < 12 || stdDev < 4;
}

function assertUsableFrame(image: HTMLImageElement): void {
  const probe = document.createElement('canvas');
  probe.width = 64;
  probe.height = 64;
  const ctx = probe.getContext('2d');
  if (!ctx) return;
  ctx.drawImage(image, 0, 0, probe.width, probe.height);
  const { data } = ctx.getImageData(0, 0, probe.width, probe.height);
  if (isFrameTooDarkOrBlank(data)) {
    throw new Error('The image is too dark or blank. Please uncover your camera or improve lighting and try again.');
  }
}

async function cropLargestFace(imageData: string): Promise<{ croppedFace: string; faceDetected: boolean }> {
  const image = new Image();
  image.src = imageData;
  await image.decode();

  assertUsableFrame(image);

  // Reuse the cached singleton — no new download, no detector.close()
  const detector = await getFaceDetector();
  if (detector) {
    let detections: any[] | undefined;
    try {
      const result = detector.detect(image);
      detections = result.detections;
    } catch (err) {
      // Detection threw an error — fall through to center crop
      console.warn('MediaPipe detection error, using center crop fallback:', err);
    }

    if (Array.isArray(detections)) {
      const detection = detections
        .filter((item: any) => item.boundingBox)
        .sort(
          (a: any, b: any) =>
            b.boundingBox.width * b.boundingBox.height - a.boundingBox.width * a.boundingBox.height,
        )[0];

      if (!detection) {
        throw new Error('No face detected in the image. Please center your face in good lighting and try again.');
      }

      const box = detection.boundingBox;
      // FER2013 uses tightly cropped 48×48 grayscale faces.
      const side = Math.max(box.width * 1.28, box.height * 1.36);
      const centerX = box.originX + box.width / 2;
      const centerY = box.originY + box.height / 2;
      const sourceX = centerX - side / 2;
      const sourceY = centerY - side / 2;
      return {
        croppedFace: renderGrayscaleCrop(image, sourceX, sourceY, side, side),
        faceDetected: true,
      };
    }
    // NOTE: We intentionally do NOT call detector.close() here.
    // Keeping the detector alive avoids the full WASM re-initialisation
    // cost (~2–8 s) on every subsequent analysis.
  }

  // Only fall back to center portrait framing if MediaPipe itself was unavailable (e.g., offline)
  return { croppedFace: cropCenterFace(image), faceDetected: false };
}

/**
 * Normalize raw FER2013 model outputs (supporting both human-readable labels
 * and generic `label_N` indices) into sorted `EmotionScore[]`.
 */
export function mapFerPredictions(raw: RawPrediction[]): EmotionScore[] {
  const byEmotion = new Map<EmotionLabel, number>();
  for (const item of raw) {
    const genericId = /^label_(\d+)$/i.exec(item.label);
    let emotionKey: EmotionLabel | undefined;
    if (genericId) {
      const idx = Number(genericId[1]);
      emotionKey = FER_LABELS[idx]?.emotion;
    } else {
      const norm = item.label.toLowerCase().trim();
      emotionKey = FER_SYNONYMS[norm] || FER_LABELS.find((l) => l.label.toLowerCase() === norm)?.emotion;
    }
    if (emotionKey && Number.isFinite(item.score)) {
      byEmotion.set(emotionKey, item.score);
    }
  }

  const emotions: EmotionScore[] = FER_LABELS.map(({ emotion }) => ({
    emotion,
    label:
      emotion === 'disgusted'
        ? 'Disgust'
        : emotion === 'fearful'
          ? 'Fear'
          : emotion.charAt(0).toUpperCase() + emotion.slice(1),
    confidence: byEmotion.get(emotion) ?? 0,
  })).sort((a, b) => b.confidence - a.confidence);

  if (emotions.every((item) => item.confidence === 0)) {
    throw new Error('The FER2013 model returned an unsupported result. Please try again.');
  }
  return emotions;
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

export async function analyzeFace(
  imageData: string | Blob,
  onProgress?: (message: string) => void,
): Promise<FaceAnalysisResult> {
  onProgress?.('Locating face in the image…');
  const dataUrl =
    typeof imageData === 'string'
      ? imageData
      : await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () =>
            typeof reader.result === 'string'
              ? resolve(reader.result)
              : reject(new Error('Could not read image.'));
          reader.onerror = () => reject(new Error('Could not read image.'));
          reader.readAsDataURL(imageData);
        });

  const { croppedFace, faceDetected } = await cropLargestFace(dataUrl);
  onProgress?.('Loading the FER2013 on-device model…');
  const raw = await classify(croppedFace, onProgress);

  const emotions = mapFerPredictions(raw);

  const dominantEmotion = emotions[0].emotion;
  const suggestions = emotionSelfCareSuggestions[dominantEmotion] ?? [];
  const wellnessTip = suggestions[0] ?? 'Take a moment to check in with yourself.';
  return {
    id: `face-${Date.now()}`,
    timestamp: new Date().toISOString(),
    dominantEmotion,
    emotions,
    confidence: emotions[0].confidence,
    faceDetected,
    wellnessTip,
    disclaimer:
      'FER2013 model estimate of visible facial expression only. It cannot reliably identify someone\u2019s feelings or mental health, and is not a diagnosis.',
    isDemo: false,
  };
}

export function isCameraAvailable(): boolean {
  return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
}
