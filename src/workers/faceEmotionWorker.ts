import { pipeline } from '@huggingface/transformers';

type Prediction = { label: string; score: number };
type Classifier = (image: string, options: { top_k: null }) => Promise<Prediction[]>;

let classifierPromise: Promise<Classifier> | undefined;

self.onmessage = async (event: MessageEvent<{ id: number; image: string; modelId: string; revision: string }>) => {
  const { id, image, modelId, revision } = event.data;
  try {
    classifierPromise ??= pipeline('image-classification', modelId, {
      dtype: 'uint8',
      revision,
      progress_callback: (progress: { status?: string; file?: string; progress?: number }) => {
        self.postMessage({ id, type: 'progress', status: progress.status, file: progress.file, progress: progress.progress });
      },
    }) as Promise<Classifier>;
    const classifier = await classifierPromise;
    self.postMessage({ id, type: 'status', status: 'Classifying visible expression…' });
    const predictions = await classifier(image, { top_k: null });
    self.postMessage({ id, type: 'result', predictions });
  } catch (error) {
    classifierPromise = undefined;
    const detail = error instanceof Error ? error.message : '';
    const cleanDetail = detail.replace(/onnx/gi, 'neural model');
    self.postMessage({
      id,
      type: 'error',
      message: detail.includes('fetch') || detail.includes('network')
        ? 'Could not download the on-device model. Check your internet connection and try again.'
        : cleanDetail ? `The on-device face model could not run: ${cleanDetail}` : 'The on-device face model could not run. Please try another clear face photo.',
    });
  }
};
