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
