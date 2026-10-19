import { useState } from 'react';
import { Menu, Bell, Sun, Moon, Search, ChevronDown, LogOut, LogIn, User, Brain } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useApp } from '../context/useApp';
import { DEMO_MODE, signOut } from '../services/api';
import { formatRelativeTime } from '../utils/emotionUtils';

export function TopNavbar() {
  const navigate = useNavigate();
  const { settings, updateSettings, toggleSidebar, notifications, markNotificationRead, unreadCount, profileName, updateProfileName, addToast } = useApp();
  const [showNotifs, setShowNotifs] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const avatarInitials = profileName.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase() || 'D';

  const handleSignOut = async () => {
    setShowProfile(false);
    try {
      await signOut();
    } catch {}
    updateProfileName('Demo User');
    addToast('You have been signed out.', 'info');
    navigate('/login');
  };

  const toggleTheme = () => {
    updateSettings({ theme: settings.theme === 'dark' ? 'light' : 'dark' });
  };

  return (
    <header className="h-16 flex items-center justify-between px-4 lg:px-6 border-b border-[var(--border-subtle)] app-header backdrop-blur-xl sticky top-0 z-20">
      {/* Left: Menu + Brand + Search */}
      <div className="flex items-center gap-3">
        <button
          onClick={toggleSidebar}
          className="p-2 rounded-xl text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/50 dark:hover:bg-white/5 transition-all lg:hidden touch-press active:scale-90"
          aria-label="Toggle sidebar"
        >
          <Menu className="w-5 h-5" />
        </button>

        {/* Mobile Brand Title */}
        <Link to="/dashboard" className="flex items-center gap-2 lg:hidden">
          <div className="w-7 h-7 rounded-xl bg-gradient-to-tr from-violet-600 via-indigo-500 to-teal-400 flex items-center justify-center shadow-md shadow-violet-500/25">
            <Brain className="w-4 h-4 text-white" />
          </div>
          <span className="text-sm font-bold text-slate-900 dark:text-white tracking-tight">
            EmotionVision <span className="text-teal-400 text-xs font-mono">AI</span>
          </span>
        </Link>

        {/* Desktop search */}
        <div className="hidden md:flex items-center gap-2.5 px-3 py-2 rounded-xl bg-slate-200/50 dark:bg-white/5 border border-[var(--border-subtle)] text-slate-500 dark:text-slate-400 text-sm w-60">
          <Search className="w-4 h-4" />
          <span>Quick search...</span>
        </div>
      </div>

      {/* Right: Actions */}
      <div className="flex items-center gap-2">
        {/* Theme toggle */}
        <button
          onClick={toggleTheme}
          className="p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-white/5 border border-transparent hover:border-[var(--border-subtle)] transition-all cursor-pointer relative group flex items-center justify-center touch-press active:scale-90"
          aria-label={`Switch to ${settings.theme === 'dark' ? 'light' : 'dark'} mode`}
          title={`Theme: currently ${settings.theme}. Click to switch.`}
        >
          {settings.theme === 'dark' ? (
            <Sun className="w-5 h-5 text-amber-400 transition-transform group-hover:rotate-45" />
          ) : (
            <Moon className="w-5 h-5 text-violet-600 transition-transform group-hover:-rotate-12" />
          )}
        </button>

        {/* Notifications */}
        <div className="relative">
          <button
            onClick={() => { setShowNotifs(p => !p); setShowProfile(false); }}
            className="relative p-2 rounded-xl text-slate-400 hover:text-white hover:bg-white/5 transition-all touch-press active:scale-90"
            aria-label={`Notifications (${unreadCount} unread)`}
            aria-expanded={showNotifs}
          >
            <Bell className="w-5 h-5" />
            {unreadCount > 0 && (
              <span className="absolute top-1 right-1 w-4 h-4 rounded-full bg-violet-500 text-white text-[9px] font-bold flex items-center justify-center animate-pulse">
                {unreadCount}
              </span>
            )}
          </button>

          {showNotifs && (
            <div className="absolute right-0 top-12 w-80 glass rounded-2xl border border-white/10 shadow-2xl py-2 z-50 animate-fade-in-up">
              <div className="px-4 py-2 border-b border-white/5">
                <h3 className="text-sm font-semibold text-white">Notifications</h3>
              </div>
              <div className="max-h-80 overflow-y-auto">
                {notifications.map(n => (
                  <button
                    key={n.id}
                    onClick={() => markNotificationRead(n.id)}
                    className={`w-full text-left px-4 py-3 hover:bg-white/5 transition-colors border-b border-white/5 last:border-0 ${n.read ? 'opacity-60' : ''}`}
                  >
                    <div className="flex items-start gap-2">
                      {!n.read && <span className="w-2 h-2 rounded-full bg-violet-400 mt-1.5 shrink-0" />}
                      <div className={!n.read ? '' : 'ml-4'}>
                        <p className="text-xs font-medium text-white">{n.title}</p>
                        <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">{n.message}</p>
                        <p className="text-xs text-slate-600 mt-1">{formatRelativeTime(n.timestamp)}</p>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Profile menu */}
        <div className="relative">
          <button
            onClick={() => { setShowProfile(p => !p); setShowNotifs(false); }}
            className="flex items-center gap-2 pl-2 pr-3 py-1.5 rounded-xl hover:bg-white/5 transition-colors"
            aria-expanded={showProfile}
            aria-haspopup="menu"
          >
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-violet-500 to-teal-400 flex items-center justify-center text-white text-xs font-bold">
              {avatarInitials}
            </div>
            <span className="hidden md:block text-sm font-medium text-slate-300">{profileName}</span>
            <ChevronDown className="w-3 h-3 text-slate-500" />
          </button>

          {showProfile && (
            <div className="absolute right-0 top-12 w-52 glass rounded-2xl border border-white/10 shadow-2xl py-2 z-50 animate-fade-in-up" role="menu">
              <div className="px-4 py-3 border-b border-white/5">
                <p className="text-sm font-medium text-white">{profileName}</p>
                <p className="text-xs text-slate-400 mt-0.5">{DEMO_MODE ? 'Demo · data stays on this device' : 'Profile'}</p>
              </div>
              <Link
                to="/settings"
                role="menuitem"
                className="flex items-center gap-3 px-4 py-2.5 text-sm text-slate-300 hover:text-white hover:bg-white/5 transition-colors"
                onClick={() => setShowProfile(false)}
              >
                <User className="w-4 h-4" /> Profile & Settings
              </Link>
              <Link
                to="/login"
                role="menuitem"
                className="flex items-center gap-3 px-4 py-2.5 text-sm text-slate-300 hover:text-white hover:bg-white/5 transition-colors"
                onClick={() => setShowProfile(false)}
              >
                <LogIn className="w-4 h-4" /> Switch / Sign In
              </Link>
              <div className="border-t border-white/5 mt-1">
                <button
                  role="menuitem"
                  onClick={handleSignOut}
                  className="flex items-center gap-3 px-4 py-2.5 text-sm text-slate-400 hover:text-red-400 hover:bg-red-500/5 transition-colors w-full text-left cursor-pointer"
                >
                  <LogOut className="w-4 h-4" /> Sign Out
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Close dropdowns on outside click */}
      {(showNotifs || showProfile) && (
        <div
          className="fixed inset-0 z-40"
          onClick={() => { setShowNotifs(false); setShowProfile(false); }}
        />
      )}
    </header>
  );
}
