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

async function createFaceDetector() {
  // MediaPipe is loaded only when the user starts a face analysis.
  const importFromUrl = new Function('url', 'return import(url)') as (url: string) => Promise<Record<string, any>>;
  const vision = await importFromUrl('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.22/+esm');
  const fileset = await vision.FilesetResolver.forVisionTasks(
    'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.22/wasm',
  );
  return vision.FaceDetector.createFromOptions(fileset, {
    baseOptions: {
      modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite',
    },
    runningMode: 'IMAGE',
    minDetectionConfidence: 0.35,
  });
}

function renderGrayscaleCrop(image: HTMLImageElement, sx: number, sy: number, sw: number, sh: number): string {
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
  const sourceY = Math.max(0, (image.height - side) / 2 - (image.height * 0.05));
  return renderGrayscaleCrop(image, sourceX, sourceY, side, side);
}

async function cropLargestFace(imageData: string): Promise<string> {
  const image = new Image();
  image.src = imageData;
  await image.decode();

  try {
    const detector = await createFaceDetector();
    try {
      const result = detector.detect(image);
      const detection = result.detections
        ?.filter((item: any) => item.boundingBox)
        .sort((a: any, b: any) => (b.boundingBox.width * b.boundingBox.height) - (a.boundingBox.width * a.boundingBox.height))[0];

      if (detection) {
        const box = detection.boundingBox;
        // FER2013 uses tightly cropped 48x48 grayscale faces.
        const side = Math.max(box.width * 1.28, box.height * 1.36);
        const centerX = box.originX + box.width / 2;
        const centerY = box.originY + box.height / 2;
        const sourceX = centerX - side / 2;
        const sourceY = centerY - side / 2;
        return renderGrayscaleCrop(image, sourceX, sourceY, side, side);
      }
    } finally {
      detector.close();
    }
  } catch (err) {
    // MediaPipe unavailable (e.g. offline or CDN unreachable) or detector closed
    console.warn('MediaPipe face detector not available, falling back to centered portrait crop:', err);
  }

  // Gracefully fall back to center portrait framing if no face bounding box was returned
  return cropCenterFace(image);
}

export async function analyzeFace(
  imageData: string | Blob,
  onProgress?: (message: string) => void,
): Promise<FaceAnalysisResult> {
  onProgress?.('Locating face in the image…');
  const dataUrl = typeof imageData === 'string'
    ? imageData
    : await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('Could not read image.'));
      reader.onerror = () => reject(new Error('Could not read image.'));
      reader.readAsDataURL(imageData);
    });
  const faceCrop = await cropLargestFace(dataUrl);
  onProgress?.('Loading the FER2013 on-device model…');
  const raw = await classify(faceCrop, onProgress);

  const byEmotion = new Map<EmotionLabel, number>();
  for (const item of raw) {
    const genericId = /^label_(\d+)$/i.exec(item.label);
    let emotionKey: EmotionLabel | undefined;
    if (genericId) {
      const idx = Number(genericId[1]);
      emotionKey = FER_LABELS[idx]?.emotion;
    } else {
      const norm = item.label.toLowerCase().trim();
      emotionKey = FER_SYNONYMS[norm] || FER_LABELS.find(l => l.label.toLowerCase() === norm)?.emotion;
    }
    if (emotionKey) {
      byEmotion.set(emotionKey, item.score);
    }
  }

  const emotions: EmotionScore[] = FER_LABELS.map(({ emotion }) => ({
    emotion,
    label: emotion === 'disgusted' ? 'Disgust' : emotion === 'fearful' ? 'Fear' : emotion.charAt(0).toUpperCase() + emotion.slice(1),
    confidence: byEmotion.get(emotion) ?? 0,
  })).sort((a, b) => b.confidence - a.confidence);

  if (emotions.every(item => item.confidence === 0)) {
    throw new Error('The FER2013 model returned an unsupported result. Please try again.');
  }

  const dominantEmotion = emotions[0].emotion;
  const suggestions = emotionSelfCareSuggestions[dominantEmotion] ?? [];
  const wellnessTip = suggestions[0] ?? 'Take a moment to check in with yourself.';
  return {
    id: `face-${Date.now()}`,
    timestamp: new Date().toISOString(),
    dominantEmotion,
    emotions,
    confidence: emotions[0].confidence,
    faceDetected: true,
    wellnessTip,
    disclaimer: 'FER2013 model estimate of visible facial expression only. It cannot reliably identify someone’s feelings or mental health, and is not a diagnosis.',
    isDemo: false,
  };
}

export function isCameraAvailable(): boolean {
  return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
}
