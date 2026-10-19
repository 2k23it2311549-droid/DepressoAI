import { Shield, X } from 'lucide-react';
import { useState } from 'react';

interface PrivacyNoticeProps {
  compact?: boolean;
}

export function PrivacyNotice({ compact = false }: PrivacyNoticeProps) {
  const [dismissed, setDismissed] = useState(false);
  if (dismissed) return null;

  if (compact) {
    return (
      <div className="flex items-center gap-2 p-3 rounded-xl bg-violet-500/10 border border-violet-500/20">
        <Shield className="w-4 h-4 text-violet-400 shrink-0" />
        <p className="text-xs text-violet-300">
          <strong>Privacy:</strong> Face and text analysis run in your browser. Models download on first use; your image and text are not sent to the analysis server. Results are estimates, not diagnoses.
        </p>
      </div>
    );
  }

  return (
    <div className="relative p-4 rounded-xl bg-violet-500/10 border border-violet-500/20">
      <button
        onClick={() => setDismissed(true)}
        className="absolute top-3 right-3 text-slate-400 hover:text-white transition-colors"
        aria-label="Dismiss privacy notice"
      >
        <X className="w-4 h-4" />
      </button>
      <div className="flex items-start gap-3">
        <Shield className="w-5 h-5 text-violet-400 mt-0.5 shrink-0" />
        <div>
          <h4 className="text-sm font-semibold text-violet-300 mb-1">Privacy & Disclaimer</h4>
          <ul className="text-xs text-slate-400 space-y-1">
            <li>• Face expression labels use a FER2013-trained on-device model. Text emotion labels also come from an on-device model. Both are estimates.</li>
            <li>• Camera images and text are processed in your browser and are not sent to the analysis server.</li>
            <li>• Text entries are not saved unless you explicitly choose to save them.</li>
            <li>• This tool is not a medical device and cannot diagnose mental health conditions.</li>
            <li>• If you are in crisis, please contact a mental health professional immediately.</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
