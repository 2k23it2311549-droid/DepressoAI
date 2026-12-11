import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';
import { pipeline } from '@huggingface/transformers';

const MODEL_ID = 'onnx-community/emotion-english-distilroberta-base-ONNX';
const MODEL_REVISION = 'f4407dc20b99ae081ab2e4f089595e70c1609f59';

const MOCK_ANALYZE_TEXT_CODE = `
const analyzeText = async (text, onProgress) => {
  if (text.length > 1000) throw new Error('Please keep your reflection under 1,000 characters.');
  globalThis.__lastAnalyzedText = text;
  return {
    id: 'mock-text-' + Date.now(),
    timestamp: new Date().toISOString(),
    inputText: text,
    dominantEmotion: globalThis.__mockDominantEmotion || 'neutral',
    emotions: [
      { emotion: globalThis.__mockDominantEmotion || 'neutral', confidence: globalThis.__mockConfidence || 0.88, label: 'Neutral' },
      { emotion: 'calm', confidence: 0.1, label: 'Calm' }
    ],
    keyThemes: [],
    journalingPrompts: [],
    selfCareRecommendations: [],
    disclaimer: 'Mock disclaimer',
    isDemo: false
  };
};
`;

const MOCK_SUGGESTIONS_CODE = `
const emotionSelfCareSuggestions = {
  happy: ['Savor this wonderful feeling and celebrate your progress.'],
  sad: ['Give yourself permission to rest and take things gently.'],
  angry: ['Step back, take deep breaths, and channel your energy constructively.'],
  fearful: ['Ground yourself and remember that you are safe in this moment.'],
  neutral: ['Take three mindful breaths to reconnect with your center.'],
  anxious: ['Focus on slow exhales and release physical tension.'],
  excited: ['Channel your vibrant momentum into what matters most.'],
  calm: ['Savor this peaceful, centered state of mind.']
};
`;

async function loadVoiceEmotionService() {
  const fileUrl = new URL('../src/services/voiceEmotionService.ts', import.meta.url);
  let source = await readFile(fileUrl, 'utf8');

  // Replace relative imports with inline mocks for isolated unit testing
  source = source.replace(
    "import { analyzeText } from './textAnalysisService';",
    MOCK_ANALYZE_TEXT_CODE
  );
  source = source.replace(
    "import { decodeAudioTo16kMono, transcribeAudioSamples } from './whisperService';",
    "const decodeAudioTo16kMono = async (_blob) => new Float32Array(16000).fill(0.01);\nconst transcribeAudioSamples = async (_audio) => globalThis.__mockWhisperTranscript ?? '';"
  );
  source = source.replace(
    "import { analyzeVoiceAcoustics } from './voiceAcousticEmotionService';",
    "const analyzeVoiceAcoustics = async (_audio) => globalThis.__mockVoicePredictions ?? [{ label: 'neutral', score: 0.82 }, { label: 'happy', score: 0.1 }, { label: 'sad', score: 0.08 }];"
  );
  source = source.replace(
    "import { emotionSelfCareSuggestions } from '../data/mockData';",
    MOCK_SUGGESTIONS_CODE
  );

  const { outputText, diagnostics } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
    reportDiagnostics: true,
  });

  const errors = diagnostics?.filter(d => d.category === ts.DiagnosticCategory.Error) ?? [];
  assert.deepEqual(errors, [], 'Could not transpile voiceEmotionService.ts');

  return import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`);
}

async function loadVoiceSynthesisService() {
  const fileUrl = new URL('../src/services/voiceSynthesisService.ts', import.meta.url);
  const source = await readFile(fileUrl, 'utf8');

  const { outputText, diagnostics } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
    reportDiagnostics: true,
  });

  const errors = diagnostics?.filter(d => d.category === ts.DiagnosticCategory.Error) ?? [];
  assert.deepEqual(errors, [], 'Could not transpile voiceSynthesisService.ts');

  return import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`);
}

const voiceService = await loadVoiceEmotionService();
const voiceSynthesis = await loadVoiceSynthesisService();

test('analyzeVoice rejects empty, whitespace, and short inputs', async () => {
  await assert.rejects(
    () => voiceService.analyzeVoice(''),
    /Please speak a few words or select a sample voice prompt to analyze/
  );

  await assert.rejects(
    () => voiceService.analyzeVoice('   '),
    /Please speak a few words or select a sample voice prompt to analyze/
  );

  await assert.rejects(
    () => voiceService.analyzeVoice('hi'),
    /Please speak a few words or select a sample voice prompt to analyze/
  );
});

test('analyzeVoice derives acoustic tones correctly based on pace and energy', async () => {
  // 1. Soft & Contemplative (wpm < 100, vocalEnergy === 'Soft & Gentle')
  globalThis.__mockDominantEmotion = 'neutral';
  const slowGentle = await voiceService.analyzeVoice('I am taking time to pause and reflect on today', {
    durationSeconds: 15,
    speechRateWpm: 80,
    averageVolume: 25,
    vocalEnergy: 'Soft & Gentle',
    wordCount: 10,
  });
  assert.equal(slowGentle.acousticTone, 'Soft & Contemplative');
  assert.match(slowGentle.speechRate, /80 WPM \(Deliberate\)/);

  // 2. Dynamic & Urgent (wpm > 145, vocalEnergy === 'Expressive & Energetic')
  const fastEnergetic = await voiceService.analyzeVoice('We have to ship this immediately because the launch is today!', {
    durationSeconds: 5,
    speechRateWpm: 165,
    averageVolume: 75,
    vocalEnergy: 'Expressive & Energetic',
    wordCount: 11,
  });
  assert.equal(fastEnergetic.acousticTone, 'Dynamic & Urgent');
  assert.match(fastEnergetic.speechRate, /165 WPM \(Brisk\)/);

  // 3. Emotion-influenced tones
  globalThis.__mockDominantEmotion = 'happy';
  const happyRes = await voiceService.analyzeVoice('I am so thrilled with this accomplishment today!');
  assert.equal(happyRes.acousticTone, 'Bright & Uplifting');
  assert.match(happyRes.spokenReflection, /genuine warmth and brightness in your voice/);

  globalThis.__mockDominantEmotion = 'sad';
  const sadRes = await voiceService.analyzeVoice('I have been feeling really low and exhausted lately');
  assert.equal(sadRes.acousticTone, 'Quiet & Reflective');
  assert.match(sadRes.spokenReflection, /gentle vulnerability and quiet fatigue/);

  globalThis.__mockDominantEmotion = 'angry';
  const angryRes = await voiceService.analyzeVoice('I cannot believe this agreement was violated!');
  assert.equal(angryRes.acousticTone, 'Intense & Focused');
  assert.match(angryRes.spokenReflection, /conviction and intensity in your words/);
});

test('analyzeVoice extracts meaningful key themes and excludes stop words', async () => {
  globalThis.__mockDominantEmotion = 'neutral';
  const result = await voiceService.analyzeVoice(
    'I was thinking about my meditation mindfulness practice and how it helps my focused productivity today'
  );

  assert.ok(Array.isArray(result.keyThemes));
  assert.ok(result.keyThemes.length > 0);
  // Ensure common stop words like 'about', 'with', 'from' are not themes
  assert.ok(!result.keyThemes.includes('about'));
  assert.ok(!result.keyThemes.includes('from'));
  // Ensure meaningful words are retained
  assert.ok(result.keyThemes.includes('meditation') || result.keyThemes.includes('mindfulness') || result.keyThemes.includes('practice'));
});

test('analyzeVoice calculates fallback acoustic metrics when metrics object is omitted', async () => {
  globalThis.__mockDominantEmotion = 'calm';
  const result = await voiceService.analyzeVoice('Breathing slowly while walking in nature brings deep serenity to my mind.');

  assert.ok(result.audioDurationSeconds > 0);
  assert.ok(result.speechRate.includes('WPM'));
  assert.ok(['Soft & Gentle', 'Balanced & Steady', 'Expressive & Energetic'].includes(result.vocalEnergy));
  assert.equal(result.isDemo, false);
  assert.ok(result.disclaimer.includes('not a clinical assessment'));
});

test('analyzeVoice uses the speech-emotion model when transcript is empty but a recording exists', async () => {
  globalThis.__mockVoicePredictions = [
    { label: 'happy', score: 0.84 },
    { label: 'neutral', score: 0.1 },
    { label: 'sad', score: 0.06 },
  ];
  const fakeBlob = new Blob([new Uint8Array([1, 2, 3])], { type: 'audio/webm' });
  const acousticRes = await voiceService.analyzeVoice('', {
    durationSeconds: 8,
    speechRateWpm: 150,
    averageVolume: 65,
    vocalEnergy: 'Expressive & Energetic',
    wordCount: 0,
  }, undefined, fakeBlob);

  assert.ok(['excited', 'happy'].includes(acousticRes.dominantEmotion));
  assert.ok(acousticRes.confidence > 0.7);
  assert.equal(acousticRes.acousticTone, 'Dynamic & Urgent');
  assert.ok(acousticRes.spokenReflection.length > 20);
  assert.equal(acousticRes.transcript, '');
  assert.equal(acousticRes.audioDurationSeconds, 8);
  delete globalThis.__mockVoicePredictions;
});

test('analyzeVoice keeps long transcripts intact while limiting model input', async () => {
  globalThis.__mockDominantEmotion = 'sad';
  const transcript = `I feel exhausted and low today. ${'I need rest and support. '.repeat(80)}`;
  const result = await voiceService.analyzeVoice(transcript);

  assert.equal(result.transcript, transcript.replace(/\s+/g, ' ').trim());
  assert.equal(globalThis.__lastAnalyzedText.length, 1000);
  delete globalThis.__lastAnalyzedText;
});

test('voice personas configuration has valid properties and playback rates', () => {
  const personas = voiceSynthesis.VOICE_PERSONAS;
  assert.ok(personas.serene);
  assert.ok(personas.empathetic);
  assert.ok(personas.uplifting);

  assert.equal(personas.serene.id, 'serene');
  assert.ok(personas.serene.pitch > 0 && personas.serene.pitch <= 2.0);
  assert.ok(personas.serene.rate >= 0.7 && personas.serene.rate <= 1.5);

  assert.equal(personas.empathetic.id, 'empathetic');
  assert.equal(personas.uplifting.id, 'uplifting');
});

test('DistilRoBERTa model on-device pipeline classifies voice spoken prompts correctly', async () => {
  const classifier = await pipeline('text-classification', MODEL_ID, {
    dtype: 'int8',
    revision: MODEL_REVISION,
  });

  // Test Joy prompt
  const joyPrompt = "I finally finished my major project today after weeks of hard work, and I feel really proud, relieved, and excited for what's next!";
  const joyPredictions = await classifier(joyPrompt, { top_k: null });
  assert.equal(joyPredictions[0].label, 'joy');
  assert.ok(joyPredictions[0].score > 0.9, `Expected joy score > 0.9, got ${joyPredictions[0].score}`);

  // Test Sadness prompt
  const sadPrompt = "I've been feeling quite drained and down lately. Everything feels a little harder than usual, and I'm struggling to find motivation.";
  const sadPredictions = await classifier(sadPrompt, { top_k: null });
  assert.equal(sadPredictions[0].label, 'sadness');
  assert.ok(sadPredictions[0].score > 0.9, `Expected sadness score > 0.9, got ${sadPredictions[0].score}`);

  // Test Anger prompt
  const angryPrompt = "I am furious that our trust was betrayed and all our agreements were completely ignored!";
  const angryPredictions = await classifier(angryPrompt, { top_k: null });
  assert.equal(angryPredictions[0].label, 'anger');
  assert.ok(angryPredictions[0].score > 0.9, `Expected anger score > 0.9, got ${angryPredictions[0].score}`);
});

test('analyzeVoice transcribes audioBlob via Whisper fallback when transcript is empty', async () => {
  globalThis.__mockWhisperTranscript = 'I feel relieved and proud after finishing my presentation today';
  globalThis.__mockDominantEmotion = 'happy';
  globalThis.__mockConfidence = 0.91;
  globalThis.__mockVoicePredictions = [
    { label: 'happy', score: 0.84 },
    { label: 'neutral', score: 0.1 },
    { label: 'sad', score: 0.06 },
  ];

  const fakeBlob = new Blob([new Uint8Array([1, 2, 3])], { type: 'audio/webm' });
  const result = await voiceService.analyzeVoice('', {
    durationSeconds: 5,
    speechRateWpm: 130,
    averageVolume: 50,
    vocalEnergy: 'Balanced & Steady',
    wordCount: 0,
  }, undefined, fakeBlob);

  assert.equal(result.transcript, 'I feel relieved and proud after finishing my presentation today');
  assert.equal(result.dominantEmotion, 'happy');

  delete globalThis.__mockWhisperTranscript;
  delete globalThis.__mockVoicePredictions;
});

test('analyzeVoice rejects non-speech recordings like hand clapping ([APPLAUSE])', async () => {
  assert.equal(voiceService.stripNonSpeechTokens('[APPLAUSE] (clapping) *music*'), '');
  assert.equal(voiceService.stripNonSpeechTokens('[BLANK_AUDIO] I feel calm today.'), 'I feel calm today.');

  globalThis.__mockWhisperTranscript = '[APPLAUSE]';
  const clapBlob = new Blob([new Uint8Array([1, 2, 3])], { type: 'audio/webm' });

  await assert.rejects(
    () =>
      voiceService.analyzeVoice('', {
        durationSeconds: 3,
        speechRateWpm: 0,
        averageVolume: 78,
        vocalEnergy: 'Expressive & Energetic',
        wordCount: 0,
      }, undefined, clapBlob),
    /No clear speech detected in the recording/i,
  );

  delete globalThis.__mockWhisperTranscript;
});
