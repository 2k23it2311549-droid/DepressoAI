import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';

async function loadEmotionAnalysisService() {
  let source = await readFile(new URL('../src/services/emotionAnalysisService.ts', import.meta.url), 'utf8');
  // Stub out mockData import so the module loads cleanly in Node without Vite asset/data dependencies
  source = source.replace(
    "import { emotionSelfCareSuggestions } from '../data/mockData';",
    'const emotionSelfCareSuggestions = {};',
  );
  const { outputText, diagnostics } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
    reportDiagnostics: true,
  });
  const errors = diagnostics?.filter((d) => d.category === ts.DiagnosticCategory.Error) ?? [];
  assert.deepEqual(errors, [], 'Could not transpile emotionAnalysisService.ts');
  return import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`);
}

const faceService = await loadEmotionAnalysisService();

test('mapFerPredictions normalizes standard and synonym FER labels and sorts descending', () => {
  const scores = faceService.mapFerPredictions([
    { label: 'sadness', score: 0.15 },
    { label: 'joy', score: 0.72 },
    { label: 'Neutral', score: 0.08 },
    { label: 'anger', score: 0.05 },
  ]);

  assert.equal(scores.length, 7);
  assert.equal(scores[0].emotion, 'happy');
  assert.equal(scores[0].confidence, 0.72);
  assert.equal(scores[1].emotion, 'sad');
  assert.equal(scores[2].emotion, 'neutral');
  assert.equal(scores[3].emotion, 'angry');
  assert.equal(scores.find((s) => s.emotion === 'disgusted')?.label, 'Disgust');
  assert.equal(scores.find((s) => s.emotion === 'fearful')?.label, 'Fear');
});

test('mapFerPredictions supports generic label_N indices from ONNX heads', () => {
  const scores = faceService.mapFerPredictions([
    { label: 'label_0', score: 0.1 }, // angry
    { label: 'label_3', score: 0.65 }, // happy
    { label: 'label_6', score: 0.25 }, // neutral
  ]);

  assert.equal(scores[0].emotion, 'happy');
  assert.equal(scores[0].confidence, 0.65);
  assert.equal(scores[1].emotion, 'neutral');
  assert.equal(scores[2].emotion, 'angry');
});

test('mapFerPredictions rejects unsupported or all-zero predictions', () => {
  assert.throws(
    () => faceService.mapFerPredictions([{ label: 'unknown_class', score: 0.99 }]),
    /unsupported result/i,
  );
  assert.throws(
    () => faceService.mapFerPredictions([{ label: 'happy', score: 0 }]),
    /unsupported result/i,
  );
});

test('isFrameTooDarkOrBlank detects black or flat frames and accepts normal images', () => {
  // Pure black 4x4 RGBA frame
  const black = new Uint8ClampedArray(4 * 4 * 4);
  for (let i = 3; i < black.length; i += 4) black[i] = 255;
  assert.equal(faceService.isFrameTooDarkOrBlank(black), true);

  // Uniform gray flat frame (mean=128, stdDev=0)
  const flatGray = new Uint8ClampedArray(4 * 4 * 4).fill(128);
  assert.equal(faceService.isFrameTooDarkOrBlank(flatGray), true);

  // Normal varied frame (alternating bright/dark pixels)
  const varied = new Uint8ClampedArray(4 * 4 * 4);
  for (let i = 0; i < varied.length; i += 4) {
    const v = (i / 4) % 2 === 0 ? 40 : 200;
    varied[i] = v;
    varied[i + 1] = v;
    varied[i + 2] = v;
    varied[i + 3] = 255;
  }
  assert.equal(faceService.isFrameTooDarkOrBlank(varied), false);
});
