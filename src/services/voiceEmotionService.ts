import type { EmotionLabel, EmotionScore, VoiceAnalysisResult } from '../types';
import { analyzeText } from './textAnalysisService';
import { decodeAudioTo16kMono, transcribeAudioSamples } from './whisperService';
import { analyzeVoiceAcoustics } from './voiceAcousticEmotionService';
import { emotionSelfCareSuggestions } from '../data/mockData';
import type { VoiceMetrics } from '../hooks/useVoiceRecorder';

// Empathetic Spoken Reflections by dominant emotion
const EMPATHETIC_SPOKEN_REFLECTIONS: Record<EmotionLabel, (text: string, tone: string) => string> = {
  happy: (_text, tone) =>
    `I can hear genuine warmth and brightness in your voice. With a ${tone.toLowerCase()} cadence, your words reflect celebration and positive momentum. Take a moment to savor this feeling and acknowledge what went well!`,

  sad: (_text, tone) =>
    `I hear gentle vulnerability and quiet fatigue in your voice. Speaking in a ${tone.toLowerCase()} tone, it sounds like you have been carrying quite a bit of weight lately. Remember that you don't have to carry everything all at once. Please give yourself permission to rest and take things one small, kind step at a time.`,

  angry: (_text, tone) =>
    `I notice strong conviction and intensity in your words. Your voice carries a ${tone.toLowerCase()} charge, and your feelings are completely valid. When anger or frustration arises, it often points to a boundary that was crossed or something you deeply care about. Let's take a slow breath together and decide how best to direct this energy.`,

  fearful: (_text, tone) =>
    `I hear a quickened, cautious cadence in your voice, indicating uncertainty or worry. With a ${tone.toLowerCase()} tone, it's natural for your nervous system to be on high alert. Let's bring attention back to the present moment: feel your feet firmly planted on the ground, inhale slowly for four seconds, and exhale for six. You are safe in this moment.`,

  surprised: (_text, _tone) =>
    `I detect surprise and unexpected revelation in your voice! That sudden shift in your tone shows something shifted your perspective. Give yourself a moment to process the new information before deciding your next move.`,

  neutral: (_text, tone) =>
    `Your voice sounds grounded, clear, and steady. With a ${tone.toLowerCase()} tone, you are in a balanced headspace. This is a wonderful state for focused creative work, quiet planning, or simply checking in with your personal intentions for the day.`,

  disgusted: (_text, tone) =>
    `I hear clear dissonance and discomfort in your voice. That ${tone.toLowerCase()} tone signals that something clashed with your values or standards. Acknowledging that boundary is the first step toward finding balance again.`,

  anxious: (_text, _tone) =>
    `I hear tension and rapid momentum in your voice. Remember: thoughts are not always facts, and you don't need to resolve everything today. Take a pause with me, release your shoulders away from your ears, and breathe gently.`,

  excited: (_text, _tone) =>
    `There is wonderful energy and enthusiasm in your spoken reflection! That vibrant tone is contagious. Channel this drive into whatever brings you joy today!`,

  calm: (_text, _tone) =>
    `Your voice carries a soothing, grounded peace. Speaking with such centered presence is restorative for both your mind and body. Cherish this serene state.`,
};

const VOICE_EMOTION_LABELS: Record<string, EmotionLabel> = {
  angry: 'angry', anger: 'angry',
  calm: 'calm',
  disgust: 'disgusted', disgusted: 'disgusted',
  fear: 'fearful', fearful: 'fearful',
  happy: 'happy', happiness: 'happy', joy: 'happy',
  neutral: 'neutral',
  sad: 'sad', sadness: 'sad',
  surprise: 'surprised', surprised: 'surprised',
};

const VOICE_EMOTION_ORDER: EmotionLabel[] = [
  'happy', 'sad', 'angry', 'fearful', 'surprised', 'neutral', 'disgusted', 'calm',
];

function fuseEmotionScores(
  acoustic: EmotionScore[] | null,
  text: EmotionScore[] | null,
): EmotionScore[] {
  const acousticWeight = acoustic && text ? 0.7 : acoustic ? 1 : 0;
  const textWeight = acoustic && text ? 0.3 : text ? 1 : 0;
  const acousticScores = new Map(acoustic?.map(score => [score.emotion, score.confidence]));
  const textScores = new Map(text?.map(score => [score.emotion, score.confidence]));
  return VOICE_EMOTION_ORDER.map(emotion => ({
    emotion,
    confidence: (acousticScores.get(emotion) ?? 0) * acousticWeight + (textScores.get(emotion) ?? 0) * textWeight,
    label: emotion.charAt(0).toUpperCase() + emotion.slice(1),
  })).sort((a, b) => b.confidence - a.confidence);
}

/**
 * Strip Whisper/ASR non-speech event tags (e.g. [APPLAUSE], [CLAPPING],
 * (music), *cough*, [BLANK_AUDIO], [SILENCE]) so percussive sounds or
 * ambient noise are not treated as spoken words.
 */
export function stripNonSpeechTokens(text: string): string {
  return text
    .replace(/\[[^\]]*\]|\([^)]*\)|\*[^*]*\*/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export async function analyzeVoice(
  transcript: string,
  metrics?: VoiceMetrics | null,
  onProgress?: (message: string) => void,
  audioBlob?: Blob | null,
): Promise<VoiceAnalysisResult> {
  let cleanTranscript = stripNonSpeechTokens(transcript);
  const hasAcousticAudio = Boolean(audioBlob || (metrics && (metrics.durationSeconds > 0 || metrics.averageVolume > 0)));
  let audioSamples: Float32Array | null = null;
  let acousticPredictions: EmotionScore[] | null = null;
  let acousticFailure: string | null = null;
  let whisperCompleted = false;
  let whisperReportedNonSpeech = false;

  if (audioBlob) {
    try {
      onProgress?.('Preparing recorded audio for voice emotion analysis…');
      audioSamples = await decodeAudioTo16kMono(audioBlob);
    } catch (error) {
      acousticFailure = error instanceof Error ? error.message : 'Could not decode the recorded audio.';
      console.warn('Recorded audio could not be decoded for voice emotion analysis:', error);
    }
  }

  if (cleanTranscript.length < 5 && !hasAcousticAudio) {
    throw new Error('Please speak a few words or select a sample voice prompt to analyze.');
  }

  // Universal browser fallback: when Web Speech API produced no transcript
  // (e.g. Firefox, Safari, or offline), transcribe the recorded audio on-device
  // using quantized Whisper-tiny before running emotion classification.
  if (cleanTranscript.length < 5 && audioSamples) {
    try {
      const whisperRaw = await transcribeAudioSamples(audioSamples, onProgress);
      whisperCompleted = true;
      const whisperText = stripNonSpeechTokens(whisperRaw);
      if (whisperText.length >= 5) {
        cleanTranscript = whisperText;
      } else if (/\[[^\]]*\]|\([^)]*\)|\*[^*]*\*/.test(whisperRaw)) {
        whisperReportedNonSpeech = true;
      }
    } catch (err) {
      console.warn('Whisper on-device transcription unavailable; will analyze the audio signal directly:', err);
    }
  }

  if (whisperCompleted && whisperReportedNonSpeech && cleanTranscript.length < 5) {
    throw new Error(
      'No clear speech detected in the recording. Please speak a few words clearly and try again.',
    );
  }

  // Derive acoustic characteristics
  const duration = metrics?.durationSeconds || Math.max(2, Math.round(cleanTranscript.split(/\s+/).length / 2.2));
  const avgVol = metrics?.averageVolume ?? 42;
  const wpm = metrics?.speechRateWpm || Math.round((cleanTranscript.split(/\s+/).length / duration) * 60);
  const vocalEnergy = metrics?.vocalEnergy || (
    avgVol > 55 ? 'Expressive & Energetic' :
    avgVol < 30 ? 'Soft & Gentle' :
    wpm > 150 ? 'Expressive & Energetic' :
    wpm < 105 ? 'Soft & Gentle' : 'Balanced & Steady'
  );

  if (audioSamples) {
    onProgress?.('Analyzing vocal expression with an on-device speech-emotion model…');
    try {
      const predictions = await analyzeVoiceAcoustics(audioSamples, onProgress);
      const scoresByEmotion = new Map<EmotionLabel, number>();
      for (const prediction of predictions) {
        const emotion = VOICE_EMOTION_LABELS[prediction.label.toLowerCase().trim()];
        if (emotion && Number.isFinite(prediction.score)) scoresByEmotion.set(emotion, prediction.score);
      }
      if (scoresByEmotion.size === 0) throw new Error('The voice emotion model returned unsupported emotion labels.');
      acousticPredictions = VOICE_EMOTION_ORDER.map(emotion => ({
        emotion,
        confidence: scoresByEmotion.get(emotion) ?? 0,
        label: emotion.charAt(0).toUpperCase() + emotion.slice(1),
      })).sort((a, b) => b.confidence - a.confidence);
    } catch (error) {
      acousticFailure = error instanceof Error ? error.message : 'The voice emotion model could not analyze this recording.';
      console.warn('On-device voice emotion model unavailable:', error);
    }
  }

  let textPredictions: EmotionScore[] | null = null;
  if (cleanTranscript.length >= 5) {
    onProgress?.('Evaluating vocal sentiment with on-device model…');
    // The text model accepts at most 1,000 characters; preserve the full
    // transcript in the result while classifying a bounded excerpt.
    try {
      textPredictions = (await analyzeText(cleanTranscript.slice(0, 1000), onProgress)).emotions;
    } catch (error) {
      if (!acousticPredictions) throw error;
      console.warn('Transcript emotion analysis unavailable; using the voice signal model result:', error);
    }
  }

  const emotions = fuseEmotionScores(acousticPredictions, textPredictions);
  const dominantEmotion = emotions[0]?.emotion ?? 'neutral';
  if (!acousticPredictions && !textPredictions) {
    throw new Error(acousticFailure || 'Voice emotion analysis could not run. Please check your connection and try again.');
  }

  onProgress?.('Synthesizing acoustic tone and empathetic reflection…');

  let acousticTone = 'Balanced & Steady';
  if (wpm < 100 && vocalEnergy === 'Soft & Gentle') {
    acousticTone = 'Soft & Contemplative';
  } else if (wpm > 145 && vocalEnergy === 'Expressive & Energetic') {
    acousticTone = 'Dynamic & Urgent';
  } else if (dominantEmotion === 'happy' || dominantEmotion === 'excited') {
    acousticTone = 'Bright & Uplifting';
  } else if (dominantEmotion === 'sad' || dominantEmotion === 'fearful') {
    acousticTone = 'Quiet & Reflective';
  } else if (dominantEmotion === 'angry') {
    acousticTone = 'Intense & Focused';
  }

  const speechRateFormatted = `${wpm} WPM (${wpm < 110 ? 'Deliberate' : wpm > 150 ? 'Brisk' : 'Natural'})`;

  const effectiveTranscript = cleanTranscript;

  // Generate Empathetic AI Companion Reflection
  const reflectionGenerator = EMPATHETIC_SPOKEN_REFLECTIONS[dominantEmotion] || EMPATHETIC_SPOKEN_REFLECTIONS.neutral;
  const spokenReflection = reflectionGenerator(effectiveTranscript, acousticTone);

  // Wellness tip
  const tips = emotionSelfCareSuggestions[dominantEmotion] || emotionSelfCareSuggestions.neutral || [];
  const wellnessTip = tips[0] || 'Take three mindful breaths to reconnect with your center.';

  // Key themes from words
  const words = effectiveTranscript.toLowerCase().replace(/[^a-z0-9\s]/g, '').split(/\s+/);
  const stopWords = new Set(['the', 'and', 'to', 'a', 'i', 'was', 'in', 'it', 'my', 'that', 'for', 'of', 'me', 'with', 'on', 'at', 'but', 'is', 'am', 'so', 'been', 'about', 'just']);
  const meaningful = words.filter(w => w.length > 3 && !stopWords.has(w));
  const uniqueThemes = Array.from(new Set(meaningful)).slice(0, 4);

  return {
    id: `voice-${Date.now()}`,
    timestamp: new Date().toISOString(),
    transcript: effectiveTranscript,
    dominantEmotion,
    emotions,
    confidence: emotions[0]?.confidence || 0.85,
    acousticTone,
    speechRate: speechRateFormatted,
    vocalEnergy,
    keyThemes: uniqueThemes.length > 0 ? uniqueThemes : ['self-reflection', 'daily-checkin'],
    spokenReflection,
    wellnessTip,
    disclaimer: acousticPredictions && textPredictions
      ? 'Voice emotion is estimated from both vocal expression and transcript meaning. Results can be wrong and are not a clinical assessment or diagnosis.'
      : acousticPredictions
        ? 'Voice emotion is estimated from vocal expression. Results can be wrong and are not a clinical assessment or diagnosis.'
        : 'Voice emotion is estimated from transcript meaning because the vocal signal model was unavailable. Results can be wrong and are not a clinical assessment or diagnosis.',
    isDemo: false,
    audioDurationSeconds: duration,
  };
}
