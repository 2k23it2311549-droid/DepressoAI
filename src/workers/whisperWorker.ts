import { pipeline } from '@huggingface/transformers';

const WHISPER_MODEL_ID = 'onnx-community/whisper-tiny.en';

type AsrOutput = { text: string };
type Transcriber = (audio: Float32Array) => Promise<AsrOutput>;

/**
 * Eagerly start downloading the quantized Whisper-tiny ONNX model as soon as
 * the Worker is created so universal browser transcription is ready before
 * the user finishes recording.
 */
let transcriberPromise: Promise<Transcriber> = pipeline(
  'automatic-speech-recognition',
  WHISPER_MODEL_ID,
  {
    dtype: 'q8',
    progress_callback: (progress: { status?: string; file?: string; progress?: number }) => {
      self.postMessage({
        id: -1,
        type: 'progress',
        status: progress.status,
        file: progress.file,
        progress: progress.progress,
      });
    },
  },
) as Promise<Transcriber>;

self.onmessage = async (event: MessageEvent<{ id: number; audio: Float32Array }>) => {
  const { id, audio } = event.data;
  try {
    const transcribe = await transcriberPromise;
    self.postMessage({ id, type: 'status', status: 'Transcribing speech on-device (Whisper)…' });
    const result = await transcribe(audio);
    self.postMessage({ id, type: 'result', text: (result?.text ?? '').trim() });
  } catch (error) {
    transcriberPromise = pipeline('automatic-speech-recognition', WHISPER_MODEL_ID, {
      dtype: 'q8',
      progress_callback: (progress: { status?: string; file?: string; progress?: number }) => {
        self.postMessage({
          id: -1,
          type: 'progress',
          status: progress.status,
          file: progress.file,
          progress: progress.progress,
        });
      },
    }) as Promise<Transcriber>;

    const detail = error instanceof Error ? error.message : '';
    const cleanDetail = detail.replace(/onnx/gi, 'neural model');
    self.postMessage({
      id,
      type: 'error',
      message:
        detail.includes('fetch') || detail.includes('network')
          ? 'Could not download the on-device speech model. Check your internet connection and try again.'
          : cleanDetail
            ? `On-device speech transcription failed: ${cleanDetail}`
            : 'On-device speech transcription could not run.',
    });
  }
};
