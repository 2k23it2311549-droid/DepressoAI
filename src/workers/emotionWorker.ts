import { pipeline } from '@huggingface/transformers';

const MODEL_ID = 'onnx-community/emotion-english-distilroberta-base-ONNX';
const MODEL_REVISION = 'f4407dc20b99ae081ab2e4f089595e70c1609f59';

type Prediction = { label: string; score: number };
type Classifier = (text: string, options: { top_k: null }) => Promise<Prediction[]>;

/**
 * Start downloading the ONNX text emotion model immediately when this Worker
 * is created, so the model is ready before the user clicks "Analyze".
 * Progress messages use id = -1 to distinguish them from per-request messages.
 */
let classifierPromise: Promise<Classifier> = pipeline('text-classification', MODEL_ID, {
  dtype: 'int8',
  revision: MODEL_REVISION,
  progress_callback: (progress: { status?: string; file?: string; progress?: number }) => {
    self.postMessage({
      id: -1,
      type: 'progress',
      status: progress.status,
      file: progress.file,
      progress: progress.progress,
    });
  },
}) as Promise<Classifier>;

self.onmessage = async (event: MessageEvent<{ id: number; text: string }>) => {
  const { id, text } = event.data;
  try {
    const classifier = await classifierPromise;
    self.postMessage({ id, type: 'status', status: 'Running the on-device emotion model…' });
    const predictions = await classifier(text, { top_k: null });
    self.postMessage({ id, type: 'result', predictions });
  } catch (error) {
    // Reset so a future request can retry the download
    classifierPromise = pipeline('text-classification', MODEL_ID, {
      dtype: 'int8',
      revision: MODEL_REVISION,
      progress_callback: (progress: { status?: string; file?: string; progress?: number }) => {
        self.postMessage({
          id: -1,
          type: 'progress',
          status: progress.status,
          file: progress.file,
          progress: progress.progress,
        });
      },
    }) as Promise<Classifier>;

    const detail = error instanceof Error ? error.message : '';
    const cleanDetail = detail.replace(/onnx/gi, 'neural model');
    self.postMessage({
      id,
      type: 'error',
      message:
        detail.includes('fetch') || detail.includes('network')
          ? 'The on-device model could not download. Check your internet connection and try again.'
          : `The text emotion model encountered an issue: ${cleanDetail || 'Please try again.'}`,
    });
  }
};
