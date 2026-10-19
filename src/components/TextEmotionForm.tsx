import React, { useState } from 'react';
import { Eraser, Lightbulb, Sparkles } from 'lucide-react';

interface TextEmotionFormProps {
  onSubmit: (text: string) => void;
  isLoading: boolean;
}

const EXAMPLE_PROMPTS = [
  "How has your day been so far?",
  "What is on your mind right now?",
  "I felt overwhelmed with tasks today, but happy to have finished them.",
  "I'm feeling calm and peaceful after a quiet walk outside.",
  "Anxious about my presentation tomorrow, hoping it goes well."
];

export const TextEmotionForm: React.FC<TextEmotionFormProps> = ({ onSubmit, isLoading }) => {
  const [text, setText] = useState('');
  const maxLength = 1000;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (text.trim().length >= 5 && !isLoading) {
      onSubmit(text.trim());
    }
  };

  const handleClear = () => {
    setText('');
  };

  const handleSelectPrompt = (prompt: string) => {
    setText(prompt);
  };

  return (
    <div className="w-full space-y-4">
      {/* Prompts suggestions */}
      <div>
        <div className="flex items-center gap-1.5 text-xs font-medium text-slate-400 mb-2">
          <Lightbulb className="w-3.5 h-3.5 text-amber-400" />
          <span>Need inspiration? Try an example prompt:</span>
        </div>
        <div className="flex flex-wrap gap-2">
          {EXAMPLE_PROMPTS.map((prompt, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => handleSelectPrompt(prompt)}
              className="text-xs px-2.5 py-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-700/80 border border-slate-700/60 text-slate-300 transition-all text-left touch-press active:scale-95"
            >
              "{prompt}"
            </button>
          ))}
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3">
        <div className="relative">
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value.slice(0, maxLength))}
            placeholder="Describe your current mood, what happened today, or whatever thoughts are passing through your mind..."
            rows={5}
            className="w-full rounded-2xl bg-slate-900/70 border border-slate-700/80 p-4 text-slate-100 placeholder-slate-500 focus:outline-none focus:border-violet-500 focus:ring-1 focus:ring-violet-500 transition-all resize-none text-sm leading-relaxed"
          />
          <div className="absolute bottom-3 right-4 text-xs font-mono text-slate-500">
            {text.length}/{maxLength}
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 flex-wrap">
          <span className="text-xs text-slate-400">
            {text.length > 0 && text.trim().length < 5
              ? 'Please write at least 5 characters for analysis.'
              : 'On-device English emotion model. First use downloads about 83 MB.'}
          </span>
          <div className="flex items-center gap-2">
            {text.length > 0 && (
              <button
                type="button"
                onClick={handleClear}
                disabled={isLoading}
                className="px-3.5 py-2 rounded-xl text-xs font-medium text-slate-400 hover:text-slate-200 hover:bg-slate-800/60 border border-slate-700/60 transition-colors flex items-center gap-1.5 touch-press"
              >
                <Eraser className="w-3.5 h-3.5" />
                Clear
              </button>
            )}
            <button
              type="submit"
              disabled={text.trim().length < 5 || isLoading}
              className="px-5 py-2 rounded-xl text-xs font-semibold bg-gradient-to-r from-violet-600 to-teal-500 hover:from-violet-500 hover:to-teal-400 text-white shadow-lg shadow-violet-500/25 transition-all flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed btn-glow touch-press"
            >
              <Sparkles className="w-3.5 h-3.5" />
              {isLoading ? 'Analyzing...' : 'Analyze Feelings'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
