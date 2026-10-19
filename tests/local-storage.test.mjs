import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';

const values = new Map();
globalThis.localStorage = {
  get length() { return values.size; },
  getItem(key) { return values.has(key) ? values.get(key) : null; },
  setItem(key, value) { values.set(String(key), String(value)); },
  removeItem(key) { values.delete(key); },
  key(index) { return [...values.keys()][index] ?? null; },
};

async function loadTypeScriptModule(path, replacements = []) {
  let source = await readFile(new URL(path, import.meta.url), 'utf8');
  for (const [before, after] of replacements) source = source.replace(before, after);
  const { outputText, diagnostics } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
    reportDiagnostics: true,
  });
  const errors = diagnostics?.filter(item => item.category === ts.DiagnosticCategory.Error) ?? [];
  assert.deepEqual(errors, [], `Could not transpile ${path}`);
  return import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`);
}

const moodService = await loadTypeScriptModule('../src/services/moodService.ts');
const demoApi = await loadTypeScriptModule('../src/services/api.ts', [
  ["import.meta.env.VITE_DEMO_MODE === 'true'", 'true'],
]);

test.beforeEach(() => values.clear());

test('mood entries persist, list, and delete from localStorage', () => {
  const entry = moodService.saveMoodEntry({
    date: '2026-10-18', mood: 'calm', intensity: 3, tags: ['test'], source: 'manual',
  });

  assert.match(entry.id, /^mood-/);
  assert.equal(moodService.getMoodEntries()[0].id, entry.id);
  assert.equal(moodService.getMoodEntriesByRange(1)[0].id, entry.id);

  moodService.deleteMoodEntry(entry.id);
  assert.deepEqual(moodService.getMoodEntries(), []);
});

test('mood history handles malformed storage and can be cleared', () => {
  localStorage.setItem('emotionvision_mood_history', '{bad json');
  assert.deepEqual(moodService.getMoodEntries(), []);

  moodService.saveMoodEntry({
    date: '2026-10-18', mood: 'happy', intensity: 4, tags: [], source: 'manual',
  });
  moodService.clearMoodHistory();
  assert.equal(localStorage.getItem('emotionvision_mood_history'), null);
});

test('demo screening summaries persist and support deletion', async () => {
  const saved = await demoApi.saveScreening(4, 2, 2);
  assert.equal(saved.total, 4);
  assert.equal(saved.mood, 2);
  assert.equal(saved.anxiety, 2);
  assert.equal((await demoApi.getScreenings())[0].id, saved.id);

  await demoApi.deleteScreening(saved.id);
  assert.deepEqual(await demoApi.getScreenings(), []);
});

test('clear demo data removes only EmotionVision keys', () => {
  localStorage.setItem('emotionvision_profile_name', 'Test Profile');
  localStorage.setItem('another_app_preference', 'keep');

  demoApi.clearLocalDemoData();

  assert.equal(localStorage.getItem('emotionvision_profile_name'), null);
  assert.equal(localStorage.getItem('another_app_preference'), 'keep');
});
