import React, { useState, useEffect } from 'react';
import {
  MessageSquare,
  Save,
  Check,
  Tag,
  BookOpen,
  HelpCircle,
  FileDown,
} from 'lucide-react';
import { TextEmotionForm } from '../components/TextEmotionForm';
import { ConfidenceBar } from '../components/ConfidenceBar';
import { EmotionCard } from '../components/EmotionCard';
import { LoadingAnimation } from '../components/LoadingAnimation';
import { PrivacyNotice } from '../components/PrivacyNotice';
import { useApp } from '../context/useApp';
import { useMoodHistory } from '../hooks/useMoodHistory';
import { analyzeText, warmupTextWorker } from '../services/textAnalysisService';
import type { TextAnalysisResult } from '../types';

export const TextAnalysis: React.FC = () => {
  const { addToast } = useApp();
  const { addEntry } = useMoodHistory();

  // Eagerly warm up the text emotion ONNX worker when this page mounts so the
  // model starts downloading in the background before the user clicks Analyze.
  useEffect(() => {
    warmupTextWorker();
  }, []);

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [result, setResult] = useState<TextAnalysisResult | null>(null);
  const [savedToHistory, setSavedToHistory] = useState(false);
  const [modelStatus, setModelStatus] = useState('');

  const handleAnalyze = async (text: string) => {
    setIsAnalyzing(true);
    setModelStatus('Loading the on-device model…');
    try {
      const res = await analyzeText(text, setModelStatus);
      setResult(res);
      setSavedToHistory(false);
      addToast('Text emotion reflection processed!', 'success');
    } catch (err) {
      addToast(err instanceof Error ? err.message : 'Error processing text.', 'error');
    } finally {
      setIsAnalyzing(false);
      setModelStatus('');
    }
  };

  const handleSaveToHistory = () => {
    if (!result) return;
    const entry = addEntry(
      result.dominantEmotion,
      4,
      `Journal reflection: "${result.inputText.slice(0, 80)}..."`,
      result.keyThemes,
      'text'
    );
    if (!entry) {
      addToast('Mood history saving is off. Turn it on in Settings to save this reflection.', 'warning');
      return;
    }
    setSavedToHistory(true);
    addToast('Journal entry saved to Mood History!', 'success');
  };

  return (
    <div className="max-w-6xl mx-auto space-y-8 animate-fade-in-up">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-teal-500/20 text-teal-300 border border-teal-500/30 font-semibold tracking-wide uppercase">
              On-Device Emotion Model
            </span>
            <span className="text-xs text-slate-400">
              • On-Device Neural Emotion Model
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white">
            Text Emotion Reflection
          </h1>
          <p className="text-sm text-slate-400 mt-1 max-w-2xl">
            The model estimates broad emotion labels from your writing and offers reflection prompts. It does not assess mental health or diagnose conditions.
          </p>
        </div>

        <a
          href="/Emotion_Model_Educational_Whitepaper.pdf"
          download="Emotion_Model_Educational_Whitepaper.pdf"
          className="self-start sm:self-center px-4 py-2.5 rounded-xl bg-violet-600/20 hover:bg-violet-600/30 text-violet-300 border border-violet-500/30 text-xs font-semibold transition-all flex items-center gap-2 shadow-sm shrink-0 cursor-pointer"
          title="Download the full technical whitepaper & model card PDF"
        >
          <FileDown className="w-4 h-4 text-violet-400" />
          <span>Model Whitepaper (PDF)</span>
        </a>
      </div>

      <PrivacyNotice compact />

      {/* Grid: Form on Left, Results on Right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: Form & Prompt Area */}
        <div className="lg:col-span-6 space-y-6">
          <div className="bg-slate-900/60 border border-slate-800 rounded-3xl p-6 shadow-xl backdrop-blur-md">
            <h3 className="text-base font-bold text-white mb-4">
              Write Your Reflections
            </h3>
            <TextEmotionForm onSubmit={handleAnalyze} isLoading={isAnalyzing} />
          </div>

          {/* Supportive note */}
          <div className="p-4 rounded-2xl bg-slate-900/40 border border-slate-800 text-xs text-slate-400 flex items-start gap-3">
            <HelpCircle className="w-4 h-4 text-violet-400 shrink-0 mt-0.5" />
            <p>
              Your words are analyzed on this device and are not sent to the server. The model downloads on first use (about 83 MB) and is cached by your browser. Saving the journal entry to history is optional.
            </p>
          </div>
        </div>

        {/* Right Column: Results & Prompts */}
        <div className="lg:col-span-6">
          <div className="bg-slate-900/60 border border-slate-800 rounded-3xl p-6 shadow-xl backdrop-blur-md min-h-[440px]">
            {isAnalyzing ? (
              <div className="py-20">
                <LoadingAnimation message={modelStatus || 'Running emotion model…'} />
              </div>
            ) : result ? (
              <div className="space-y-6 animate-fade-in-up">
                <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                  <h3 className="text-base font-bold text-white">
                    Emotion model result
                  </h3>
                  <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded-md bg-amber-400/10 text-amber-300 border border-amber-400/20">
                    On-device estimate
                  </span>
                </div>

                {/* Primary predicted emotion */}
                <div className="flex items-center gap-4">
                  <EmotionCard
                    emotion={result.dominantEmotion}
                    size="lg"
                  />
                  <div>
                    <span className="text-xs text-slate-400 uppercase tracking-wider block">Top model label</span>
                    <span className="inline-block px-3 py-1 rounded-full text-xs font-bold capitalize mt-1 bg-violet-500/20 text-violet-300 border border-violet-500/30">{result.dominantEmotion}</span>
                  </div>
                </div>

                {/* Emotion Bars */}
                <div className="space-y-2">
                  <span className="text-xs font-medium text-slate-400">Model score distribution <span className="font-normal">(scores are not certainty)</span></span>
                  {result.emotions.map((e) => (
                    <ConfidenceBar
                      key={e.emotion}
                      emotion={e.emotion}
                      confidence={e.confidence}
                      animated
                    />
                  ))}
                </div>

                <p className="text-xs leading-relaxed text-slate-500">{result.disclaimer} This English model predicts one of seven broad emotion labels; context, culture, and wording can change its output.</p>

                {/* Key Emotional Themes */}
                {result.keyThemes && result.keyThemes.length > 0 && (
                  <div>
                    <span className="text-xs font-medium text-slate-400 block mb-2">
                      Identified Themes
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {result.keyThemes.map((theme, i) => (
                        <span
                          key={i}
                          className="px-2.5 py-1 rounded-lg bg-slate-800 text-xs text-violet-300 border border-slate-700 flex items-center gap-1.5"
                        >
                          <Tag className="w-3 h-3 text-violet-400" />
                          {theme}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Guided Journaling Prompts */}
                {result.journalingPrompts && result.journalingPrompts.length > 0 && (
                  <div className="p-4 rounded-2xl bg-violet-950/30 border border-violet-500/20">
                    <div className="flex items-center gap-2 mb-2 text-violet-300">
                      <BookOpen className="w-4 h-4 text-violet-400" />
                      <span className="text-xs font-bold uppercase tracking-wider">
                        Guided Journaling Follow-Up
                      </span>
                    </div>
                    <ul className="space-y-1.5 text-xs text-slate-300 list-disc list-inside">
                      {result.journalingPrompts.map((p, i) => (
                        <li key={i}>{p}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Save Entry Action */}
                <div className="pt-2">
                  <button
                    onClick={handleSaveToHistory}
                    disabled={savedToHistory}
                    className={`w-full py-2.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-all ${
                      savedToHistory
                        ? 'bg-emerald-600/30 text-emerald-300 border border-emerald-500/30 cursor-default'
                        : 'bg-teal-600 hover:bg-teal-500 text-white shadow-lg shadow-teal-600/20'
                    }`}
                  >
                    {savedToHistory ? (
                      <>
                        <Check className="w-4 h-4" />
                        Saved to Mood History
                      </>
                    ) : (
                      <>
                        <Save className="w-4 h-4" />
                        Save This Journal Entry
                      </>
                    )}
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-24 text-center">
                <div className="w-14 h-14 rounded-2xl bg-slate-800 border border-slate-700/80 flex items-center justify-center text-slate-500 mb-3">
                  <MessageSquare className="w-7 h-7" />
                </div>
                <h4 className="text-sm font-semibold text-slate-300 mb-1">
                  Awaiting Journal Entry
                </h4>
                <p className="text-xs text-slate-500 max-w-xs">
                  Type a short reflection to receive an on-device estimate and a few prompts for further reflection.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
