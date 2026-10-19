import { Sidebar } from '../components/Sidebar';
import { TopNavbar } from '../components/TopNavbar';
import { BottomNav } from '../components/BottomNav';
import { ToastNotification } from '../components/ToastNotification';
import { DEMO_MODE } from '../services/api';

interface AppLayoutProps {
  children: React.ReactNode;
}

export function AppLayout({ children }: AppLayoutProps) {
  return (
    <div className="flex h-screen app-shell overflow-hidden relative">
      {/* Ambient background aura & floating orbs */}
      <div className="ambient-glow" aria-hidden="true" />
      <div className="ambient-orb orb-1 hidden md:block" aria-hidden="true" />
      <div className="ambient-orb orb-2 hidden md:block" aria-hidden="true" />

      {/* Sidebar for Laptop/Desktop & Mobile drawer */}
      <Sidebar />

      {/* Main content area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden relative z-10">
        <TopNavbar />
        <main
          className="flex-1 overflow-y-auto p-4 sm:p-5 lg:p-6 pb-24 lg:pb-6 scroll-smooth"
          id="main-content"
          aria-label="Main content"
        >
          {DEMO_MODE && (
            <div role="status" className="max-w-7xl mx-auto mb-5 rounded-2xl border border-teal-500/25 bg-teal-500/10 px-4 py-3 text-xs text-teal-800 dark:text-teal-200 backdrop-blur-md shadow-sm">
              <strong className="font-semibold">Local demo mode.</strong> Mood entries, profile, and optional check-in scores stay in this browser’s local storage, which is not encrypted. No account or MongoDB connection is used.
            </div>
          )}
          {children}
          <footer className="mt-8 pt-4 pb-2 text-center text-[11px] text-slate-500 dark:text-slate-500 font-medium">
            Made by Naitik, Shubhendu, and Mohit
          </footer>
        </main>
      </div>

      {/* Mobile/Tablet Bottom Navigation Dock */}
      <BottomNav />

      {/* Toast notifications */}
      <ToastNotification />
    </div>
  );
}
