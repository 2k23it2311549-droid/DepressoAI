import React, { useState, useEffect, useRef } from 'react';
import {
  Mic,
  MicOff,
  Square,
  Sparkles,
  Volume2,
  Play,
  Pause,
  RotateCcw,
  Save,
  Check,
  Activity,
  Zap,
  FileDown,
} from 'lucide-react';
import { useApp } from '../context/useApp';
import { useMoodHistory } from '../hooks/useMoodHistory';
import { useVoiceRecorder } from '../hooks/useVoiceRecorder';
import { voiceSynthesis, VOICE_PERSONAS, type VoicePersona } from '../services/voiceSynthesisService';
import { analyzeVoice } from '../services/voiceEmotionService';
import { warmupWhisperWorker } from '../services/whisperService';
import { warmupTextWorker } from '../services/textAnalysisService';
import { AudioVisualizer } from '../components/AudioVisualizer';
import { AnalysisResultCard } from '../components/AnalysisResultCard';
import { LoadingAnimation } from '../components/LoadingAnimation';
import { PrivacyNotice } from '../components/PrivacyNotice';
import { ThreeNeuralSphere } from '../components/ThreeNeuralSphere';
import type { VoiceAnalysisResult } from '../types';

const SAMPLE_SPOKEN_PROMPTS = [
  {
    title: '🌟 Joyful Milestone',
    emotion: 'happy',
    text: "I finally finished my major project today after weeks of hard work, and I feel really proud, relieved, and excited for what's next!",
  },
  {
    title: '🌧️ Heavy Fatigue',
    emotion: 'sad',
    text: "I've been feeling quite drained and down lately. Everything feels a little harder than usual, and I'm struggling to find motivation.",
  },
  {
    title: '⚡ Deadline Pressure',
    emotion: 'anxious',
    text: "There are so many competing deadlines hitting at the same time. My mind is racing, and I feel overwhelmed trying to keep up.",
  },
  {
    title: '🌿 Mindful Calm',
    emotion: 'calm',
    text: "I stepped away from my screens for an hour and took a slow walk outside. The fresh air helped clear my thoughts, and I feel steady now.",
  },
];

export const VoiceCompanion: React.FC = () => {
  const { addToast } = useApp();
  const { addEntry } = useMoodHistory();
  const { state: recState, startRecording, stopRecording, resetRecording, setTranscript, analyserNode } = useVoiceRecorder();

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisProgress, setAnalysisProgress] = useState('Evaluating voice markers…');
  const [voiceResult, setVoiceResult] = useState<VoiceAnalysisResult | null>(null);
  const [savedToHistory, setSavedToHistory] = useState(false);

  // AI Voice Synthesis State
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [selectedPersona, setSelectedPersona] = useState<VoicePersona>('empathetic');
  const [voiceRate, setVoiceRate] = useState<number>(1.0);
  const audioPlayerRef = useRef<HTMLAudioElement | null>(null);
  const autoSpeakTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Preload on-device Whisper & DistilRoBERTa workers and stop synthesis on unmount
  useEffect(() => {
    warmupWhisperWorker();
    warmupTextWorker();
    return () => {
      if (autoSpeakTimeoutRef.current) clearTimeout(autoSpeakTimeoutRef.current);
      voiceSynthesis.stop();
    };
  }, []);

  // Format recording timer: 00:00
  const formatTimer = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  // Trigger Voice Emotion Analysis
  const handleAnalyze = async () => {
    let currentTranscript = recState.transcript.trim();
    let currentMetrics = recState.metrics;
    let currentAudioBlob = recState.audioBlob;

    if (recState.isRecording) {
      const completedRecording = await stopRecording();
      if (completedRecording) {
        currentTranscript = completedRecording.transcript.trim();
        currentMetrics = completedRecording.metrics;
        currentAudioBlob = completedRecording.audioBlob;
      }
    }

    if (!currentTranscript && !currentAudioBlob && !recState.audioUrl) {
      addToast('Please record a voice check-in or choose a sample prompt first.', 'warning');
      return;
    }

    setIsAnalyzing(true);
    setVoiceResult(null);
    setSavedToHistory(false);
    voiceSynthesis.stop();
    setIsSpeaking(false);

    try {
      const result = await analyzeVoice(currentTranscript, currentMetrics, setAnalysisProgress, currentAudioBlob);
      setVoiceResult(result);
      addToast('Voice emotion reflection ready!', 'success');

      // Automatically speak the empathetic reflection in the chosen AI voice persona
      if (autoSpeakTimeoutRef.current) clearTimeout(autoSpeakTimeoutRef.current);
      autoSpeakTimeoutRef.current = setTimeout(() => {
        autoSpeakTimeoutRef.current = null;
        handlePlayAiVoice(result.spokenReflection, true);
      }, 500);
    } catch (err) {
      addToast(err instanceof Error ? err.message : 'Could not complete voice emotion analysis.', 'error');
    } finally {
      setIsAnalyzing(false);
    }
  };

  // Play AI Voice Spoken Reflection
  const handlePlayAiVoice = (textToSpeak?: string, forcePlay = false) => {
    const text = textToSpeak || voiceResult?.spokenReflection;
    if (!text) return;

    if (isSpeaking && !forcePlay) {
      voiceSynthesis.stop();
      setIsSpeaking(false);
      return;
    }

    setIsSpeaking(true);
    voiceSynthesis.speak({
      text,
      persona: selectedPersona,
      customRate: voiceRate,
      onStart: () => setIsSpeaking(true),
      onEnd: () => setIsSpeaking(false),
      onError: (err) => {
        console.warn('Voice synthesis error:', err);
        setIsSpeaking(false);
      },
    });
  };

  const handleStopAiVoice = () => {
    voiceSynthesis.stop();
    setIsSpeaking(false);
  };

  // Save to Mood History
  const handleSaveToMoodHistory = () => {
    if (!voiceResult) return;
    const entry = addEntry(
      voiceResult.dominantEmotion,
      voiceResult.dominantEmotion === 'happy' || voiceResult.dominantEmotion === 'calm' ? 4 : 3,
      `Voice check-in: ${voiceResult.transcript.slice(0, 90)}… (Tone: ${voiceResult.acousticTone})`,
      ['voice-companion', 'vocal-sentiment'],
      'voice'
    );
    if (!entry) {
      addToast('Mood history saving is disabled in Settings.', 'warning');
      return;
    }
    setSavedToHistory(true);
    addToast('Voice reflection saved to Mood History!', 'success');
  };

  return (
    <div className="max-w-6xl mx-auto space-y-8 animate-fade-in-up">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1 flex-wrap">
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-teal-500/20 text-teal-300 border border-teal-500/30 font-semibold tracking-wide uppercase">
              AI Voice Companion
            </span>
            <span className="text-xs text-slate-400">
              • On-device Neural Model + Natural Spoken Voice
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white">
            Voice Emotion &amp; AI Spoken Companion
          </h1>
          <p className="text-sm text-slate-400 mt-1 max-w-2xl">
            Speak your thoughts freely into the microphone. DepressoAI evaluates vocal sentiment and acoustic tone, then responds back in a soothing, supportive AI voice.
          </p>
        </div>

        <a
          href="/Emotion_Model_Educational_Whitepaper.pdf"
          download="Emotion_Model_Educational_Whitepaper.pdf"
          className="self-start sm:self-center px-4 py-2.5 rounded-xl bg-violet-600/20 hover:bg-violet-600/30 text-violet-300 border border-violet-500/30 text-xs font-semibold transition-all flex items-center gap-2 shadow-sm shrink-0 cursor-pointer"
          title="Download the full educational whitepaper & model card PDF"
        >
          <FileDown className="w-4 h-4 text-violet-400" />
          <span>Model Whitepaper (PDF)</span>
        </a>
      </div>

      <PrivacyNotice compact />

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: Recording Studio */}
        <div className="lg:col-span-7 space-y-4">
          <div className="bg-slate-900/50 border border-slate-800 rounded-3xl p-6 shadow-xl backdrop-blur-md space-y-6">
            {/* Visualizer & Record Button */}
            <div className="flex flex-col items-center justify-center p-6 rounded-2xl bg-slate-950/70 border border-slate-800/80 relative overflow-hidden">
              {/* Background Glow */}
              <div
                className={`absolute w-44 h-44 rounded-full blur-3xl transition-opacity duration-700 pointer-events-none ${
                  recState.isRecording
                    ? 'bg-rose-500/25 opacity-100 animate-pulse'
                    : 'bg-teal-500/10 opacity-70'
                }`}
              />

              {/* Status & Timer */}
              <div className="flex items-center gap-2 mb-2">
                <span className={`w-2.5 h-2.5 rounded-full ${recState.isRecording ? 'bg-rose-400 animate-ping' : 'bg-slate-500'}`} />
                <span className="text-xs font-mono tracking-widest uppercase text-slate-300">
                  {recState.isRecording ? `Recording ${formatTimer(recState.recordingTime)}` : 'Microphone Ready'}
                </span>
              </div>

              {/* Interactive 3D Emotion Neural Sphere */}
              <div className="w-full h-44 sm:h-52 relative flex items-center justify-center my-2">
                <ThreeNeuralSphere
                  variant="companion"
                  colorTheme={
                    recState.isRecording
                      ? 'rose'
                      : isSpeaking
                      ? 'teal'
                      : voiceResult?.dominantEmotion === 'happy'
                      ? 'amber'
                      : voiceResult?.dominantEmotion === 'sad'
                      ? 'violet'
                      : 'teal'
                  }
                  pulseSpeed={recState.isRecording ? 1.7 : isSpeaking ? 1.4 : 0.85}
                />
                <div className="absolute -bottom-1 px-3 py-0.5 rounded-full bg-slate-900/80 border border-slate-700/60 text-[10px] font-mono text-slate-300 flex items-center gap-1.5 backdrop-blur-md pointer-events-none shadow-md">
                  <span className={`w-1.5 h-1.5 rounded-full ${recState.isRecording ? 'bg-rose-400' : isSpeaking ? 'bg-teal-400' : 'bg-violet-400'} animate-ping`} />
                  <span>Interactive 3D Voice Core</span>
                </div>
              </div>

              {/* Live Audio Visualizer Canvas */}
              <div className="w-full mb-6">
                <AudioVisualizer
                  analyserNode={analyserNode}
                  isRecording={recState.isRecording}
                  volumeLevel={recState.volumeLevel}
                  barCount={36}
                />
              </div>

              {/* Primary Record Action Button with Animated Radar Rings */}
              <div className="flex items-center gap-4">
                <div className="relative flex items-center justify-center">
                  {recState.isRecording && (
                    <>
                      <div className="absolute inset-0 -m-2 rounded-2xl bg-rose-500/40 animate-radar pointer-events-none" />
                      <div className="absolute inset-0 -m-5 rounded-2xl bg-rose-500/20 animate-radar [animation-delay:0.6s] pointer-events-none" />
                    </>
                  )}
                  {!recState.isRecording ? (
                    <button
                      onClick={() => {
                        if (autoSpeakTimeoutRef.current) clearTimeout(autoSpeakTimeoutRef.current);
                        autoSpeakTimeoutRef.current = null;
                        startRecording();
                      }}
                      className="w-16 h-16 sm:w-18 sm:h-18 rounded-2xl bg-gradient-to-tr from-teal-500 to-violet-600 hover:from-teal-400 hover:to-violet-500 text-white flex items-center justify-center shadow-xl shadow-teal-500/25 transition-all transform hover:scale-105 active:scale-95 cursor-pointer btn-glow touch-press relative z-10"
                      title="Start Voice Recording"
                      aria-label="Start Voice Recording"
                    >
                      <Mic className="w-7 h-7 sm:w-8 sm:h-8" />
                    </button>
                  ) : (
                    <button
                      onClick={stopRecording}
                      className="w-16 h-16 sm:w-18 sm:h-18 rounded-2xl bg-gradient-to-tr from-rose-600 to-red-500 hover:from-rose-500 hover:to-red-400 text-white flex items-center justify-center shadow-xl shadow-rose-500/30 transition-all transform hover:scale-105 active:scale-95 cursor-pointer relative z-10 touch-press"
                      title="Stop Recording"
                      aria-label="Stop Recording"
                    >
                      <Square className="w-6 h-6 sm:w-7 sm:h-7 fill-current" />
                    </button>
                  )}
                </div>

                {recState.audioUrl && !recState.isRecording && (
                  <button
                    onClick={resetRecording}
                    className="p-3.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition-colors"
                    title="Reset Voice Note"
                  >
                    <RotateCcw className="w-5 h-5" />
                  </button>
                )}
              </div>

              <span className="text-xs text-slate-400 mt-3">
                {recState.isRecording ? 'Click to finish speaking' : 'Click the microphone to record your voice check-in'}
              </span>

              {/* Recorded Audio Element Preview */}
              {recState.audioUrl && (
                <div className="w-full mt-4 pt-4 border-t border-slate-800">
                  <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block mb-1">
                    Recorded Audio Playback:
                  </span>
                  <audio
                    ref={audioPlayerRef}
                    src={recState.audioUrl}
                    controls
                    className="w-full h-8 opacity-90"
                  />
                </div>
              )}
            </div>

            {/* Error Notification */}
            {recState.error && (
              <div className="p-3.5 rounded-xl bg-red-950/50 border border-red-500/30 text-red-200 text-xs flex items-start gap-2.5">
                <MicOff className="w-4 h-4 shrink-0 text-red-400 mt-0.5" />
                <span>{recState.error}</span>
              </div>
            )}

            {/* Live Transcription Box */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                  <Activity className="w-3.5 h-3.5 text-teal-400" />
                  Spoken Speech Transcript
                </label>
                {recState.isTranscribing ? (
                  <span className="text-[11px] text-teal-400 animate-pulse font-medium">
                    Listening &amp; transcribing…
                  </span>
                ) : (
                  <span className="text-[11px] text-slate-500 font-normal">
                    Acoustic prosody + speech analysis
                  </span>
                )}
              </div>
              <textarea
                value={recState.transcript}
                onChange={(e) => setTranscript(e.target.value)}
                placeholder="Your spoken words will appear here automatically as you talk, or you can record and let AI evaluate acoustic tone…"
                rows={4}
                className="w-full px-4 py-3 rounded-2xl bg-slate-950 border border-slate-800 text-slate-200 text-sm focus:outline-none focus:border-teal-500 transition-colors resize-none placeholder:text-slate-600"
              />
            </div>

            {/* Analyze Action */}
            {(() => {
              const canAnalyze = Boolean(
                recState.transcript.trim() ||
                recState.audioBlob ||
                recState.audioUrl ||
                recState.isRecording
              );

              return (
                <button
                  onClick={handleAnalyze}
                  disabled={isAnalyzing || !canAnalyze}
                  className="w-full py-3 rounded-xl bg-gradient-to-r from-teal-500 via-violet-600 to-indigo-600 hover:from-teal-400 hover:to-indigo-500 text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-lg shadow-teal-500/20 transition-all disabled:opacity-40 cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" />
                  {isAnalyzing
                    ? 'Analyzing Voice & Sentiment…'
                    : recState.isRecording
                    ? 'Finish Recording & Analyze'
                    : 'Analyze Voice & Hear AI Response'}
                </button>
              );
            })()}

            {/* Quick Sample Prompts (Webcam/Mic-free fallback) */}
            <div className="pt-2 border-t border-slate-800">
              <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block mb-2">
                Or try with a sample spoken check-in:
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {SAMPLE_SPOKEN_PROMPTS.map((prompt) => (
                  <button
                    key={prompt.title}
                    type="button"
                    onClick={() => {
                      setTranscript(prompt.text);
                      addToast(`Loaded: ${prompt.title}`, 'info');
                    }}
                    className="p-2.5 rounded-xl bg-slate-950/60 hover:bg-slate-800/80 border border-slate-800 text-left transition-all text-xs group cursor-pointer"
                  >
                    <span className="font-semibold text-slate-200 block group-hover:text-teal-300 transition-colors">
                      {prompt.title}
                    </span>
                    <p className="text-[11px] text-slate-400 line-clamp-1 mt-0.5">
                      {prompt.text}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: AI Voice Response & Emotional Insights */}
        <div className="lg:col-span-5">
          <div className="bg-slate-900/50 border border-slate-800 rounded-3xl p-6 shadow-xl backdrop-blur-md min-h-[440px] space-y-6">
            {isAnalyzing ? (
              <div className="py-20">
                <LoadingAnimation message={analysisProgress} />
              </div>
            ) : voiceResult ? (
              <div className="space-y-6">
                {/* Empathetic AI Voice Companion Card */}
                <div className="p-5 rounded-2xl bg-gradient-to-br from-violet-950/40 via-slate-900 to-teal-950/30 border border-violet-500/30 shadow-lg space-y-4">
                  <div className="flex items-center justify-between border-b border-white/5 pb-3">
                    <div className="flex items-center gap-2.5">
                      <div className={`w-9 h-9 rounded-xl bg-gradient-to-tr ${VOICE_PERSONAS[selectedPersona].avatarBg} flex items-center justify-center text-white shadow-md relative`}>
                        <Volume2 className="w-4 h-4" />
                        {isSpeaking && (
                          <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-teal-400 animate-ping" />
                        )}
                      </div>
                      <div>
                        <h4 className="text-sm font-bold text-white">
                          AI Voice Companion
                        </h4>
                        <span className="text-[10px] text-violet-300">
                          {VOICE_PERSONAS[selectedPersona].name}
                        </span>
                      </div>
                    </div>

                    {/* Audio Playback Toggle */}
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handlePlayAiVoice()}
                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
                          isSpeaking
                            ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                            : 'bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold shadow-md shadow-teal-500/20'
                        }`}
                      >
                        {isSpeaking ? (
                          <>
                            <Pause className="w-3.5 h-3.5" /> Stop Voice
                          </>
                        ) : (
                          <>
                            <Play className="w-3.5 h-3.5 fill-current" /> Speak Again
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Dynamic Speaking Wave Visualizer */}
                  {isSpeaking && (
                    <div className="py-1">
                      <AudioVisualizer isSpeaking={true} barCount={28} />
                    </div>
                  )}

                  {/* Spoken Reflection Text */}
                  <p className="text-xs text-slate-200 leading-relaxed italic bg-slate-950/50 p-3 rounded-xl border border-white/5">
                    &ldquo;{voiceResult.spokenReflection}&rdquo;
                  </p>

                  {/* AI Persona Selector */}
                  <div className="pt-2 border-t border-white/5 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                        Voice Persona:
                      </span>
                      <div className="flex items-center gap-1">
                        <span className="text-[10px] text-slate-500">Speed:</span>
                        {[0.85, 1.0, 1.15].map((rate) => (
                          <button
                            key={rate}
                            type="button"
                            onClick={() => {
                              setVoiceRate(rate);
                              if (isSpeaking) {
                                handleStopAiVoice();
                              }
                            }}
                            className={`px-1.5 py-0.5 rounded text-[10px] font-mono transition-colors ${
                              voiceRate === rate
                                ? 'bg-violet-600 text-white'
                                : 'bg-slate-800 text-slate-400 hover:text-white'
                            }`}
                          >
                            {rate}x
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-1.5">
                      {(Object.keys(VOICE_PERSONAS) as VoicePersona[]).map((pKey) => {
                        const persona = VOICE_PERSONAS[pKey];
                        const isSelected = selectedPersona === pKey;
                        return (
                          <button
                            key={pKey}
                            type="button"
                            onClick={() => {
                              setSelectedPersona(pKey);
                              if (isSpeaking) {
                                handleStopAiVoice();
                              }
                            }}
                            className={`p-2 rounded-xl text-left border transition-all text-xs ${
                              isSelected
                                ? 'bg-violet-600/30 border-violet-500/60 text-white shadow-sm'
                                : 'bg-slate-900/60 border-slate-800 text-slate-400 hover:text-slate-200'
                            }`}
                          >
                            <span className="font-semibold block truncate text-[11px]">
                              {persona.name}
                            </span>
                            <span className="text-[9px] text-slate-400 line-clamp-1 block">
                              {pKey === 'serene' ? 'Calm & slow' : pKey === 'empathetic' ? 'Supportive' : 'Energetic'}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Acoustic Voice Metrics Card */}
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800">
                    <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">
                      Acoustic Tone
                    </span>
                    <span className="font-bold text-teal-300 mt-1 block">
                      {voiceResult.acousticTone}
                    </span>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800">
                    <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">
                      Cadence &amp; Pace
                    </span>
                    <span className="font-bold text-violet-300 mt-1 block">
                      {voiceResult.speechRate}
                    </span>
                  </div>
                </div>

                {/* Emotion Distribution Breakdown */}
                <AnalysisResultCard result={voiceResult} type="voice" />

                {/* Wellness Suggestion */}
                <div className="p-4 rounded-2xl bg-teal-500/10 border border-teal-500/20">
                  <span className="text-xs font-bold text-teal-300 flex items-center gap-1.5 mb-1">
                    <Zap className="w-3.5 h-3.5" />
                    Recommended Wellness Reflection
                  </span>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    {voiceResult.wellnessTip}
                  </p>
                </div>

                {/* Save to Mood History Action */}
                <div className="pt-2">
                  <button
                    onClick={handleSaveToMoodHistory}
                    disabled={savedToHistory}
                    className={`w-full py-2.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-all ${
                      savedToHistory
                        ? 'bg-emerald-600/30 text-emerald-300 border border-emerald-500/30 cursor-default'
                        : 'bg-violet-600 hover:bg-violet-500 text-white shadow-lg shadow-violet-600/20'
                    }`}
                  >
                    {savedToHistory ? (
                      <>
                        <Check className="w-4 h-4" />
                        Saved in Mood History
                      </>
                    ) : (
                      <>
                        <Save className="w-4 h-4" />
                        Save Voice Reflection to Mood History
                      </>
                    )}
                  </button>
                  <p className="text-[11px] text-slate-500 text-center mt-2">
                    Entries remain stored securely in your private browser storage.
                  </p>
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-20 text-center">
                <div className="w-14 h-14 rounded-2xl bg-slate-800/80 border border-slate-700/80 flex items-center justify-center text-teal-400 mb-3 shadow-lg">
                  <Volume2 className="w-7 h-7" />
                </div>
                <h4 className="text-sm font-semibold text-slate-200 mb-1">
                  Awaiting Voice Check-in
                </h4>
                <p className="text-xs text-slate-400 max-w-xs leading-relaxed">
                  Record your voice note or select a sample spoken scenario on the left. The AI model will evaluate emotional sentiment and speak a calming response back to you.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
