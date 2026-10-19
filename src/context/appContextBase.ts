import { createContext } from 'react';
import type { AppSettings, Toast, ToastType, Notification } from '../types';

export interface AppContextValue {
  settings: AppSettings;
  updateSettings: (updates: Partial<AppSettings>) => void;
  profileName: string;
  updateProfileName: (name: string) => void;
  toasts: Toast[];
  addToast: (message: string, type?: ToastType, duration?: number) => void;
  removeToast: (id: string) => void;
  notifications: Notification[];
  markNotificationRead: (id: string) => void;
  unreadCount: number;
  sidebarOpen: boolean;
  setSidebarOpen: (open: boolean) => void;
  toggleSidebar: () => void;
}

export const AppContext = createContext<AppContextValue | null>(null);
