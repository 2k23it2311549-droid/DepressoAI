import { useState, useCallback } from 'react';

/** Hook for managing mood history from localStorage. */
import { getMoodEntries, saveMoodEntry, deleteMoodEntry, clearMoodHistory } from '../services/moodService';
import type { MoodEntry, EmotionLabel, MoodIntensity } from '../types';
import { useApp } from '../context/useApp';

export function useMoodHistory() {
  const { settings } = useApp();
  const [entries, setEntries] = useState<MoodEntry[]>(getMoodEntries);

  const addEntry = useCallback((mood: EmotionLabel, intensity: MoodIntensity, notes?: string, tags?: string[]) => {
    if (!settings.saveMoodHistory) return null;
    const newEntry = saveMoodEntry({
      date: new Date().toISOString().split('T')[0],
      mood,
      intensity,
      notes,
      tags: tags ?? [],
      source: 'manual',
    });
    setEntries(prev => [newEntry, ...prev]);
    return newEntry;
  }, [settings.saveMoodHistory]);

  const removeEntry = useCallback((id: string) => {
    deleteMoodEntry(id);
    setEntries(prev => prev.filter(e => e.id !== id));
  }, []);

  const clearAll = useCallback(() => {
    clearMoodHistory();
    setEntries([]);
  }, []);

  const refresh = useCallback(() => {
    setEntries(getMoodEntries());
  }, []);

  return { entries, addEntry, removeEntry, clearAll, refresh };
}
