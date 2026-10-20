import React, { useState, useEffect, useCallback } from 'react';
import type { AppSettings, Toast, ToastType, Notification } from '../types';
import { mockNotifications, mockUser, mockMoodEntries } from '../data/mockData';
import { DEMO_MODE } from '../services/api';
import { AppContext } from './appContextBase';

// ============================================================
// Settings Context
// ============================================================
const defaultSettings: AppSettings = {
  theme: 'dark',
  saveMoodHistory: true,
  cameraPermission: false,
  notifications: true,
  language: 'en',
  dataRetentionDays: 30,
  privacyAcknowledged: false,
};

const SETTINGS_KEY = 'emotionvision_settings';
const NOTIF_KEY = 'emotionvision_notifications';
const PROFILE_KEY = 'emotionvision_profile_name';

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [profileName, setProfileName] = useState(() => {
    try {
      return localStorage.getItem(PROFILE_KEY) || (DEMO_MODE ? 'Demo User' : mockUser.displayName);
    } catch {
      return DEMO_MODE ? 'Demo User' : mockUser.displayName;
    }
  });
  const [settings, setSettings] = useState<AppSettings>(() => {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      return raw ? { ...defaultSettings, ...JSON.parse(raw) } : defaultSettings;
    } catch {
      return defaultSettings;
    }
  });

  const [toasts, setToasts] = useState<Toast[]>([]);
  const [notifications, setNotifications] = useState<Notification[]>(() => {
    try {
      const raw = localStorage.getItem(NOTIF_KEY);
      return raw ? JSON.parse(raw) : DEMO_MODE ? [] : mockNotifications;
    } catch {
      return DEMO_MODE ? [] : mockNotifications;
    }
  });
  const [sidebarOpen, setSidebarOpen] = useState(true);

  // Seed starter mood entries on initial visit if storage is brand new
  useEffect(() => {
    try {
      const initializedKey = 'depressoai_starter_history_seeded';
      const existingHistory = localStorage.getItem('emotionvision_mood_history');
      if (!existingHistory && !localStorage.getItem(initializedKey)) {
        localStorage.setItem('emotionvision_mood_history', JSON.stringify(mockMoodEntries));
        localStorage.setItem(initializedKey, 'true');
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('depressoai_mood_updated'));
        }
      }
    } catch {}
  }, []);

  // Apply theme to document with dynamic system preference support
  useEffect(() => {
    const root = document.documentElement;

    const applyTheme = (isDark: boolean) => {
      if (isDark) {
        root.classList.add('dark');
        root.classList.remove('light');
        root.style.colorScheme = 'dark';
      } else {
        root.classList.add('light');
        root.classList.remove('dark');
        root.style.colorScheme = 'light';
      }
    };

    if (settings.theme === 'system') {
      const media = window.matchMedia('(prefers-color-scheme: dark)');
      applyTheme(media.matches);

      const handleSystemChange = (e: MediaQueryListEvent) => {
        applyTheme(e.matches);
      };

      media.addEventListener('change', handleSystemChange);
      return () => media.removeEventListener('change', handleSystemChange);
    } else {
      applyTheme(settings.theme === 'dark');
    }
  }, [settings.theme]);

  // Persist settings
  useEffect(() => {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  }, [settings]);

  // Persist notifications
  useEffect(() => {
    localStorage.setItem(NOTIF_KEY, JSON.stringify(notifications));
  }, [notifications]);

  useEffect(() => {
    try {
      localStorage.setItem(PROFILE_KEY, profileName);
    } catch {
      // Keep the current session usable when browser storage is unavailable.
    }
  }, [profileName]);

  const updateSettings = useCallback((updates: Partial<AppSettings>) => {
    setSettings(prev => ({ ...prev, ...updates }));
  }, []);

  const updateProfileName = useCallback((name: string) => {
    const normalized = name.trim().slice(0, 40);
    if (normalized) setProfileName(normalized);
  }, []);

  const addToast = useCallback((message: string, type: ToastType = 'info', duration = 4000) => {
    const id = `toast-${Date.now()}-${Math.random()}`;
    setToasts(prev => [...prev, { id, type, message, duration }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, duration);
  }, []);

  const removeToast = useCallback((id: string) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  }, []);

  const markNotificationRead = useCallback((id: string) => {
    setNotifications(prev => prev.map(n => n.id === id ? { ...n, read: true } : n));
  }, []);

  const toggleSidebar = useCallback(() => setSidebarOpen(prev => !prev), []);

  const unreadCount = notifications.filter(n => !n.read).length;

  return (
    <AppContext.Provider value={{
      settings,
      updateSettings,
      profileName,
      updateProfileName,
      toasts,
      addToast,
      removeToast,
      notifications,
      markNotificationRead,
      unreadCount,
      sidebarOpen,
      setSidebarOpen,
      toggleSidebar,
    }}>
      {children}
    </AppContext.Provider>
  );
}

