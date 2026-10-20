/**
 * moodService.ts
 *
 * Service layer for mood history storage and retrieval.
 *
 * CURRENT STATE: Uses localStorage for demo persistence.
 *
 * FUTURE INTEGRATION:
 * Replace localStorage calls with backend API calls:
 *   - GET /api/mood-history
 *   - POST /api/mood-entries
 *   - DELETE /api/mood-entries/:id
 */

import type { MoodEntry, EmotionLabel, MoodIntensity } from '../types';

const STORAGE_KEY = 'emotionvision_mood_history';

function notifyMoodUpdated() {
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    try {
      window.dispatchEvent(new CustomEvent('depressoai_mood_updated'));
    } catch {}
  }
}

/** Get all mood entries from local storage. */
export function getMoodEntries(): MoodEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const entries: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(entries) ? entries as MoodEntry[] : [];
  } catch {
    return [];
  }
}

/** Save a new mood entry to local storage. */
export function saveMoodEntry(entry: Omit<MoodEntry, 'id' | 'timestamp'>): MoodEntry {
  const entries = getMoodEntries();
  const now = new Date();
  const newEntry: MoodEntry = {
    ...entry,
    id: `mood-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    date: entry.date || now.toISOString().split('T')[0],
    timestamp: now.toISOString(),
  };
  entries.unshift(newEntry);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
  notifyMoodUpdated();
  return newEntry;
}

/** Delete a mood entry by ID. */
export function deleteMoodEntry(id: string): void {
  const entries = getMoodEntries().filter(e => e.id !== id);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
  notifyMoodUpdated();
}

/** Update an existing mood entry. */
export function updateMoodEntry(id: string, updates: Partial<MoodEntry>): void {
  const entries = getMoodEntries().map(e => e.id === id ? { ...e, ...updates } : e);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
  notifyMoodUpdated();
}

/** Clear all mood history from local storage. */
export function clearMoodHistory(): void {
  localStorage.removeItem(STORAGE_KEY);
  notifyMoodUpdated();
}

/** Get entries for a specific date range. */
export function getMoodEntriesByRange(days: number): MoodEntry[] {
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - days);
  return getMoodEntries().filter(e => new Date(e.timestamp) >= cutoff);
}

/** Export mood history as JSON string. */
export function exportMoodHistory(): string {
  const entries = getMoodEntries();
  return JSON.stringify(entries, null, 2);
}

/** Create a mood entry from quick-select options. */
export function createQuickMoodEntry(mood: EmotionLabel, intensity: MoodIntensity, notes?: string): MoodEntry {
  return saveMoodEntry({
    date: new Date().toISOString().split('T')[0],
    mood,
    intensity,
    notes,
    tags: [],
    source: 'manual',
  });
}
