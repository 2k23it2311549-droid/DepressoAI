import React, { useState } from 'react';
import {
  Wind,
  Brain,
  BookOpen,
  Moon,
  Activity,
  Users,
  Briefcase,
  Play,
  CheckCircle,
  Clock,
  Sparkles,
} from 'lucide-react';
import { BreathingExercise } from '../components/BreathingExercise';
import { mockWellnessActivities } from '../data/mockData';
import { useApp } from '../context/useApp';
import type { WellnessCategory, WellnessActivity } from '../types';

export const Wellness: React.FC = () => {
  const { addToast } = useApp();
  const [activeCategory, setActiveCategory] = useState<WellnessCategory | 'all'>('all');
  const [selectedActivity, setSelectedActivity] = useState<WellnessActivity | null>(null);

  const categories: { id: WellnessCategory | 'all'; label: string; icon: any }[] = [
    { id: 'all', label: 'All Activities', icon: Sparkles },
    { id: 'breathing', label: 'Breathing Exercises', icon: Wind },
    { id: 'mindfulness', label: 'Mindfulness & Meditation', icon: Brain },
    { id: 'journaling', label: 'Journaling Prompts', icon: BookOpen },
    { id: 'sleep', label: 'Sleep & Rest', icon: Moon },
    { id: 'activity', label: 'Physical Movement', icon: Activity },
    { id: 'social', label: 'Social Connection', icon: Users },
    { id: 'study', label: 'Study & Work Calm', icon: Briefcase },
  ];

  const filteredActivities =
    activeCategory === 'all'
      ? mockWellnessActivities
      : mockWellnessActivities.filter((a) => a.category === activeCategory);

  const handleStartActivity = (act: WellnessActivity) => {
    setSelectedActivity(act);
    addToast(`Started activity: ${act.title}`, 'info');
  };

  return (
    <div className="max-w-7xl mx-auto space-y-8 animate-fade-in-up">
      {/* Header */}
      <div>
        <div className="flex items-center gap-2 mb-1">
          <span className="text-xs px-2.5 py-0.5 rounded-full bg-violet-500/20 text-violet-300 border border-violet-500/30 font-semibold tracking-wide uppercase">
            Mindful Care Hub
          </span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-white">
          Wellness & Self-Care Library
        </h1>
        <p className="text-sm text-slate-400 mt-1 max-w-2xl">
          Restorative practices categorized for every moment of need. Engage in guided breathwork, somatic grounding, and mindful work intervals.
        </p>
      </div>

      {/* Featured: Interactive Breathing Tool */}
      <div className="bg-gradient-to-r from-violet-950/40 via-slate-900/80 to-teal-950/40 border border-slate-700/80 rounded-3xl p-6 sm:p-8 shadow-2xl backdrop-blur-md">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800 pb-4 mb-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-teal-500/20 text-teal-400 flex items-center justify-center">
              <Wind className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white">
                Interactive Breathing Circle
              </h2>
              <p className="text-xs text-slate-400">
                Regulate autonomic nervous system rhythms with guided visual cycles
              </p>
            </div>
          </div>
          <span className="text-xs px-3 py-1 bg-teal-500/10 text-teal-300 border border-teal-500/20 rounded-full font-medium w-fit">
            Instant Calm Tool
          </span>
        </div>

        <BreathingExercise />
      </div>

      {/* Category Filter Pills */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
        {categories.map((cat) => {
          const Icon = cat.icon;
          const isSelected = activeCategory === cat.id;
          return (
            <button
              key={cat.id}
              onClick={() => setActiveCategory(cat.id)}
              className={`px-4 py-2 rounded-2xl text-xs font-semibold whitespace-nowrap transition-all flex items-center gap-2 border touch-press ${
                isSelected
                  ? 'bg-violet-600 text-white border-violet-500 shadow-md shadow-violet-600/25 scale-[1.02]'
                  : 'bg-slate-900/60 text-slate-400 border-slate-800 hover:text-slate-200 hover:bg-slate-800/60'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{cat.label}</span>
            </button>
          );
        })}
      </div>

      {/* Activities Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
        {filteredActivities.map((act) => (
          <div
            key={act.id}
            className="p-5 sm:p-6 rounded-3xl bg-slate-900/60 border border-slate-800 hover:border-violet-500/30 hover:shadow-xl hover:shadow-violet-500/5 hover:-translate-y-1 transition-all duration-300 flex flex-col justify-between group"
          >
            <div>
              <div className="flex items-center justify-between mb-4">
                <span className="text-3xl p-2 rounded-2xl bg-slate-800/60 border border-slate-700/60">
                  {act.emoji}
                </span>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-mono text-slate-400 bg-slate-800/80 px-2.5 py-1 rounded-full border border-slate-700/60 flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    {act.duration}
                  </span>
                  <span
                    className={`text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full ${
                      act.difficulty === 'easy'
                        ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                        : act.difficulty === 'moderate'
                        ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                        : 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                    }`}
                  >
                    {act.difficulty}
                  </span>
                </div>
              </div>

              <h3 className="text-base font-bold text-white mb-2 group-hover:text-teal-300 transition-colors">
                {act.title}
              </h3>
              <p className="text-xs text-slate-400 leading-relaxed mb-4">
                {act.description}
              </p>

              {/* Tags */}
              <div className="flex flex-wrap gap-1.5 mb-6">
                {act.tags.map((t) => (
                  <span
                    key={t}
                    className="text-[10px] text-slate-400 bg-slate-800/40 px-2 py-0.5 rounded-md"
                  >
                    #{t}
                  </span>
                ))}
              </div>
            </div>

            <button
              onClick={() => handleStartActivity(act)}
              className="w-full py-2.5 rounded-xl bg-violet-600/20 hover:bg-violet-600 text-violet-300 hover:text-white border border-violet-500/30 text-xs font-semibold transition-all flex items-center justify-center gap-2"
            >
              <Play className="w-3.5 h-3.5" />
              <span>Start Activity</span>
            </button>
          </div>
        ))}
      </div>

      {/* Activity Details Modal */}
      {selectedActivity && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-3xl p-6 sm:p-8 max-w-lg w-full max-h-[90vh] overflow-y-auto shadow-2xl animate-fade-in-up">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                <span className="text-3xl">{selectedActivity.emoji}</span>
                <div>
                  <h3 className="text-lg font-bold text-white">
                    {selectedActivity.title}
                  </h3>
                  <span className="text-xs text-slate-400">
                    {selectedActivity.duration} • {selectedActivity.difficulty} difficulty
                  </span>
                </div>
              </div>
              <button
                onClick={() => setSelectedActivity(null)}
                className="text-slate-400 hover:text-white text-sm"
              >
                ✕
              </button>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed mb-6">
              {selectedActivity.description}
            </p>

            {/* Steps */}
            {selectedActivity.steps && (
              <div className="mb-6 space-y-2">
                <h4 className="text-xs font-bold text-teal-400 uppercase tracking-wider">
                  Guided Steps
                </h4>
                <div className="space-y-2">
                  {selectedActivity.steps.map((st, i) => (
                    <div
                      key={i}
                      className="p-3 rounded-xl bg-slate-800/50 border border-slate-800 text-xs text-slate-300 flex items-start gap-2.5"
                    >
                      <span className="w-4 h-4 rounded-full bg-violet-500/20 text-violet-400 flex items-center justify-center text-[10px] font-bold shrink-0 mt-0.5">
                        {i + 1}
                      </span>
                      <span>{st}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Benefits */}
            {selectedActivity.benefits && (
              <div className="mb-6">
                <h4 className="text-xs font-bold text-violet-400 uppercase tracking-wider mb-2">
                  Wellbeing Benefits
                </h4>
                <div className="flex flex-wrap gap-2">
                  {selectedActivity.benefits.map((b, i) => (
                    <span
                      key={i}
                      className="px-2.5 py-1 rounded-lg bg-violet-500/10 border border-violet-500/20 text-violet-300 text-xs flex items-center gap-1.5"
                    >
                      <CheckCircle className="w-3.5 h-3.5 text-teal-400" />
                      {b}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <button
              onClick={() => {
                addToast(`Completed "${selectedActivity.title}"! Great job prioritizing yourself.`, 'success');
                setSelectedActivity(null);
              }}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-violet-600 to-teal-500 text-white font-bold text-xs uppercase tracking-wider shadow-lg shadow-violet-600/25 transition-all"
            >
              Complete Exercise
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
