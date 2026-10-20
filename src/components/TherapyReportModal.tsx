import React, { useState, useEffect, useMemo } from 'react';
import {
  FileText,
  Printer,
  Download,
  Copy,
  Check,
  X,
  HeartPulse,
  Activity,
  PhoneCall,
  Calendar,
} from 'lucide-react';
import { useMoodHistory } from '../hooks/useMoodHistory';
import { useApp } from '../context/useApp';
import { getScreenings, type ScreeningRecord } from '../services/api';
import type { EmotionLabel } from '../types';

interface TherapyReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialDateRange?: '7days' | '14days' | '30days' | 'all';
}

function getPhq4Band(score: number) {
  if (score <= 2) {
    return {
      label: 'Minimal',
      badgeClass: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
      printBadgeClass: 'border-emerald-600 text-emerald-800 bg-emerald-50',
      description: 'Scores in the 0–2 band indicate minimal psychological distress consistent with non-clinical baselines.',
    };
  }
  if (score <= 5) {
    return {
      label: 'Mild',
      badgeClass: 'bg-teal-500/15 text-teal-400 border-teal-500/30',
      printBadgeClass: 'border-teal-600 text-teal-800 bg-teal-50',
      description: 'Scores in the 3–5 band suggest mild distress. Early supportive routines and monitoring are advised.',
    };
  }
  if (score <= 8) {
    return {
      label: 'Moderate',
      badgeClass: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
      printBadgeClass: 'border-amber-600 text-amber-800 bg-amber-50',
      description: 'Scores in the 6–8 band denote moderate distress. A collaborative discussion with a licensed provider is encouraged.',
    };
  }
  return {
    label: 'Severe',
    badgeClass: 'bg-rose-500/15 text-rose-400 border-rose-500/30',
    printBadgeClass: 'border-rose-600 text-rose-800 bg-rose-50',
    description: 'Scores in the 9–12 band denote elevated symptom severity. A comprehensive clinical evaluation is strongly recommended.',
  };
}

const EMOTION_COLOR_MAP: Record<EmotionLabel, string> = {
  happy: 'bg-amber-400',
  calm: 'bg-emerald-400',
  anxious: 'bg-violet-400',
  sad: 'bg-blue-400',
  angry: 'bg-rose-500',
  neutral: 'bg-slate-400',
  fearful: 'bg-indigo-400',
  surprised: 'bg-yellow-400',
  disgusted: 'bg-emerald-600',
  excited: 'bg-pink-400',
};

export const TherapyReportModal: React.FC<TherapyReportModalProps> = ({
  isOpen,
  onClose,
  initialDateRange = '30days',
}) => {
  const { entries } = useMoodHistory();
  const { profileName, addToast } = useApp();

  const [dateRange, setDateRange] = useState<'7days' | '14days' | '30days' | 'all'>(initialDateRange);
  const [redactName, setRedactName] = useState(false);
  const [screenings, setScreenings] = useState<ScreeningRecord[]>([]);
  const [copied, setCopied] = useState(false);
  const [generatedDate] = useState(() => new Date());

  // Load latest screening assessments
  useEffect(() => {
    let active = true;
    if (isOpen) {
      getScreenings()
        .then((records) => {
          if (active) setScreenings(records || []);
        })
        .catch(() => {
          if (active) setScreenings([]);
        });
    }
    return () => {
      active = false;
    };
  }, [isOpen]);

  // Date window computation
  const startDate = useMemo(() => {
    if (dateRange === 'all') return null;
    const d = new Date(generatedDate.getTime());
    const days = dateRange === '7days' ? 7 : dateRange === '14days' ? 14 : 30;
    d.setDate(d.getDate() - days);
    d.setHours(0, 0, 0, 0);
    return d;
  }, [dateRange, generatedDate]);

  // Filtered mood entries
  const filteredEntries = useMemo(() => {
    if (!startDate) return entries;
    return entries.filter((e) => {
      const entryTime = new Date(e.timestamp || e.date).getTime();
      return entryTime >= startDate.getTime();
    });
  }, [entries, startDate]);

  // Filtered screenings
  const filteredScreenings = useMemo(() => {
    if (!startDate) return screenings;
    return screenings.filter((s) => {
      const screeningTime = new Date(s.timestamp).getTime();
      return screeningTime >= startDate.getTime();
    });
  }, [screenings, startDate]);

  // Latest screening in the window
  const latestScreening = filteredScreenings[0] || screenings[0] || null;

  // Emotion frequency & metrics calculation
  const metrics = useMemo(() => {
    const total = filteredEntries.length;
    if (total === 0) {
      return {
        total: 0,
        avgIntensity: 0,
        distribution: [] as { emotion: EmotionLabel; count: number; pct: number }[],
        modalities: { face: 0, voice: 0, text: 0, manual: 0 },
        allTags: [] as string[],
      };
    }

    let sumIntensity = 0;
    const counts: Partial<Record<EmotionLabel, number>> = {};
    const modCounts = { face: 0, voice: 0, text: 0, manual: 0 };
    const tagSet = new Set<string>();

    for (const e of filteredEntries) {
      sumIntensity += e.intensity || 3;
      counts[e.mood] = (counts[e.mood] || 0) + 1;
      const mod = e.source || 'manual';
      if (mod in modCounts) {
        modCounts[mod as keyof typeof modCounts] += 1;
      } else {
        modCounts.manual += 1;
      }
      e.tags?.forEach((t) => tagSet.add(t));
    }

    const distribution = Object.entries(counts)
      .map(([emotion, count]) => ({
        emotion: emotion as EmotionLabel,
        count,
        pct: Math.round((count / total) * 100),
      }))
      .sort((a, b) => b.count - a.count);

    return {
      total,
      avgIntensity: Number((sumIntensity / total).toFixed(1)),
      distribution,
      modalities: {
        face: Math.round((modCounts.face / total) * 100),
        voice: Math.round((modCounts.voice / total) * 100),
        text: Math.round((modCounts.text / total) * 100),
        manual: Math.round((modCounts.manual / total) * 100),
      },
      allTags: Array.from(tagSet),
    };
  }, [filteredEntries]);

  // Client display label
  const clientIdentifier = useMemo(() => {
    if (redactName) {
      const hash = Math.abs(
        (profileName || 'user').split('').reduce((acc: number, char: string) => (acc << 5) - acc + char.charCodeAt(0), 0)
      )
        .toString(16)
        .toUpperCase()
        .slice(0, 6);
      return `ANON-CLIENT-${hash}`;
    }
    return profileName || 'DepressoAI Client';
  }, [redactName, profileName]);

  // Report Period text
  const reportPeriodLabel = useMemo(() => {
    if (!startDate) return 'All Available Records';
    const startStr = startDate.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
    const endStr = generatedDate.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
    return `${startStr} – ${endStr}`;
  }, [startDate, generatedDate]);

  // Print handler
  const handlePrint = () => {
    window.print();
  };

  // Copy clinical summary plain text
  const handleCopyText = async () => {
    const lines = [
      '============================================================',
      'DEPRESSOAI — CLINICAL COMPANION SUMMARY REPORT',
      '============================================================',
      `Client Identifier : ${clientIdentifier}`,
      `Reporting Period  : ${reportPeriodLabel}`,
      `Generated Date    : ${generatedDate.toLocaleString()}`,
      `Confidentiality   : Personal Health Record for Clinical Consultation`,
      '',
      '--- 1. STANDARDIZED CLINICAL SCREENING (PHQ-4) ---',
      latestScreening
        ? [
            `Latest Assessment Total : ${latestScreening.total} / 12 (${getPhq4Band(latestScreening.total).label})`,
            `  • GAD-2 Anxiety Subscale : ${latestScreening.anxiety} / 6`,
            `  • PHQ-2 Mood Subscale    : ${latestScreening.mood} / 6`,
            `Interpretation: ${getPhq4Band(latestScreening.total).description}`,
            (latestScreening.anxiety >= 3 || latestScreening.mood >= 3)
              ? '  * NOTE: Subscale score >= 3 indicates clinically elevated symptom distress.'
              : '',
          ].filter(Boolean).join('\n')
        : 'No formal PHQ-4 screening records logged during this timeframe.',
      '',
      '--- 2. AFFECTIVE METRICS & EMOTION DISTRIBUTION ---',
      `Total Logged Check-ins : ${metrics.total}`,
      `Average Mood Intensity : ${metrics.avgIntensity} / 5.0`,
      'Dominant Affect Distribution:',
      ...metrics.distribution.map((d) => `  • ${d.emotion.padEnd(10)}: ${d.count} entries (${d.pct}%)`),
      `Modality Breakdown     : Face ${metrics.modalities.face}%, Voice ${metrics.modalities.voice}%, Text ${metrics.modalities.text}%, Manual ${metrics.modalities.manual}%`,
      metrics.allTags.length > 0 ? `Reported Context Tags  : ${metrics.allTags.join(', ')}` : '',
      '',
      '--- 3. RECENT JOURNAL & SYMPTOM LOG ---',
      ...filteredEntries.slice(0, 10).map((e) => {
        const dateStr = new Date(e.timestamp || e.date).toLocaleDateString();
        const noteStr = e.notes ? ` — "${e.notes}"` : '';
        const tagStr = e.tags?.length ? ` [Tags: ${e.tags.join(', ')}]` : '';
        return `• ${dateStr} [${e.source || 'manual'}]: ${e.mood.toUpperCase()} (Intensity ${e.intensity}/5)${noteStr}${tagStr}`;
      }),
      '',
      '--- 4. EMERGENCY CRISIS RESOURCES ---',
      '• US / Canada: Call/Text 988 (Suicide & Crisis Lifeline 24/7) | Text HOME to 741741',
      '• United Kingdom: Call 111 (NHS Mental Health) | Call 116 123 (Samaritans)',
      '• Europe: Call 112 (Universal Emergency)',
      '• India: Call 14416 (Tele-MANAS) | +91 9999 666 555 (Vandrevala Foundation)',
      '• Global Helpline Directory: https://findahelpline.com',
      '',
      '--- 5. NOTICE & DISCLAIMER ---',
      'This summary report is compiled from client self-monitoring check-ins and on-device affective observation in DepressoAI.',
      'It is designed to facilitate collaborative discussions with a licensed health professional and does not constitute a diagnostic psychiatric assessment.',
    ];

    try {
      await navigator.clipboard.writeText(lines.filter((l) => l !== null && l !== undefined).join('\n'));
      setCopied(true);
      addToast('Therapy summary copied to clipboard!', 'success');
      setTimeout(() => setCopied(false), 2500);
    } catch {
      addToast('Could not copy to clipboard. Local browser permission denied.', 'error');
    }
  };

  // Export JSON handler
  const handleExportJson = () => {
    const reportData = {
      title: 'DepressoAI Clinical Companion Summary Report',
      clientIdentifier,
      generatedAt: generatedDate.toISOString(),
      reportPeriod: reportPeriodLabel,
      screening: latestScreening,
      allScreenings: filteredScreenings,
      metrics,
      entries: filteredEntries,
      disclaimer:
        'This summary report is compiled for client self-monitoring and clinical collaboration. It does not replace professional diagnosis.',
    };

    const blob = new Blob([JSON.stringify(reportData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `depressoai-clinical-summary-${generatedDate.toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
    addToast('Clinical summary JSON downloaded!', 'success');
  };

  if (!isOpen) return null;

  const band = latestScreening ? getPhq4Band(latestScreening.total) : null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="therapy-report-title"
      className="therapy-report-modal-overlay fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 md:p-6 bg-slate-950/85 backdrop-blur-md overflow-y-auto"
    >
      <div className="therapy-report-modal-content w-full max-w-4xl bg-slate-900 border border-slate-700/80 rounded-3xl shadow-2xl overflow-hidden flex flex-col my-auto max-h-[92vh]">
        {/* Header Bar - Hidden in Print */}
        <div className="no-print flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-slate-950/70">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-teal-500 to-emerald-600 flex items-center justify-center shadow-lg shadow-teal-500/20">
              <FileText className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 id="therapy-report-title" className="text-base sm:text-lg font-bold text-white tracking-tight flex items-center gap-2">
                Therapy Companion Summary Report
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-teal-500/15 text-teal-300 border border-teal-500/30 font-semibold uppercase tracking-wider">
                  Print-Ready PDF
                </span>
              </h2>
              <p className="text-xs text-slate-400">
                Objective, confidential health summary designed for counseling & therapy appointments.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Toolbar & Controls - Hidden in Print */}
        <div className="no-print p-4 sm:px-6 bg-slate-900/90 border-b border-slate-800/80 flex flex-wrap items-center justify-between gap-3 text-xs">
          {/* Date range filter */}
          <div className="flex items-center gap-1.5 bg-slate-950/80 p-1 rounded-xl border border-slate-800">
            <span className="text-slate-400 px-2 font-medium">Range:</span>
            {(['7days', '14days', '30days', 'all'] as const).map((r) => (
              <button
                key={r}
                onClick={() => setDateRange(r)}
                className={`px-2.5 py-1 rounded-lg font-semibold transition-all cursor-pointer ${
                  dateRange === r
                    ? 'bg-teal-500 text-slate-950 shadow-sm'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800'
                }`}
              >
                {r === '7days' ? '7 Days' : r === '14days' ? '14 Days' : r === '30days' ? '30 Days' : 'All'}
              </button>
            ))}
          </div>

          {/* Privacy Option */}
          <label className="flex items-center gap-2 text-slate-300 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={redactName}
              onChange={(e) => setRedactName(e.target.checked)}
              className="rounded border-slate-700 bg-slate-950 text-teal-500 focus:ring-0 cursor-pointer w-4 h-4"
            />
            <span>Redact Client Name (Anonymous Mode)</span>
          </label>

          {/* Action Buttons */}
          <div className="flex items-center gap-2">
            <button
              onClick={handleCopyText}
              className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 flex items-center gap-1.5 transition-all cursor-pointer"
              title="Copy plain-text summary"
            >
              {copied ? <Check className="w-4 h-4 text-teal-400" /> : <Copy className="w-4 h-4" />}
              <span>{copied ? 'Copied!' : 'Copy Text'}</span>
            </button>

            <button
              onClick={handleExportJson}
              className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 flex items-center gap-1.5 transition-all cursor-pointer"
              title="Download structured JSON"
            >
              <Download className="w-4 h-4" />
              <span>JSON</span>
            </button>

            <button
              onClick={handlePrint}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-teal-500 to-emerald-600 hover:from-teal-400 hover:to-emerald-500 text-slate-950 font-bold flex items-center gap-2 shadow-lg shadow-teal-500/25 transition-all cursor-pointer touch-press"
            >
              <Printer className="w-4 h-4" />
              <span>Print / Save PDF</span>
            </button>
          </div>
        </div>

        {/* Scrollable Printable Report Container */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-8 bg-slate-950/40">
          <div
            id="therapy-report-print-area"
            className="therapy-printable-document max-w-3xl mx-auto bg-white text-slate-900 rounded-2xl shadow-xl p-6 sm:p-10 border border-slate-200 font-sans space-y-6"
          >
            {/* Header Document Banner */}
            <div className="border-b-2 border-slate-900 pb-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <div className="w-6 h-6 rounded-lg bg-teal-700 flex items-center justify-center text-white">
                    <HeartPulse className="w-3.5 h-3.5" />
                  </div>
                  <span className="font-extrabold text-base tracking-tight text-slate-900">
                    DepressoAI
                  </span>
                  <span className="text-xs text-slate-500 font-medium tracking-wide uppercase">
                    | Clinical Self-Monitoring Summary
                  </span>
                </div>
                <h1 className="text-xl sm:text-2xl font-black text-slate-950 tracking-tight">
                  Therapy &amp; Consultation Summary Report
                </h1>
                <p className="text-xs text-slate-600 mt-1 max-w-md">
                  Confidential patient self-monitoring record documenting affective trends, PHQ-4 screener scores, and context journals.
                </p>
              </div>

              <div className="text-left sm:text-right text-xs space-y-1 text-slate-600 border-t sm:border-t-0 pt-2 sm:pt-0 border-slate-200">
                <p>
                  <strong className="text-slate-900">Client:</strong> {clientIdentifier}
                </p>
                <p>
                  <strong className="text-slate-900">Period:</strong> {reportPeriodLabel}
                </p>
                <p>
                  <strong className="text-slate-900">Generated:</strong>{' '}
                  {generatedDate.toLocaleDateString(undefined, {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                  })}{' '}
                  {generatedDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </p>
                <p className="font-mono text-[10px] text-slate-400">
                  REF: DEP-{generatedDate.getTime().toString(36).toUpperCase()}
                </p>
              </div>
            </div>

            {/* Section 1: Standardized Clinical Screening (PHQ-4) */}
            <div className="print-avoid-break bg-slate-50 rounded-xl p-5 border border-slate-200 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-200/80 pb-2">
                <div className="flex items-center gap-2">
                  <Activity className="w-4 h-4 text-teal-700" />
                  <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wide">
                    1. Standardized Clinical Screener (PHQ-4)
                  </h2>
                </div>
                {latestScreening && (
                  <span className="text-[11px] text-slate-500 font-medium">
                    Screened: {new Date(latestScreening.timestamp).toLocaleDateString()}
                  </span>
                )}
              </div>

              {latestScreening ? (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {/* Total Score */}
                    <div className="p-3.5 rounded-lg bg-white border border-slate-200 flex flex-col justify-between">
                      <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                        Total PHQ-4 Score
                      </span>
                      <div className="flex items-baseline gap-2 mt-1">
                        <span className="text-2xl font-black text-slate-900">
                          {latestScreening.total}
                        </span>
                        <span className="text-xs text-slate-400 font-medium">/ 12</span>
                      </div>
                      <span className={`inline-block mt-2 px-2 py-0.5 rounded text-[11px] font-bold border text-center ${band?.printBadgeClass}`}>
                        {band?.label} Distress
                      </span>
                    </div>

                    {/* GAD-2 Anxiety Subscale */}
                    <div className="p-3.5 rounded-lg bg-white border border-slate-200 flex flex-col justify-between">
                      <div>
                        <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
                          GAD-2 Anxiety Subscale
                        </span>
                        <span className="text-[10px] text-slate-400">Nervousness &amp; worry</span>
                      </div>
                      <div className="flex items-baseline gap-2 mt-1">
                        <span className="text-2xl font-black text-slate-900">
                          {latestScreening.anxiety}
                        </span>
                        <span className="text-xs text-slate-400 font-medium">/ 6</span>
                      </div>
                      <span className={`inline-block mt-2 px-2 py-0.5 rounded text-[10px] font-bold text-center border ${
                        latestScreening.anxiety >= 3
                          ? 'border-rose-400 text-rose-800 bg-rose-50'
                          : 'border-slate-200 text-slate-700 bg-slate-50'
                      }`}>
                        {latestScreening.anxiety >= 3 ? 'Elevated (>=3)' : 'Below Threshold (<3)'}
                      </span>
                    </div>

                    {/* PHQ-2 Mood Subscale */}
                    <div className="p-3.5 rounded-lg bg-white border border-slate-200 flex flex-col justify-between">
                      <div>
                        <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
                          PHQ-2 Mood Subscale
                        </span>
                        <span className="text-[10px] text-slate-400">Interest &amp; feeling down</span>
                      </div>
                      <div className="flex items-baseline gap-2 mt-1">
                        <span className="text-2xl font-black text-slate-900">
                          {latestScreening.mood}
                        </span>
                        <span className="text-xs text-slate-400 font-medium">/ 6</span>
                      </div>
                      <span className={`inline-block mt-2 px-2 py-0.5 rounded text-[10px] font-bold text-center border ${
                        latestScreening.mood >= 3
                          ? 'border-rose-400 text-rose-800 bg-rose-50'
                          : 'border-slate-200 text-slate-700 bg-slate-50'
                      }`}>
                        {latestScreening.mood >= 3 ? 'Elevated (>=3)' : 'Below Threshold (<3)'}
                      </span>
                    </div>
                  </div>

                  {/* Standard Clinical Guidance */}
                  <div className="p-3 rounded-lg bg-white border border-slate-200 text-xs text-slate-700 space-y-1">
                    <p className="font-semibold text-slate-900">
                      Standard Scoring Reference:
                    </p>
                    <p className="text-[11px] text-slate-600 leading-relaxed">
                      • <strong>0–2:</strong> Minimal &bull; <strong>3–5:</strong> Mild &bull; <strong>6–8:</strong> Moderate &bull; <strong>9–12:</strong> Severe.
                    </p>
                    <p className="text-[11px] text-slate-600 leading-relaxed">
                      • <strong>Subscale Marker:</strong> A score of <strong>3 or higher</strong> on either subscale indicates elevated distress commonly utilized in clinical triage as a criterion for formal clinical evaluation.
                    </p>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-slate-500 italic py-2">
                  No PHQ-4 screener records logged during this timeframe. Check in on the Check-in page to populate standardized screening data.
                </p>
              )}
            </div>

            {/* Section 2: Affective Trends & Emotion Distribution */}
            <div className="print-avoid-break bg-slate-50 rounded-xl p-5 border border-slate-200 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-200/80 pb-2">
                <div className="flex items-center gap-2">
                  <HeartPulse className="w-4 h-4 text-indigo-700" />
                  <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wide">
                    2. Affective Metrics &amp; Emotion Distribution
                  </h2>
                </div>
                <span className="text-[11px] text-slate-500 font-medium">
                  {metrics.total} Check-in(s) Recorded
                </span>
              </div>

              {metrics.total > 0 ? (
                <div className="space-y-4">
                  {/* Top Stats */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center text-xs">
                    <div className="p-2.5 rounded-lg bg-white border border-slate-200">
                      <span className="text-[10px] text-slate-500 uppercase block">Total Logs</span>
                      <strong className="text-lg text-slate-900">{metrics.total}</strong>
                    </div>
                    <div className="p-2.5 rounded-lg bg-white border border-slate-200">
                      <span className="text-[10px] text-slate-500 uppercase block">Avg. Intensity</span>
                      <strong className="text-lg text-slate-900">{metrics.avgIntensity} / 5</strong>
                    </div>
                    <div className="p-2.5 rounded-lg bg-white border border-slate-200">
                      <span className="text-[10px] text-slate-500 uppercase block">Primary Emotion</span>
                      <strong className="text-lg text-teal-700 capitalize">
                        {metrics.distribution[0]?.emotion || 'N/A'}
                      </strong>
                    </div>
                    <div className="p-2.5 rounded-lg bg-white border border-slate-200">
                      <span className="text-[10px] text-slate-500 uppercase block">Primary Modality</span>
                      <strong className="text-lg text-indigo-700 capitalize">
                        {metrics.modalities.face >= metrics.modalities.text ? 'Face / Voice' : 'Text Journal'}
                      </strong>
                    </div>
                  </div>

                  {/* Emotion Breakdown Bars */}
                  <div>
                    <h3 className="text-xs font-bold text-slate-800 mb-2">
                      Emotion Distribution (%)
                    </h3>
                    <div className="space-y-1.5">
                      {metrics.distribution.map((item) => (
                        <div key={item.emotion} className="flex items-center gap-2 text-xs">
                          <span className="w-18 capitalize font-medium text-slate-700 text-[11px]">
                            {item.emotion}
                          </span>
                          <div className="flex-1 h-3.5 bg-slate-200 rounded-full overflow-hidden">
                            <div
                              className={`h-full ${EMOTION_COLOR_MAP[item.emotion] || 'bg-teal-500'}`}
                              style={{ width: `${item.pct}%` }}
                            />
                          </div>
                          <span className="w-16 text-right font-mono text-[11px] text-slate-600">
                            {item.count} ({item.pct}%)
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Modality Mix */}
                  <div className="p-3 bg-white rounded-lg border border-slate-200 text-xs text-slate-700 flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-slate-800 text-[11px]">
                      Observation Source Mix:
                    </span>
                    <div className="flex items-center gap-3 text-[11px] text-slate-600">
                      <span>Face Vision: <strong>{metrics.modalities.face}%</strong></span>
                      <span>Voice Audio: <strong>{metrics.modalities.voice}%</strong></span>
                      <span>Text Journal: <strong>{metrics.modalities.text}%</strong></span>
                      <span>Manual Slider: <strong>{metrics.modalities.manual}%</strong></span>
                    </div>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-slate-500 italic py-2">
                  No mood entries found within this timeframe.
                </p>
              )}
            </div>

            {/* Section 3: Chronological Symptom & Coping Journal */}
            <div className="print-avoid-break bg-slate-50 rounded-xl p-5 border border-slate-200 space-y-3">
              <div className="flex items-center justify-between border-b border-slate-200/80 pb-2">
                <div className="flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-violet-700" />
                  <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wide">
                    3. Chronological Symptom &amp; Coping Journal
                  </h2>
                </div>
                <span className="text-[11px] text-slate-500">
                  Showing latest {Math.min(filteredEntries.length, 12)} records
                </span>
              </div>

              {filteredEntries.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-slate-300 text-[10px] text-slate-600 uppercase font-bold tracking-wider">
                        <th className="py-2 px-2">Date</th>
                        <th className="py-2 px-2">Source</th>
                        <th className="py-2 px-2">Affect &amp; Lvl</th>
                        <th className="py-2 px-2">Client Notes / Context</th>
                        <th className="py-2 px-2">Tags / Coping</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 text-slate-700">
                      {filteredEntries.slice(0, 12).map((entry) => {
                        const entryDate = new Date(entry.timestamp || entry.date);
                        return (
                          <tr key={entry.id} className="hover:bg-slate-100/60 transition-colors">
                            <td className="py-2 px-2 font-mono text-[11px] whitespace-nowrap text-slate-600">
                              {entryDate.toLocaleDateString(undefined, { month: '2-digit', day: '2-digit' })}
                            </td>
                            <td className="py-2 px-2 capitalize text-[11px] text-slate-600">
                              {entry.source || 'manual'}
                            </td>
                            <td className="py-2 px-2 whitespace-nowrap">
                              <span className="font-bold capitalize text-slate-900">
                                {entry.mood}
                              </span>{' '}
                              <span className="text-slate-400 font-mono text-[10px]">
                                ({entry.intensity}/5)
                              </span>
                            </td>
                            <td className="py-2 px-2 max-w-xs text-[11px] italic text-slate-800 truncate">
                              {entry.notes ? `"${entry.notes}"` : '—'}
                            </td>
                            <td className="py-2 px-2 text-[10px] text-slate-500">
                              {entry.tags?.length ? entry.tags.join(', ') : '—'}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="text-xs text-slate-500 italic py-2">
                  No chronological entries found.
                </p>
              )}
            </div>

            {/* Section 4: Safety & Crisis Support Protocol */}
            <div className="print-avoid-break rounded-xl p-4 border-2 border-slate-900 bg-white space-y-2">
              <div className="flex items-center gap-2 text-slate-900">
                <PhoneCall className="w-4 h-4 text-rose-600" />
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-900">
                  4. Crisis &amp; Urgent Support Contacts (24/7 Free &amp; Confidential)
                </h2>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] text-slate-700 pt-1">
                <div className="p-2 rounded bg-slate-50 border border-slate-200">
                  <strong>United States &amp; Canada:</strong>
                  <p className="text-slate-600 mt-0.5">
                    Call or text <strong>988</strong> (Suicide &amp; Crisis Lifeline) &bull; Text <strong>HOME to 741741</strong>
                  </p>
                </div>
                <div className="p-2 rounded bg-slate-50 border border-slate-200">
                  <strong>United Kingdom:</strong>
                  <p className="text-slate-600 mt-0.5">
                    Call <strong>111</strong> (NHS Mental Health Services) &bull; Call <strong>116 123</strong> (Samaritans)
                  </p>
                </div>
                <div className="p-2 rounded bg-slate-50 border border-slate-200">
                  <strong>Europe:</strong>
                  <p className="text-slate-600 mt-0.5">
                    Call <strong>112</strong> (European Emergency Services)
                  </p>
                </div>
                <div className="p-2 rounded bg-slate-50 border border-slate-200">
                  <strong>India &amp; Global Directory:</strong>
                  <p className="text-slate-600 mt-0.5">
                    Tele-MANAS: <strong>14416</strong> &bull; Vandrevala: <strong>+91 9999 666 555</strong> &bull; <strong>findahelpline.com</strong>
                  </p>
                </div>
              </div>
            </div>

            {/* Section 5: Clinical Notice & Signature Block */}
            <div className="print-avoid-break pt-4 border-t border-slate-300 text-xs text-slate-600 space-y-4">
              <p className="text-[10px] leading-relaxed italic text-slate-500">
                <strong>Notice to Healthcare Providers:</strong> This summary document is an educational, self-monitoring companion report compiled with DepressoAI. On-device facial, acoustic, and text emotional models are provided exclusively for self-reflection and personal tracking. They do not constitute formal psychometric testing, clinical diagnosis, or medical treatment plans.
              </p>

              <div className="grid grid-cols-2 gap-8 pt-4">
                <div className="border-t border-slate-400 pt-1 text-[11px] text-slate-700">
                  <p className="font-semibold">Client Signature (Optional):</p>
                  <p className="text-[10px] text-slate-400">Date: ________________________</p>
                </div>
                <div className="border-t border-slate-400 pt-1 text-[11px] text-slate-700">
                  <p className="font-semibold">Clinician / Counselor Review:</p>
                  <p className="text-[10px] text-slate-400">Date: ________________________</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
