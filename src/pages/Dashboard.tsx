import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Link } from 'react-router-dom';
import gsap from 'gsap';
import {
  ClipboardCheck,
  Camera,
  MessageSquare,
  Mic,
  ArrowRight,
  Plus,
  CheckCircle,
  Sparkles,
  FileText,
} from 'lucide-react';
import { useApp } from '../context/useApp';
import { useMoodHistory } from '../hooks/useMoodHistory';
import { mockWellnessActivities } from '../data/mockData';
import { EmotionCard } from '../components/EmotionCard';
import { MoodTrendChart } from '../components/MoodTrendChart';
import { EmotionDistributionChart } from '../components/EmotionDistributionChart';
import { WellnessTipCard } from '../components/WellnessTipCard';
import { ThreeNeuralSphere } from '../components/ThreeNeuralSphere';
import { TherapyReportModal } from '../components/TherapyReportModal';
import { getTimeOfDay, EMOTION_LABELS, EMOTION_EMOJIS, EMOTION_COLORS, formatRelativeTime } from '../utils/emotionUtils';
import type { EmotionLabel, MoodIntensity, MoodEntry } from '../types';

export const Dashboard: React.FC = () => {
  const dashRef = useRef<HTMLDivElement | null>(null);
  const { addToast, profileName } = useApp();
  const { entries, addEntry } = useMoodHistory();
  const [selectedQuickMood, setSelectedQuickMood] = useState<EmotionLabel | null>(null);
  const [quickIntensity, setQuickIntensity] = useState<MoodIntensity>(3);
  const [showReportModal, setShowReportModal] = useState(false);

  useEffect(() => {
    if (!dashRef.current) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        '.dash-banner',
        { opacity: 0, y: 16 },
        { opacity: 1, y: 0, duration: 0.6, ease: 'power2.out', clearProps: 'all' }
      );
      gsap.fromTo(
        '.dash-card',
        { opacity: 0, y: 20 },
        { opacity: 1, y: 0, stagger: 0.06, duration: 0.5, delay: 0.08, ease: 'power2.out', clearProps: 'all' }
      );
    }, dashRef);

    return () => ctx.revert();
  }, []);

  const quickMoodOptions: EmotionLabel[] = ['happy', 'calm', 'neutral', 'anxious', 'sad'];

  const handleQuickCheckin = (mood: EmotionLabel) => {
    const entry = addEntry(mood, quickIntensity, 'Quick daily dashboard check-in');
    if (!entry) {
      addToast('Mood history saving is disabled in Settings.', 'warning');
      return;
    }
    setSelectedQuickMood(mood);
    addToast(`Recorded feeling ${EMOTION_LABELS[mood]}!`, 'success');
  };

  const timeOfDay = getTimeOfDay();

  // Safely sort entries in descending order to guarantee the latest entry is always shown
  const sortedEntries = useMemo(() => {
    return [...entries].sort((a, b) => {
      const getMs = (e: MoodEntry) => {
        if (e.timestamp) {
          const t = new Date(e.timestamp).getTime();
          if (!isNaN(t)) return t;
        }
        if (e.date) {
          const dStr = e.date.includes('T') ? e.date : `${e.date}T12:00:00Z`;
          const t = new Date(dStr).getTime();
          if (!isNaN(t)) return t;
        }
        return 0;
      };
      return getMs(b) - getMs(a);
    });
  }, [entries]);

  const latestEntry = sortedEntries[0] || null;
  const currentMood = selectedQuickMood || latestEntry?.mood || 'calm';

  const trendData = useMemo(() => {
    return sortedEntries.slice(0, 14).reverse().map((entry, idx) => {
      const dateObj = new Date(entry.timestamp || `${entry.date}T12:00:00`);
      const validDate = !isNaN(dateObj.getTime());
      return {
        day: validDate
          ? dateObj.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
          : `Log ${idx + 1}`,
        date: validDate ? dateObj.toLocaleString() : entry.date,
        mood: entry.intensity || 3,
        emotion: entry.mood,
      };
    });
  }, [sortedEntries]);

  const emotionDistribution = useMemo(() => {
    if (entries.length === 0) return [];
    const counts: Partial<Record<EmotionLabel, number>> = {};
    for (const entry of entries) {
      counts[entry.mood] = (counts[entry.mood] || 0) + 1;
    }
    return Object.entries(counts).map(([emotion, count]) => ({
      label: EMOTION_LABELS[emotion as EmotionLabel] || emotion,
      value: Math.round(((count || 0) / entries.length) * 100),
      color: EMOTION_COLORS[emotion as EmotionLabel] || '#94a3b8',
    }));
  }, [entries]);

  return (
    <div ref={dashRef} className="max-w-7xl mx-auto space-y-8 animate-fade-in-up">
      {/* Welcome Banner */}
      <div className="dash-banner rounded-3xl p-6 sm:p-8 bg-gradient-to-r from-violet-950/70 via-slate-900/90 to-teal-950/60 border border-violet-500/30 shadow-2xl shadow-violet-900/20 flex flex-col md:flex-row md:items-center justify-between gap-6 relative overflow-hidden">
        {/* Ambient 3D Neural Sphere */}
        <div className="absolute -right-4 -bottom-6 w-36 h-36 sm:w-48 sm:h-48 opacity-45 sm:opacity-40 pointer-events-none">
          <ThreeNeuralSphere
            variant="ambient"
            colorTheme={
              selectedQuickMood === 'happy' ? 'amber' :
              selectedQuickMood === 'sad' ? 'violet' :
              selectedQuickMood === 'anxious' ? 'rose' :
              selectedQuickMood === 'calm' ? 'emerald' : 'aurora'
            }
            pulseSpeed={0.9}
          />
        </div>

        <div className="relative z-10">
          <div className="flex flex-wrap items-center gap-2 mb-2">
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-violet-500/20 text-violet-300 border border-violet-500/30 font-semibold tracking-wide uppercase">
              Wellness Dashboard
            </span>
            <div className="flex items-center gap-1 text-xs text-teal-300 font-medium bg-teal-500/10 px-2 py-0.5 rounded-full border border-teal-500/20">
              <CheckCircle className="w-3.5 h-3.5" />
              <span>{entries.length} local check-in{entries.length === 1 ? '' : 's'}</span>
            </div>
            <div className="flex items-center gap-1 text-xs px-2.5 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300 font-semibold shadow-sm">
              <Sparkles className="w-3.5 h-3.5 text-amber-400 animate-spin-slow" />
              <span>DepressoAI streak active</span>
            </div>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white">
            Good {timeOfDay}, {profileName} 👋
          </h1>
          <p className="text-sm text-slate-300 mt-1 max-w-xl">
            Take a moment to center yourself. Let’s explore your emotions and find calming balance today.
          </p>
        </div>

        {/* Quick action buttons */}
        <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 relative z-10">
          <Link
            to="/check-in"
            className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-teal-500 to-emerald-600 hover:from-teal-400 hover:to-emerald-500 text-white text-xs sm:text-sm font-semibold flex items-center gap-2 shadow-lg shadow-teal-500/25 transition-all btn-glow touch-press"
          >
            <ClipboardCheck className="w-4 h-4" />
            Mental health check-in
          </Link>
          <Link
            to="/face-analysis"
            className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white text-xs sm:text-sm font-semibold flex items-center gap-2 shadow-lg shadow-violet-600/25 transition-all btn-glow touch-press"
          >
            <Camera className="w-4 h-4" />
            Face Analysis
          </Link>
          <Link
            to="/voice-companion"
            className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-pink-500 via-rose-500 to-violet-600 hover:from-pink-400 hover:to-violet-500 text-white text-xs sm:text-sm font-semibold flex items-center gap-2 shadow-lg shadow-rose-500/25 transition-all btn-glow touch-press"
          >
            <Mic className="w-4 h-4" />
            Voice Companion
          </Link>
          <Link
            to="/text-analysis"
            className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-cyan-600 to-teal-500 hover:from-cyan-500 hover:to-teal-400 text-white text-xs sm:text-sm font-semibold flex items-center gap-2 shadow-lg shadow-cyan-600/25 transition-all btn-glow touch-press"
          >
            <MessageSquare className="w-4 h-4" />
            Text Journaling
          </Link>
          <Link
            to="/mood-history"
            className="px-4 py-2.5 rounded-xl bg-slate-800/80 hover:bg-slate-700/80 text-slate-200 text-xs sm:text-sm font-medium border border-slate-700 transition-all flex items-center gap-2 touch-press"
          >
            <Plus className="w-4 h-4" />
            Mood Log
          </Link>
          <button
            onClick={() => setShowReportModal(true)}
            className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-teal-500/20 to-emerald-500/20 hover:from-teal-500/30 hover:to-emerald-500/30 text-teal-300 border border-teal-500/30 text-xs sm:text-sm font-semibold flex items-center gap-2 transition-all btn-glow touch-press cursor-pointer"
            title="Generate a clinical summary report for therapy or consultation"
          >
            <FileText className="w-4 h-4 text-teal-400" />
            Therapy Report (PDF)
          </button>
        </div>
      </div>

      {/* Mobile Interactive 3D Emotion Core Widget */}
      <div className="dash-card sm:hidden bg-gradient-to-br from-violet-950/40 via-slate-900/80 to-teal-950/30 border border-violet-500/30 rounded-3xl p-4 shadow-xl backdrop-blur-md relative overflow-hidden">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-teal-400 animate-ping" />
            <span className="text-xs font-bold text-white tracking-wide uppercase">
              Interactive Neural Core
            </span>
          </div>
          <span className="text-[10px] px-2 py-0.5 rounded-full bg-teal-400/10 text-teal-300 border border-teal-400/20 font-medium">
            Touch to rotate
          </span>
        </div>
        <div className="w-full h-36 relative flex items-center justify-center">
          <ThreeNeuralSphere
            variant="companion"
            colorTheme={
              currentMood === 'happy' ? 'amber' :
              currentMood === 'sad' ? 'violet' :
              currentMood === 'anxious' ? 'rose' :
              currentMood === 'calm' ? 'emerald' : 'teal'
            }
            pulseSpeed={1.1}
          />
        </div>
        <p className="text-center text-[10px] text-slate-400">
          Real-time mental wellness reflection • Drag with finger to interact
        </p>
      </div>

      {/* Mood Check-In & Today's Summary Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Quick Check-in Card */}
        <div className="dash-card lg:col-span-2 bg-slate-900/60 border border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xl backdrop-blur-md flex flex-col justify-between transition-all hover:border-slate-700/80">
          <div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
              <div>
                <h3 className="text-base font-bold text-white">
                  How are you feeling right now?
                </h3>
                <p className="text-xs text-slate-400">
                  Select your present feeling for a fast one-tap check-in.
                </p>
              </div>
              <div className="flex items-center gap-1.5 text-xs text-slate-400 self-start sm:self-auto">
                <span>Intensity:</span>
                {[1, 2, 3, 4, 5].map((lvl) => (
                  <button
                    key={lvl}
                    onClick={() => setQuickIntensity(lvl as MoodIntensity)}
                    className={`w-6 h-6 rounded-md text-xs font-bold transition-all touch-press ${
                      quickIntensity === lvl
                        ? 'bg-violet-500 text-white shadow-sm shadow-violet-500/50 scale-105'
                        : 'bg-slate-800 text-slate-400 hover:bg-slate-700'
                    }`}
                  >
                    {lvl}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-5 gap-1.5 sm:gap-3 mt-4">
              {quickMoodOptions.map((mood) => (
                <EmotionCard
                  key={mood}
                  emotion={mood}
                  size="md"
                  selected={(selectedQuickMood || latestEntry?.mood) === mood}
                  onClick={() => handleQuickCheckin(mood)}
                />
              ))}
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-slate-800/80 flex items-center justify-between text-xs text-slate-400">
            <span>Prefer a deeper reflection?</span>
            <Link
              to="/text-analysis"
              className="text-teal-400 hover:text-teal-300 font-semibold flex items-center gap-1"
            >
              Try guided journaling <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        {/* Today's Mood Summary */}
        <div className="dash-card bg-slate-900/60 border border-slate-800 rounded-3xl p-6 shadow-xl backdrop-blur-md flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-white">Latest Mood Status</h3>
              <span className="text-xs font-medium text-teal-400 bg-teal-400/10 px-2 py-0.5 rounded-full border border-teal-400/20">
                Live & Synced
              </span>
            </div>

            {latestEntry ? (
              <div className="p-4 rounded-2xl bg-slate-800/50 border border-slate-700/60 text-center animate-fade-in-up">
                <span className="text-5xl block mb-2 filter drop-shadow">
                  {EMOTION_EMOJIS[latestEntry.mood] || '✨'}
                </span>
                <h4 className="text-xl font-bold text-white capitalize">
                  {latestEntry.mood}
                </h4>
                <p className="text-xs text-slate-400 mt-1">
                  Intensity: {latestEntry.intensity}/5 • {formatRelativeTime(latestEntry.timestamp || latestEntry.date)}
                </p>
                {latestEntry.notes && (
                  <p className="text-xs italic text-slate-300 mt-3 bg-slate-900/60 p-2.5 rounded-xl border border-slate-800 text-left">
                    "{latestEntry.notes}"
                  </p>
                )}
              </div>
            ) : (
              <div className="p-6 rounded-2xl bg-slate-800/30 border border-dashed border-slate-700/70 text-center space-y-2">
                <span className="text-3xl block opacity-70">🌱</span>
                <p className="text-sm font-semibold text-slate-300">
                  No mood entries recorded yet
                </p>
                <p className="text-xs text-slate-400 max-w-xs mx-auto">
                  Pick a feeling on the left to record your first check-in!
                </p>
              </div>
            )}
          </div>

          <Link
            to="/mood-history"
            className="mt-4 w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold text-center block transition-colors border border-slate-700/60"
          >
            Review Mood Timeline
          </Link>
        </div>
      </div>

      {/* Analytics Visualization Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Weekly Mood Trend */}
        <div className="dash-card bg-slate-900/60 border border-slate-800 rounded-3xl p-6 shadow-xl backdrop-blur-md">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-bold text-white">Your Mood Trend</h3>
              <p className="text-xs text-slate-400">Latest 14 locally saved check-ins</p>
            </div>
            <span className="text-xs text-slate-400 bg-slate-800 px-2.5 py-1 rounded-lg">
              Intensity (1-5)
            </span>
          </div>
          {trendData.length > 0
            ? <MoodTrendChart data={trendData} height={230} />
            : <p className="py-20 text-center text-sm text-slate-500">Your saved mood check-ins will appear here.</p>}
        </div>

        {/* Emotion Distribution */}
        <div className="dash-card bg-slate-900/60 border border-slate-800 rounded-3xl p-6 shadow-xl backdrop-blur-md">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-bold text-white">Your Emotion Breakdown</h3>
              <p className="text-xs text-slate-400">Based on mood entries saved on this device</p>
            </div>
            <span className="text-xs text-slate-400 bg-slate-800 px-2.5 py-1 rounded-lg">
              {entries.length} entr{entries.length === 1 ? 'y' : 'ies'}
            </span>
          </div>
          {emotionDistribution.length > 0
            ? <EmotionDistributionChart data={emotionDistribution} height={230} />
            : <p className="py-20 text-center text-sm text-slate-500">Add a mood check-in to build your local breakdown.</p>}
        </div>
      </div>

      {/* Daily Wellness Tip Card */}
      <div className="dash-card">
        <WellnessTipCard />
      </div>

      {/* Recommended Self-Care Activities */}
      <div className="dash-card space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-lg font-bold text-white">Recommended Self-Care</h3>
            <p className="text-xs text-slate-400">
              Guided practices you can try at your own pace
            </p>
          </div>
          <Link
            to="/wellness"
            className="text-xs font-semibold text-teal-400 hover:text-teal-300 flex items-center gap-1"
          >
            See all exercises <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
          {mockWellnessActivities.slice(0, 3).map((act) => (
            <div
              key={act.id}
              className="p-5 rounded-2xl bg-slate-900/60 border border-slate-800 hover:border-slate-700 transition-all flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between mb-3">
                  <span className="text-2xl">{act.emoji}</span>
                  <span className="text-[11px] font-semibold text-slate-400 bg-slate-800 px-2 py-0.5 rounded-full">
                    {act.duration}
                  </span>
                </div>
                <h4 className="text-sm font-bold text-white mb-1">{act.title}</h4>
                <p className="text-xs text-slate-400 leading-relaxed mb-4 line-clamp-2">
                  {act.description}
                </p>
              </div>

              <Link
                to="/wellness"
                className="w-full py-2 rounded-xl bg-violet-600/20 hover:bg-violet-600/30 text-violet-300 hover:text-white border border-violet-500/30 text-xs font-semibold text-center transition-all"
              >
                Start Practice
              </Link>
            </div>
          ))}
        </div>
      </div>

      {/* Therapy Summary Report Modal */}
      <TherapyReportModal
        isOpen={showReportModal}
        onClose={() => setShowReportModal(false)}
      />
    </div>
  );
};
