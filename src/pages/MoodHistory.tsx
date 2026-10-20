import React, { useState } from 'react';
import {
  Download,
  Trash2,
  Plus,
  Clock,
  FileText,
} from 'lucide-react';
import { useMoodHistory } from '../hooks/useMoodHistory';
import { useApp } from '../context/useApp';
import { MoodCalendar } from '../components/MoodCalendar';
import { MoodTrendChart } from '../components/MoodTrendChart';
import { ConfirmationModal } from '../components/ConfirmationModal';
import { TherapyReportModal } from '../components/TherapyReportModal';
import { exportMoodHistory } from '../services/moodService';
import {
  EMOTION_EMOJIS,
  formatDateTime,
  formatDate,
} from '../utils/emotionUtils';
import type { EmotionLabel, MoodIntensity } from '../types';

export const MoodHistory: React.FC = () => {
  const { entries, addEntry, removeEntry, clearAll } = useMoodHistory();
  const { addToast } = useApp();

  const [filterRange, setFilterRange] = useState<'all' | '7days' | '30days'>('all');
  const [selectedDate, setSelectedDate] = useState<string>(() =>
    new Date().toISOString().split('T')[0]
  );
  const [referenceTime] = useState(() => new Date());
  const [showAddModal, setShowAddModal] = useState(false);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [showReportModal, setShowReportModal] = useState(false);

  // New entry form state
  const [newMood, setNewMood] = useState<EmotionLabel>('happy');
  const [newIntensity, setNewIntensity] = useState<MoodIntensity>(3);
  const [newNotes, setNewNotes] = useState('');
  const [newTags, setNewTags] = useState('check-in');

  // Ensure entries are always sorted by timestamp/date descending
  const sortedEntries = [...entries].sort((a, b) => {
    const timeA = new Date(a.timestamp || `${a.date}T12:00:00`).getTime();
    const timeB = new Date(b.timestamp || `${b.date}T12:00:00`).getTime();
    return (isNaN(timeB) ? 0 : timeB) - (isNaN(timeA) ? 0 : timeA);
  });

  // Filtered Entries with robust fallback date parsing
  const filteredEntries = sortedEntries.filter((e) => {
    if (filterRange === '7days') {
      const d = new Date(referenceTime.getTime());
      d.setDate(d.getDate() - 7);
      const entryTime = new Date(e.timestamp || `${e.date}T12:00:00`).getTime();
      return !isNaN(entryTime) && entryTime >= d.getTime();
    }
    if (filterRange === '30days') {
      const d = new Date(referenceTime.getTime());
      d.setDate(d.getDate() - 30);
      const entryTime = new Date(e.timestamp || `${e.date}T12:00:00`).getTime();
      return !isNaN(entryTime) && entryTime >= d.getTime();
    }
    return true;
  });

  const selectedDateEntries = sortedEntries.filter((e) => e.date === selectedDate);

  // Apply the selected date range to the chart as well as its controls.
  const trendData = filteredEntries.slice(0, 14).reverse().map((e, idx) => ({
    day: `Entry ${idx + 1}`,
    date: e.date,
    mood: e.intensity,
    emotion: e.mood,
  }));

  // Export JSON file
  const handleExport = () => {
    const jsonStr = exportMoodHistory();
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `depressoai-mood-history-${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
    addToast('Mood history downloaded successfully!', 'success');
  };

  const handleCreateEntry = (e: React.FormEvent) => {
    e.preventDefault();
    const tagList = newTags
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
    const entry = addEntry(newMood, newIntensity, newNotes || undefined, tagList);
    if (!entry) {
      addToast('Mood history saving is off. Turn it on in Settings to save this entry.', 'warning');
      return;
    }
    addToast('Mood record added!', 'success');
    setShowAddModal(false);
    setNewNotes('');
  };

  return (
    <div className="max-w-7xl mx-auto space-y-8 animate-fade-in-up">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-violet-500/20 text-violet-300 border border-violet-500/30 font-semibold tracking-wide uppercase">
              Mindfulness Journal
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white">
            Mood History & Analytics
          </h1>
          <p className="text-sm text-slate-400 mt-1 max-w-xl">
            Track your emotional trajectory, view calendar reflections, and export your personal logs without clinical bias.
          </p>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            onClick={() => setShowAddModal(true)}
            className="px-4 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold flex items-center gap-2 shadow-md shadow-violet-600/20 transition-all btn-glow touch-press"
          >
            <Plus className="w-4 h-4" />
            Manual Entry
          </button>
          <button
            onClick={() => setShowReportModal(true)}
            className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-teal-500 to-emerald-600 hover:from-teal-400 hover:to-emerald-500 text-slate-950 font-bold text-xs flex items-center gap-2 shadow-md shadow-teal-500/20 transition-all btn-glow touch-press cursor-pointer"
            title="Generate a clinical summary report for therapy or counseling"
          >
            <FileText className="w-4 h-4" />
            Therapy Report (PDF)
          </button>
          <button
            onClick={handleExport}
            className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 text-xs font-medium flex items-center gap-2 transition-all touch-press"
          >
            <Download className="w-4 h-4" />
            Export Data
          </button>
          <button
            onClick={() => setShowClearConfirm(true)}
            className="px-3 py-2.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/30 text-xs font-medium transition-all touch-press"
            title="Clear all saved mood history"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Calendar & Selected Date Entries Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: Calendar View */}
        <div className="lg:col-span-7">
          <MoodCalendar
            entries={entries}
            selectedDate={selectedDate}
            onSelectDate={setSelectedDate}
            onOpenNewEntryModal={() => setShowAddModal(true)}
          />
        </div>

        {/* Right Column: Day specific breakdown */}
        <div className="lg:col-span-5 bg-slate-900/60 border border-slate-800 rounded-3xl p-6 shadow-xl backdrop-blur-md">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3 mb-4">
            <div>
              <h3 className="text-base font-bold text-white">
                Entries for {formatDate(selectedDate)}
              </h3>
              <span className="text-xs text-slate-500">
                {selectedDateEntries.length} check-in(s) recorded
              </span>
            </div>
            <span className="text-xs px-2 py-0.5 rounded-md bg-slate-800 text-slate-400 font-mono">
              {selectedDate}
            </span>
          </div>

          <div className="space-y-3 max-h-96 overflow-y-auto pr-1">
            {selectedDateEntries.length > 0 ? (
              selectedDateEntries.map((e) => (
                <div
                  key={e.id}
                  className="p-4 rounded-2xl bg-slate-800/40 border border-slate-700/60 flex items-start justify-between gap-3 group"
                >
                  <div className="flex items-start gap-3">
                    <span className="text-3xl p-1 bg-slate-900 rounded-xl border border-slate-800">
                      {EMOTION_EMOJIS[e.mood]}
                    </span>
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="text-sm font-bold text-white capitalize">
                          {e.mood}
                        </h4>
                        <span className="text-[10px] px-2 py-0.5 rounded bg-slate-800 text-slate-400 font-mono">
                          Lvl {e.intensity}/5
                        </span>
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-violet-500/10 text-violet-300 uppercase">
                          {e.source}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400 mt-0.5 flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {formatDateTime(e.timestamp)}
                      </p>
                      {e.notes && (
                        <p className="text-xs text-slate-300 mt-2 bg-slate-900/60 p-2 rounded-lg border border-slate-800/80">
                          {e.notes}
                        </p>
                      )}
                    </div>
                  </div>

                  <button
                    onClick={() => {
                      removeEntry(e.id);
                      addToast('Entry removed.', 'info');
                    }}
                    className="p-1.5 text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition-colors opacity-0 group-hover:opacity-100"
                    title="Delete entry"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))
            ) : (
              <div className="py-12 text-center text-slate-500 text-xs">
                No entries found for this specific date. Tap any calendar day or click "Manual Entry" above to log how you felt.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Analytics Trend Charts */}
      <div className="bg-slate-900/60 border border-slate-800 rounded-3xl p-6 shadow-xl backdrop-blur-md">
        <div className="flex items-center justify-between mb-6 flex-wrap gap-4">
          <div>
            <h3 className="text-base font-bold text-white">
              Dynamic Mood Trends
            </h3>
            <p className="text-xs text-slate-400">
              Visualizing intensity variation across your most recent sessions
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setFilterRange('7days')}
              className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-colors ${
                filterRange === '7days'
                  ? 'bg-violet-600 text-white'
                  : 'bg-slate-800 text-slate-400 hover:bg-slate-700'
              }`}
            >
              7 Days
            </button>
            <button
              onClick={() => setFilterRange('30days')}
              className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-colors ${
                filterRange === '30days'
                  ? 'bg-violet-600 text-white'
                  : 'bg-slate-800 text-slate-400 hover:bg-slate-700'
              }`}
            >
              30 Days
            </button>
            <button
              onClick={() => setFilterRange('all')}
              className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-colors ${
                filterRange === 'all'
                  ? 'bg-violet-600 text-white'
                  : 'bg-slate-800 text-slate-400 hover:bg-slate-700'
              }`}
            >
              All Records
            </button>
          </div>
        </div>

        <MoodTrendChart data={trendData} height={260} />
      </div>

      {/* Manual Mood Entry Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl animate-fade-in-up">
            <div className="flex items-center justify-between mb-4 border-b border-slate-800 pb-3">
              <h3 className="text-base font-bold text-white">Record Mood Manually</h3>
              <button
                onClick={() => setShowAddModal(false)}
                className="text-slate-400 hover:text-white text-sm"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateEntry} className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-2">
                  Select Emotion
                </label>
                <div className="grid grid-cols-5 gap-2">
                  {(['happy', 'calm', 'neutral', 'anxious', 'sad'] as EmotionLabel[]).map(
                    (m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setNewMood(m)}
                        className={`p-2 rounded-xl border flex flex-col items-center gap-1 transition-all ${
                          newMood === m
                            ? 'border-violet-500 bg-violet-500/20 text-white'
                            : 'border-slate-800 bg-slate-800/40 text-slate-400 hover:border-slate-700'
                        }`}
                      >
                        <span className="text-xl">{EMOTION_EMOJIS[m]}</span>
                        <span className="text-[10px] font-medium capitalize">{m}</span>
                      </button>
                    )
                  )}
                </div>
              </div>

              <div>
                <div className="flex justify-between text-xs text-slate-300 mb-1">
                  <span>Intensity Level</span>
                  <span className="font-bold text-violet-400">{newIntensity}/5</span>
                </div>
                <input
                  type="range"
                  min="1"
                  max="5"
                  value={newIntensity}
                  onChange={(e) => setNewIntensity(Number(e.target.value) as MoodIntensity)}
                  className="w-full accent-violet-500 cursor-pointer"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1">
                  Reflective Note (Optional)
                </label>
                <textarea
                  rows={3}
                  value={newNotes}
                  onChange={(e) => setNewNotes(e.target.value)}
                  placeholder="What was happening during this moment?"
                  className="w-full p-3 rounded-xl bg-slate-800/70 border border-slate-700 text-xs text-white focus:outline-none focus:border-violet-500"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1">
                  Tags (comma separated)
                </label>
                <input
                  type="text"
                  value={newTags}
                  onChange={(e) => setNewTags(e.target.value)}
                  placeholder="work, exercise, study"
                  className="w-full p-2.5 rounded-xl bg-slate-800/70 border border-slate-700 text-xs text-white focus:outline-none focus:border-violet-500"
                />
              </div>

              <button
                type="submit"
                className="w-full py-3 rounded-xl bg-gradient-to-r from-violet-600 to-teal-500 text-white font-bold text-xs uppercase tracking-wider shadow-lg shadow-violet-600/25 transition-all"
              >
                Save Mood Check-in
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Confirmation Modal for Clearing All */}
      <ConfirmationModal
        isOpen={showClearConfirm}
        title="Reset All Mood Records?"
        message="This permanently deletes all mood entries saved in this browser. This action cannot be undone."
        confirmLabel="Delete History"
        variant="danger"
        onConfirm={() => {
          clearAll();
          setShowClearConfirm(false);
          addToast('Mood history deleted.', 'info');
        }}
        onCancel={() => setShowClearConfirm(false)}
      />

      {/* Therapy Summary Report Modal */}
      <TherapyReportModal
        isOpen={showReportModal}
        onClose={() => setShowReportModal(false)}
      />
    </div>
  );
};
