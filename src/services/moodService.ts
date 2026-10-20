/**
 * moodService.ts
 *
 * Resilient service layer for mood history storage and retrieval.
 * Connects directly to MongoDB Atlas / persistent backend API with
 * seamless offline/local fallback.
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
    return Array.isArray(entries) ? (entries as MoodEntry[]) : [];
  } catch {
    return [];
  }
}

/** Save entries to local storage and dispatch update event */
function setLocalEntries(entries: MoodEntry[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
    notifyMoodUpdated();
  } catch {}
}

/** Fetch mood entries from backend API / MongoDB database */
export async function fetchRemoteMoodEntries(): Promise<MoodEntry[]> {
  try {
    const res = await fetch('/api/mood-entries', {
      method: 'GET',
      credentials: 'include',
      headers: {
        Accept: 'application/json',
        'X-Requested-With': 'emotionvision-app',
      },
    });
    if (!res.ok) return getMoodEntries();

    const data = await res.json();
    if (Array.isArray(data.entries)) {
      const remoteEntries: MoodEntry[] = data.entries;
      const localEntries = getMoodEntries();
      const remoteIds = new Set(remoteEntries.map((e) => e.id));
      // Keep any newly created local entries that haven't synced yet
      const combined = [
        ...remoteEntries,
        ...localEntries.filter((l) => !remoteIds.has(l.id) && l.id.startsWith('mood-')),
      ];
      setLocalEntries(combined);
      return combined;
    }
  } catch {
    // API offline or static mode: keep local storage
  }
  return getMoodEntries();
}

/** Save a new mood entry to local storage and sync to MongoDB backend. */
export function saveMoodEntry(entry: Omit<MoodEntry, 'id' | 'timestamp'>): MoodEntry {
  const localId = `mood-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const now = new Date();
  const timestamp = now.toISOString();
  const newEntry: MoodEntry = {
    ...entry,
    id: localId,
    date: entry.date || timestamp.split('T')[0],
    timestamp,
  };

  // Immediate optimistic update
  const entries = getMoodEntries();
  entries.unshift(newEntry);
  setLocalEntries(entries);

  // Sync to backend / MongoDB
  fetch('/api/mood-entries', {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      'X-Requested-With': 'emotionvision-app',
    },
    body: JSON.stringify({
      mood: entry.mood,
      intensity: entry.intensity,
      notes: entry.notes || '',
      tags: entry.tags || [],
      source: entry.source || 'manual',
      date: newEntry.date,
    }),
  })
    .then(async (res) => {
      if (res.ok) {
        const body = await res.json();
        if (body.entry?.id) {
          const current = getMoodEntries();
          const updated = current.map((e) => (e.id === localId ? { ...e, id: body.entry.id } : e));
          setLocalEntries(updated);
        }
      }
    })
    .catch(() => {});

  return newEntry;
}

/** Delete a mood entry by ID (both locally and from MongoDB backend). */
export function deleteMoodEntry(id: string): void {
  const entries = getMoodEntries().filter((e) => e.id !== id);
  setLocalEntries(entries);

  // If ID matches a MongoDB ObjectId (24 hex characters), call backend DELETE endpoint
  if (/^[a-f\d]{24}$/i.test(id)) {
    fetch(`/api/mood-entries/${id}`, {
      method: 'DELETE',
      credentials: 'include',
      headers: {
        'X-Requested-With': 'emotionvision-app',
      },
    }).catch(() => {});
  }
}

/** Update an existing mood entry. */
export function updateMoodEntry(id: string, updates: Partial<MoodEntry>): void {
  const entries = getMoodEntries().map((e) => (e.id === id ? { ...e, ...updates } : e));
  setLocalEntries(entries);
}

/** Clear all mood history from local storage and MongoDB backend. */
export function clearMoodHistory(): void {
  localStorage.removeItem(STORAGE_KEY);
  notifyMoodUpdated();

  fetch('/api/mood-entries', {
    method: 'DELETE',
    credentials: 'include',
    headers: {
      'X-Requested-With': 'emotionvision-app',
    },
  }).catch(() => {});
}

/** Get entries for a specific date range. */
export function getMoodEntriesByRange(days: number): MoodEntry[] {
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - days);
  return getMoodEntries().filter((e) => new Date(e.timestamp || `${e.date}T12:00:00Z`) >= cutoff);
}

/** Export mood history as JSON string. */
export function exportMoodHistory(): string {
  const entries = getMoodEntries();
  return JSON.stringify(entries, null, 2);
}

/** Create a mood entry from quick-select options. */
export function createQuickMoodEntry(
  mood: EmotionLabel,
  intensity: MoodIntensity,
  notes?: string
): MoodEntry {
  return saveMoodEntry({
    date: new Date().toISOString().split('T')[0],
    mood,
    intensity,
    notes,
    tags: [],
    source: 'manual',
  });
}
