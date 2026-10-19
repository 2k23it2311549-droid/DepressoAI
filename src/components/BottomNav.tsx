import { NavLink, useLocation } from 'react-router-dom';
import { LayoutDashboard, Mic, Camera, ClipboardCheck, Heart, Menu } from 'lucide-react';
import { useApp } from '../context/useApp';

interface BottomNavItem {
  path: string;
  label: string;
  icon: typeof LayoutDashboard;
}

const BOTTOM_NAV_ITEMS: BottomNavItem[] = [
  { path: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { path: '/voice-companion', label: 'Voice', icon: Mic },
  { path: '/face-analysis', label: 'Face', icon: Camera },
  { path: '/check-in', label: 'Check-In', icon: ClipboardCheck },
  { path: '/wellness', label: 'Wellness', icon: Heart },
];

export function BottomNav() {
  const location = useLocation();
  const { toggleSidebar } = useApp();

  return (
    <nav
      className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-slate-950/85 dark:bg-slate-950/90 backdrop-blur-2xl border-t border-[var(--border-subtle)] px-2 py-1.5 flex items-center justify-around shadow-2xl safe-area-bottom select-none transition-all duration-300"
      aria-label="Mobile quick navigation"
    >
      {BOTTOM_NAV_ITEMS.map(({ path, label, icon: Icon }) => {
        const isActive = location.pathname === path;
        return (
          <NavLink
            key={path}
            to={path}
            className={`
              flex flex-col items-center justify-center py-1 px-2.5 rounded-xl min-w-[56px]
              transition-all duration-200 active:scale-90 touch-press relative
              ${isActive
                ? 'text-violet-600 dark:text-violet-300 font-semibold'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }
            `}
            aria-current={isActive ? 'page' : undefined}
          >
            {isActive && (
              <span className="absolute -top-1.5 w-6 h-1 rounded-full bg-gradient-to-r from-violet-500 to-teal-400 shadow-sm shadow-violet-500/50 animate-pulse" />
            )}
            <div className={`p-1 rounded-lg transition-colors ${isActive ? 'bg-violet-500/15' : 'bg-transparent'}`}>
              <Icon className="w-5 h-5 transition-transform duration-200" />
            </div>
            <span className="text-[10px] mt-0.5 tracking-tight font-medium">{label}</span>
          </NavLink>
        );
      })}

      {/* More / Menu Drawer Button */}
      <button
        onClick={toggleSidebar}
        className="flex flex-col items-center justify-center py-1 px-2.5 rounded-xl min-w-[56px] text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-all active:scale-90 touch-press"
        aria-label="Open full menu"
      >
        <div className="p-1 rounded-lg">
          <Menu className="w-5 h-5" />
        </div>
        <span className="text-[10px] mt-0.5 tracking-tight font-medium">More</span>
      </button>
    </nav>
  );
}
