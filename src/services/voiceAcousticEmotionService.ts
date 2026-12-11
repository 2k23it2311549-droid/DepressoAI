export interface VoiceAcousticPrediction {
  label: string;
  score: number;
}

type WorkerMessage =
  | { id: number; type: 'progress'; status?: string; file?: string; progress?: number }
  | { id: number; type: 'result'; predictions: VoiceAcousticPrediction[] }
  | { id: number; type: 'error'; message: string };

let worker: Worker | undefined;
let requestId = 0;
const pending = new Map<number, {
  resolve: (predictions: VoiceAcousticPrediction[]) => void;
  reject: (error: Error) => void;
  onProgress?: (message: string) => void;
}>();

function cleanModelName(fileName?: string): string {
  if (!fileName) return 'voice emotion model weights';
  const name = fileName.split('/').at(-1) ?? fileName;
  return /onnx/i.test(name) ? 'voice emotion model weights' : name;
}

function getWorker(): Worker {
  if (worker) return worker;
  worker = new Worker(new URL('../workers/voiceEmotionWorker.ts', import.meta.url), { type: 'module' });
  worker.addEventListener('message', (event: MessageEvent<WorkerMessage>) => {
    const message = event.data;
    if (message.id === -1 && message.type === 'progress') {
      const file = cleanModelName(message.file);
      const status = typeof message.progress === 'number'
        ? `Downloading ${file}… ${Math.round(message.progress)}%`
        : message.status === 'done' ? `Loaded ${file}` : `Preparing ${file}…`;
      for (const task of pending.values()) task.onProgress?.(status);
      return;
    }

    const task = pending.get(message.id);
    if (!task) return;
    pending.delete(message.id);
    if (message.type === 'error') task.reject(new Error(message.message));
    else if (message.type === 'result') task.resolve(message.predictions);
  });
  worker.addEventListener('error', () => {
    for (const task of pending.values()) task.reject(new Error('The voice emotion model worker stopped unexpectedly.'));
    pending.clear();
    worker?.terminate();
    worker = undefined;
  });
  return worker;
}

/** Analyze 16 kHz mono audio on-device. The worker segments long recordings. */
export function analyzeVoiceAcoustics(
  audio: Float32Array,
  onProgress?: (message: string) => void,
): Promise<VoiceAcousticPrediction[]> {
  const id = ++requestId;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject, onProgress });
    const transferable = audio.slice();
    getWorker().postMessage({ id, audio: transferable }, [transferable.buffer]);
  });
}
