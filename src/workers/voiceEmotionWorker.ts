import { pipeline } from '@huggingface/transformers';

const MODEL_ID = 'onnx-community/wav2vec2-emotion-recognition-ONNX';
const SAMPLE_RATE = 16_000;
const CHUNK_SECONDS = 8;
const CHUNK_OVERLAP_SECONDS = 1;

type Prediction = { label: string; score: number };
type Classifier = (audio: Float32Array, options: { top_k: number }) => Promise<Prediction[]>;

const classifierPromise = pipeline('audio-classification', MODEL_ID, {
  dtype: 'q8',
  progress_callback: (progress: { status?: string; file?: string; progress?: number }) => {
    self.postMessage({ id: -1, type: 'progress', ...progress });
  },
}) as Promise<Classifier>;

function rms(samples: Float32Array): number {
  let sum = 0;
  for (let index = 0; index < samples.length; index += 1) sum += samples[index] * samples[index];
  return Math.sqrt(sum / Math.max(1, samples.length));
}

self.onmessage = async (event: MessageEvent<{ id: number; audio: Float32Array }>) => {
  const { id, audio } = event.data;
  try {
    if (audio.length < SAMPLE_RATE) {
      throw new Error('Please record at least one second of clear speech for voice emotion analysis.');
    }
    const overallRms = rms(audio);
    if (overallRms < 0.003) {
      throw new Error('No clear speech detected. Move closer to the microphone and speak clearly.');
    }

    const classifier = await classifierPromise;
    const chunkSamples = CHUNK_SECONDS * SAMPLE_RATE;
    const strideSamples = (CHUNK_SECONDS - CHUNK_OVERLAP_SECONDS) * SAMPLE_RATE;
    const aggregate = new Map<string, number>();
    let totalWeight = 0;

    for (let start = 0; start < audio.length; start += strideSamples) {
      const chunk = audio.slice(start, Math.min(start + chunkSamples, audio.length));
      if (chunk.length < SAMPLE_RATE || rms(chunk) < 0.003) continue;
      const predictions = await classifier(chunk, { top_k: 7 });
      const weight = chunk.length / SAMPLE_RATE;
      for (const prediction of predictions) {
        if (Number.isFinite(prediction.score)) {
          const label = prediction.label.toLowerCase().trim();
          aggregate.set(label, (aggregate.get(label) ?? 0) + prediction.score * weight);
        }
      }
      totalWeight += weight;
      if (start + chunkSamples >= audio.length) break;
    }

    if (totalWeight === 0 || aggregate.size === 0) {
      throw new Error('No clear speech segments were found in the recording. Please try again.');
    }

    const predictions = Array.from(aggregate, ([label, score]) => ({ label, score: score / totalWeight }))
      .sort((a, b) => b.score - a.score);
    self.postMessage({ id, type: 'result', predictions });
  } catch (error) {
    self.postMessage({
      id,
      type: 'error',
      message: error instanceof Error ? error.message : 'On-device voice emotion analysis could not run.',
    });
  }
};
