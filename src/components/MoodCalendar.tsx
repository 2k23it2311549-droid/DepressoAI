import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, Calendar as CalendarIcon, Plus } from 'lucide-react';
import type { MoodEntry, EmotionLabel } from '../types';
import { EMOTION_EMOJIS, EMOTION_COLORS, EMOTION_LABELS } from '../utils/emotionUtils';

interface MoodCalendarProps {
  entries: MoodEntry[];
  onSelectDate: (dateStr: string) => void;
  selectedDate: string;
  onOpenNewEntryModal: () => void;
}

export const MoodCalendar: React.FC<MoodCalendarProps> = ({
  entries,
  onSelectDate,
  selectedDate,
  onOpenNewEntryModal,
}) => {
  const [currentMonth, setCurrentMonth] = useState(() => new Date());
  const [todayDate] = useState(() => new Date().toISOString().split('T')[0]);

  const year = currentMonth.getFullYear();
  const month = currentMonth.getMonth();

  const firstDayOfMonth = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const prevMonth = () => {
    setCurrentMonth(new Date(year, month - 1, 1));
  };

  const nextMonth = () => {
    setCurrentMonth(new Date(year, month + 1, 1));
  };

  // Group entries by date (YYYY-MM-DD)
  const entriesByDate: Record<string, MoodEntry[]> = {};
  entries.forEach((e) => {
    if (!entriesByDate[e.date]) entriesByDate[e.date] = [];
    entriesByDate[e.date].push(e);
  });

  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  const daysOfWeek = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  // Pad empty days
  const calendarDays = [];
  for (let i = 0; i < firstDayOfMonth; i++) {
    calendarDays.push(null);
  }
  for (let d = 1; d <= daysInMonth; d++) {
    const dStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    calendarDays.push({ dayNumber: d, dateStr: dStr });
  }

  return (
    <div className="bg-slate-900/60 border border-slate-800 rounded-3xl p-6 shadow-xl backdrop-blur-md">
      {/* Calendar Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-2">
          <CalendarIcon className="w-5 h-5 text-violet-400" />
          <h3 className="text-base font-semibold text-white">
            {monthNames[month]} {year}
          </h3>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={prevMonth}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 transition-colors"
            title="Previous Month"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            onClick={nextMonth}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 transition-colors"
            title="Next Month"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          <button
            onClick={onOpenNewEntryModal}
            className="ml-2 px-3 py-1.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-medium flex items-center gap-1.5 shadow-md shadow-violet-500/20 transition-all"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Entry
          </button>
        </div>
      </div>

      {/* Week days labels */}
      <div className="grid grid-cols-7 gap-2 mb-2 text-center">
        {daysOfWeek.map((day) => (
          <div key={day} className="text-xs font-semibold text-slate-500 py-1">
            {day}
          </div>
        ))}
      </div>

      {/* Days grid */}
      <div className="grid grid-cols-7 gap-2">
        {calendarDays.map((item, index) => {
          if (!item) {
            return <div key={`empty-${index}`} className="h-14 sm:h-16" />;
          }

          const hasEntries = entriesByDate[item.dateStr];
          const dominantEntry = hasEntries ? hasEntries[0] : null;
          const isSelected = selectedDate === item.dateStr;
          const isToday = todayDate === item.dateStr;

          return (
            <button
              key={item.dateStr}
              onClick={() => onSelectDate(item.dateStr)}
              className={`h-14 sm:h-16 rounded-2xl flex flex-col items-center justify-between p-1.5 transition-all text-left relative group border ${
                isSelected
                  ? 'border-violet-500 bg-violet-500/20 ring-2 ring-violet-500/40 shadow-lg'
                  : 'border-slate-800/80 bg-slate-900/40 hover:bg-slate-800/60 hover:border-slate-700'
              }`}
            >
              <div className="w-full flex justify-between items-center px-1">
                <span
                  className={`text-[11px] font-semibold ${
                    isToday
                      ? 'text-teal-400 underline decoration-teal-400 font-bold'
                      : 'text-slate-400'
                  }`}
                >
                  {item.dayNumber}
                </span>
                {hasEntries && hasEntries.length > 1 && (
                  <span className="text-[9px] px-1 bg-slate-800 text-slate-300 rounded font-mono">
                    {hasEntries.length}
                  </span>
                )}
              </div>

              {dominantEntry ? (
                <div className="flex flex-col items-center">
                  <span className="text-base sm:text-lg leading-none filter drop-shadow">
                    {EMOTION_EMOJIS[dominantEntry.mood as EmotionLabel]}
                  </span>
                  <span
                    className="text-[9px] font-medium truncate max-w-[48px] mt-0.5"
                    style={{ color: EMOTION_COLORS[dominantEntry.mood as EmotionLabel] }}
                  >
                    {EMOTION_LABELS[dominantEntry.mood as EmotionLabel]}
                  </span>
                </div>
              ) : (
                <div className="h-4" />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};
