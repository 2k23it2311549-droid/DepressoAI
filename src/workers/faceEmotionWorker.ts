import { pipeline } from '@huggingface/transformers';

const MODEL_ID = 'onnx-community/face-emotion-detection-ONNX';
const MODEL_REVISION = '905691b2f5f19e65b2dc909b01f0451a2e81d963';

type Prediction = { label: string; score: number };
type Classifier = (image: string, options: { top_k: null }) => Promise<Prediction[]>;

/**
 * Start downloading the ONNX model the moment this Worker is created.
 * This way the model is ready (or still downloading) before the user ever
 * clicks "Analyze", instead of starting the download only on first click.
 *
 * Progress messages use id = -1 so the main thread can distinguish them
 * from real per-request progress (which use positive ids).
 */
let classifierPromise: Promise<Classifier> = pipeline('image-classification', MODEL_ID, {
  dtype: 'uint8',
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

self.onmessage = async (
  event: MessageEvent<{ id: number; image: string; modelId: string; revision: string }>,
) => {
  const { id, image } = event.data;
  try {
    const classifier = await classifierPromise;
    self.postMessage({ id, type: 'status', status: 'Classifying visible expression…' });
    const predictions = await classifier(image, { top_k: null });
    self.postMessage({ id, type: 'result', predictions });
  } catch (error) {
    // Reset so a future request can retry the download
    classifierPromise = pipeline('image-classification', MODEL_ID, {
      dtype: 'uint8',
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
          ? 'Could not download the on-device model. Check your internet connection and try again.'
          : cleanDetail
            ? `The on-device face model could not run: ${cleanDetail}`
            : 'The on-device face model could not run. Please try another clear face photo.',
    });
  }
};
