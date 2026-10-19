import { NavLink, useLocation } from 'react-router-dom';
import {
  LayoutDashboard, ClipboardCheck, Camera, MessageSquare, Mic, Heart,
  History, Settings, Brain, X, LogIn,
} from 'lucide-react';
import { useApp } from '../context/useApp';

const NAV_ITEMS = [
  { path: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { path: '/check-in', label: 'Mental health check-in', icon: ClipboardCheck },
  { path: '/voice-companion', label: 'Voice Companion', icon: Mic },
  { path: '/face-analysis', label: 'Face Analysis', icon: Camera },
  { path: '/text-analysis', label: 'Text Analysis', icon: MessageSquare },
  { path: '/wellness', label: 'Wellness', icon: Heart },
  { path: '/mood-history', label: 'Mood History', icon: History },
  { path: '/settings', label: 'Settings', icon: Settings },
  { path: '/login', label: 'Sign In / Account', icon: LogIn },
];

export function Sidebar() {
  const { sidebarOpen, setSidebarOpen } = useApp();
  const location = useLocation();

  return (
    <>
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-30 lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <aside
        className={`
          fixed top-0 left-0 h-full z-40 flex flex-col
          app-sidebar border-r
          transition-all duration-300 ease-in-out
          w-64 shadow-xl lg:shadow-none
          ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}
          lg:translate-x-0 lg:static lg:z-auto
        `}
        aria-label="Main navigation"
      >
        {/* Logo */}
        <div className="flex items-center justify-between h-16 px-6 border-b border-[var(--border-subtle)]">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-violet-500 to-teal-400 flex items-center justify-center shadow-md shadow-violet-500/20">
              <Brain className="w-4 h-4 text-white" />
            </div>
            <div>
              <span className="text-sm font-bold tracking-tight text-slate-900 dark:text-white">EmotionVision</span>
              <span className="block text-[11px] font-semibold text-violet-600 dark:text-violet-400">AI Wellness</span>
            </div>
          </div>
          <button
            className="lg:hidden text-slate-400 hover:text-slate-600 dark:hover:text-white transition-colors"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close sidebar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto py-4 px-3" aria-label="Sidebar navigation">
          <div className="space-y-1">
            {NAV_ITEMS.map(({ path, label, icon: Icon }) => (
              <NavLink
                key={path}
                to={path}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) => `
                  flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium
                  transition-all duration-150 group touch-press active:scale-[0.98]
                  ${isActive
                    ? 'bg-violet-500/15 text-violet-700 dark:text-violet-300 border border-violet-500/30 font-semibold shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/50 dark:hover:bg-white/5'
                  }
                `}
                aria-current={location.pathname === path ? 'page' : undefined}
              >
                <Icon className="w-4 h-4 shrink-0 transition-transform group-hover:scale-110" />
                <span>{label}</span>
              </NavLink>
            ))}
          </div>
        </nav>

        {/* Footer */}
        <div className="p-4 border-t border-[var(--border-subtle)] space-y-2">
          <div className="p-3.5 rounded-2xl bg-gradient-to-br from-violet-500/10 via-transparent to-teal-500/10 border border-[var(--border-subtle)]">
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              🛡️ <strong className="text-slate-800 dark:text-slate-300">Privacy first</strong><br />
              AI labels are estimates, not diagnoses. Demo entries stay on this device.
            </p>
          </div>
          <p className="text-[10px] text-center text-slate-500 dark:text-slate-500 font-medium">
            Made by Naitik, Shubhendu, and Mohit
          </p>
        </div>
      </aside>
    </>
  );
}
