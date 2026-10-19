import { pipeline } from '@huggingface/transformers';

const MODEL_ID = 'onnx-community/emotion-english-distilroberta-base-ONNX';
const MODEL_REVISION = 'f4407dc20b99ae081ab2e4f089595e70c1609f59';
type Prediction = { label: string; score: number };
type Classifier = (text: string, options: { top_k: null }) => Promise<Prediction[]>;

let classifierPromise: Promise<Classifier> | undefined;

self.onmessage = async (event: MessageEvent<{ id: number; text: string }>) => {
  const { id, text } = event.data;
  try {
    classifierPromise ??= pipeline('text-classification', MODEL_ID, {
      dtype: 'int8',
      revision: MODEL_REVISION,
      progress_callback: (progress: { status?: string; file?: string; progress?: number }) => {
        self.postMessage({ id, type: 'progress', status: progress.status, file: progress.file, progress: progress.progress });
      },
    }) as Promise<Classifier>;

    const classifier = await classifierPromise;
    self.postMessage({ id, type: 'status', status: 'Running the on-device emotion model…' });
    const predictions = await classifier(text, { top_k: null });
    self.postMessage({ id, type: 'result', predictions });
  } catch (error) {
    classifierPromise = undefined;
    const detail = error instanceof Error ? error.message : '';
    const cleanDetail = detail.replace(/onnx/gi, 'neural model');
    self.postMessage({
      id,
      type: 'error',
      message: detail.includes('fetch') || detail.includes('network')
        ? 'The on-device model could not download. Check your internet connection and try again.'
        : `The text emotion model encountered an issue: ${cleanDetail || 'Please try again.'}`,
    });
  }
};
