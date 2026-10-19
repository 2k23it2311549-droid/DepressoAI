import { CheckCircle, XCircle, AlertTriangle, Info, X } from 'lucide-react';
import { useApp } from '../context/useApp';
import type { Toast } from '../types';

const ICONS = {
  success: CheckCircle,
  error: XCircle,
  warning: AlertTriangle,
  info: Info,
};

const COLORS = {
  success: 'border-emerald-500/50 bg-emerald-500/10 text-emerald-400',
  error: 'border-red-500/50 bg-red-500/10 text-red-400',
  warning: 'border-yellow-500/50 bg-yellow-500/10 text-yellow-400',
  info: 'border-violet-500/50 bg-violet-500/10 text-violet-400',
};

function ToastItem({ toast }: { toast: Toast }) {
  const { removeToast } = useApp();
  const Icon = ICONS[toast.type];

  return (
    <div
      className={`flex items-start gap-3 p-4 rounded-xl border glass animate-fade-in-up shadow-lg min-w-72 max-w-sm ${COLORS[toast.type]}`}
      role="alert"
      aria-live="polite"
    >
      <Icon className="w-5 h-5 mt-0.5 shrink-0" />
      <p className="text-sm flex-1 text-white/90">{toast.message}</p>
      <button
        onClick={() => removeToast(toast.id)}
        className="ml-auto text-white/50 hover:text-white/90 transition-colors"
        aria-label="Dismiss notification"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}

export function ToastNotification() {
  const { toasts } = useApp();
  if (!toasts.length) return null;
  return (
    <div className="fixed bottom-6 right-6 z-50 flex flex-col gap-2" aria-label="Notifications">
      {toasts.map(t => <ToastItem key={t.id} toast={t} />)}
    </div>
  );
}
