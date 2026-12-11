type WhisperWorkerMessage =
  | { id: number; type: 'progress'; status?: string; file?: string; progress?: number }
  | { id: number; type: 'status'; status: string }
  | { id: number; type: 'result'; text: string }
  | { id: number; type: 'error'; message: string };

let worker: Worker | undefined;
let requestId = 0;
const pending = new Map<
  number,
  {
    resolve: (text: string) => void;
    reject: (error: Error) => void;
    onProgress?: (message: string) => void;
  }
>();

function cleanModelName(fileName?: string): string {
  if (!fileName) return 'speech model weights';
  const name = fileName.split('/').at(-1) ?? fileName;
  if (/onnx/i.test(name)) return 'speech model weights';
  return name;
}

function getWorker(): Worker {
  if (worker) return worker;
  worker = new Worker(new URL('../workers/whisperWorker.ts', import.meta.url), { type: 'module' });
  worker.addEventListener('message', (event: MessageEvent<WhisperWorkerMessage>) => {
    const message = event.data;
    if (message.id === -1) return;
    const task = pending.get(message.id);
    if (!task) return;
    if (message.type === 'progress') {
      const file = cleanModelName(message.file);
      task.onProgress?.(
        typeof message.progress === 'number'
          ? `Downloading ${file}… ${Math.round(message.progress)}%`
          : message.status === 'done'
            ? `Loaded ${file}`
            : `Preparing ${file}…`,
      );
      return;
    }
    if (message.type === 'status') {
      task.onProgress?.(message.status.replace(/onnx/gi, 'neural model'));
      return;
    }
    pending.delete(message.id);
    if (message.type === 'error') task.reject(new Error(message.message));
    else task.resolve(message.text);
  });
  worker.addEventListener('error', () => {
    for (const task of pending.values()) {
      task.reject(new Error('The on-device speech transcription worker stopped unexpectedly.'));
    }
    pending.clear();
    worker?.terminate();
    worker = undefined;
  });
  return worker;
}

/**
 * Eagerly spin up the Whisper Web Worker when VoiceCompanion mounts so the
 * quantized speech model downloads in the background before the user records.
 */
export function warmupWhisperWorker(): void {
  getWorker();
}

/**
 * Decode an audio Blob (webm/ogg/mp4/wav) into a 16 kHz mono Float32Array
 * suitable for Whisper ONNX inference.
 */
export async function decodeAudioTo16kMono(blob: Blob): Promise<Float32Array> {
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) {
    throw new Error('Web Audio API is unavailable in this browser.');
  }
  const arrayBuffer = await blob.arrayBuffer();
  const audioCtx = new AudioCtx();
  try {
    const decoded = await audioCtx.decodeAudioData(arrayBuffer);
    const targetSampleRate = 16000;
    const frameCount = Math.max(1, Math.ceil(decoded.duration * targetSampleRate));
    const offlineCtx = new OfflineAudioContext(1, frameCount, targetSampleRate);
    const source = offlineCtx.createBufferSource();
    source.buffer = decoded;
    source.connect(offlineCtx.destination);
    source.start(0);
    const rendered = await offlineCtx.startRendering();
    return rendered.getChannelData(0);
  } finally {
    audioCtx.close().catch(() => {});
  }
}

/**
 * Transcribe a recorded audio Blob completely on-device using Whisper-tiny.
 */
export async function transcribeAudioBlob(
  blob: Blob,
  onProgress?: (message: string) => void,
): Promise<string> {
  onProgress?.('Preparing audio for on-device Whisper transcription…');
  const pcm16k = await decodeAudioTo16kMono(blob);
  return transcribeAudioSamples(pcm16k, onProgress);
}

/** Transcribe already decoded 16 kHz mono samples without decoding a Blob twice. */
export async function transcribeAudioSamples(
  pcm16k: Float32Array,
  onProgress?: (message: string) => void,
): Promise<string> {
  const id = ++requestId;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject, onProgress });
    // Transfer a copy so the caller can also pass the samples to the emotion model.
    const transferable = pcm16k.slice();
    getWorker().postMessage({ id, audio: transferable }, [transferable.buffer]);
  });
}
