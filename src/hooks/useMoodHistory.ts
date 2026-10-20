import { useState, useCallback, useEffect } from 'react';

/** Hook for managing mood history from localStorage with multi-component sync. */
import { getMoodEntries, saveMoodEntry, deleteMoodEntry, clearMoodHistory } from '../services/moodService';
import type { MoodEntry, EmotionLabel, MoodIntensity } from '../types';
import { useApp } from '../context/useApp';

export function useMoodHistory() {
  const { settings } = useApp();
  const [entries, setEntries] = useState<MoodEntry[]>(getMoodEntries);

  // Synchronize across components and tabs whenever mood history changes
  useEffect(() => {
    const handleSync = () => {
      setEntries(getMoodEntries());
    };
    if (typeof window !== 'undefined') {
      window.addEventListener('depressoai_mood_updated', handleSync);
      window.addEventListener('storage', handleSync);
      return () => {
        window.removeEventListener('depressoai_mood_updated', handleSync);
        window.removeEventListener('storage', handleSync);
      };
    }
  }, []);

  const addEntry = useCallback((
    mood: EmotionLabel,
    intensity: MoodIntensity,
    notes?: string,
    tags?: string[],
    source: 'face' | 'text' | 'voice' | 'manual' = 'manual'
  ) => {
    if (!settings.saveMoodHistory) return null;
    const newEntry = saveMoodEntry({
      date: new Date().toISOString().split('T')[0],
      mood,
      intensity,
      notes,
      tags: tags ?? [],
      source,
    });
    setEntries(prev => [newEntry, ...prev.filter(e => e.id !== newEntry.id)]);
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
