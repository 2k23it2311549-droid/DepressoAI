import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Clock, LogOut, RotateCcw, Save, ShieldCheck, Trash2, FileText } from 'lucide-react';
import { TherapyReportModal } from '../components/TherapyReportModal';
import {
  authenticate,
  DEMO_MODE,
  deleteAllScreenings,
  deleteScreening,
  getCurrentUser,
  getScreenings,
  saveScreening,
  signOut,
  type AppUser,
  type ScreeningRecord,
} from '../services/api';

const QUESTIONS = [
  {
    id: 'nervous',
    text: 'Feeling nervous, anxious, or on edge',
    group: 'Anxiety',
  },
  {
    id: 'worry',
    text: 'Not being able to stop or control worrying',
    group: 'Anxiety',
  },
  {
    id: 'interest',
    text: 'Little interest or pleasure in doing things',
    group: 'Mood',
  },
  {
    id: 'down',
    text: 'Feeling down, depressed, or hopeless',
    group: 'Mood',
  },
] as const;

const OPTIONS = [
  { label: 'Not at all', value: 0 },
  { label: 'Several days', value: 1 },
  { label: 'More than half the days', value: 2 },
  { label: 'Nearly every day', value: 3 },
] as const;

type Answers = Record<(typeof QUESTIONS)[number]['id'], number | null>;
const EMPTY_ANSWERS: Answers = { interest: null, down: null, nervous: null, worry: null };

function resultBand(score: number) {
  if (score <= 2) return { label: 'Minimal', tone: 'text-emerald-300' };
  if (score <= 5) return { label: 'Mild', tone: 'text-teal-300' };
  if (score <= 8) return { label: 'Moderate', tone: 'text-amber-300' };
  return { label: 'Severe', tone: 'text-rose-300' };
}

export function CheckIn() {
  const [answers, setAnswers] = useState<Answers>(EMPTY_ANSWERS);
  const [complete, setComplete] = useState(false);
  const [user, setUser] = useState<AppUser | null>(null);
  const [showReportModal, setShowReportModal] = useState(false);
  const [history, setHistory] = useState<ScreeningRecord[]>([]);
  const [saved, setSaved] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('register');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authLoading, setAuthLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [historyLoading, setHistoryLoading] = useState(false);
  const answeredCount = Object.values(answers).filter((value) => value !== null).length;
  const total = Object.values(answers).reduce<number>((sum, value) => sum + (value ?? 0), 0);
  const moodScore = (answers.interest ?? 0) + (answers.down ?? 0);
  const anxietyScore = (answers.nervous ?? 0) + (answers.worry ?? 0);

  useEffect(() => {
    let active = true;
    getCurrentUser()
      .then(async (currentUser) => {
        if (!active) return;
        setUser(currentUser);
        if (currentUser) {
          setHistoryLoading(true);
          const records = await getScreenings();
          if (active) setHistory(records);
        }
      })
      .catch((requestError: unknown) => {
        if (active) setError(requestError instanceof Error ? requestError.message : 'The account service is unavailable.');
      })
      .finally(() => {
        if (active) {
          setAuthLoading(false);
          setHistoryLoading(false);
        }
      });
    return () => { active = false; };
  }, []);

  const handleAuthenticate = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      const result = await authenticate(email, password, authMode);
      setUser(result.user);
      setPassword('');
      setHistoryLoading(true);
      setHistory(await getScreenings());
    } catch (requestError) {
      const msg = requestError instanceof Error ? requestError.message : 'Account request failed.';
      if (msg.includes('API is unavailable') || msg.includes('Failed to fetch')) {
        setError('The cloud backend is offline. Check-ins are saved locally on this device in private demo mode.');
      } else {
        setError(msg);
      }
    } finally {
      setBusy(false);
      setHistoryLoading(false);
    }
  };

  const handleSave = async () => {
    setError('');
    setBusy(true);
    try {
      const record = await saveScreening(total, moodScore, anxietyScore);
      setHistory((previous) => [record, ...previous]);
      setSaved(true);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Could not save this check-in.');
    } finally {
      setBusy(false);
    }
  };

  const startAgain = () => {
    setAnswers(EMPTY_ANSWERS);
    setComplete(false);
    setSaved(false);
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6 animate-fade-in-up">
      <Link to="/dashboard" className="inline-flex items-center gap-2 text-sm text-slate-400 hover:text-white">
        <ArrowLeft className="w-4 h-4" /> Back to dashboard
      </Link>

      <header>
        <span className="text-xs font-semibold uppercase tracking-wide text-violet-300">Private self-check-in</span>
        <h1 className="mt-2 text-3xl font-extrabold text-white">How have you been feeling?</h1>
        <p className="mt-2 text-sm text-slate-400">Over the last 2 weeks, how often have you been bothered by the following?</p>
      </header>

      <div className="rounded-2xl border border-violet-400/20 bg-violet-500/5 p-4 text-sm leading-relaxed text-slate-300">
        This short self-report check-in uses the PHQ-4, a screening questionnaire about anxiety and low-mood symptoms. It is not a diagnosis and does not cover every aspect of mental health.
      </div>

      {!complete ? (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (answeredCount === QUESTIONS.length) setComplete(true);
          }}
          className="space-y-4"
        >
          {QUESTIONS.map((question, index) => (
            <fieldset key={question.id} className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
              <legend className="sr-only">Question {index + 1}</legend>
              <div className="flex items-start justify-between gap-3">
                <span className="text-xs text-slate-500">{index + 1} of {QUESTIONS.length} · {question.group}</span>
                <span className="text-xs text-slate-500">{answeredCount}/{QUESTIONS.length} answered</span>
              </div>
              <p className="mt-2 font-semibold text-white">{question.text}</p>
              <div className="mt-4 grid gap-2 sm:grid-cols-2">
                {OPTIONS.map((option) => (
                  <label key={option.value} className={`flex cursor-pointer items-center gap-3 rounded-xl border px-3 py-3 text-sm transition-all touch-press active:scale-[0.98] ${answers[question.id] === option.value ? 'border-violet-400 bg-violet-500/15 text-white shadow-sm shadow-violet-500/20 font-medium' : 'border-slate-700 bg-slate-950/40 text-slate-300 hover:border-slate-500 hover:bg-slate-900/50'}`}>
                    <input
                      type="radio"
                      name={question.id}
                      value={option.value}
                      checked={answers[question.id] === option.value}
                      onChange={() => setAnswers((previous) => ({ ...previous, [question.id]: option.value }))}
                      className="accent-violet-500"
                    />
                    {option.label}
                  </label>
                ))}
              </div>
            </fieldset>
          ))}
          <button
            type="submit"
            disabled={answeredCount !== QUESTIONS.length}
            className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-6 py-3 text-sm font-semibold text-white transition-all hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-50 btn-glow touch-press shadow-lg shadow-violet-600/25"
          >
            See my check-in <ArrowRight className="w-4 h-4" />
          </button>
        </form>
      ) : (
        <section aria-live="polite" className="space-y-5 rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
          <div>
            <span className="text-xs uppercase tracking-wide text-slate-500">Your check-in</span>
              <h2 className="mt-1 text-2xl font-bold text-white">{resultBand(total).label} screening range</h2>
            <p className="mt-2 text-sm text-slate-300">Your PHQ-4 score is <strong>{total} out of 12</strong>. This score is a snapshot of your answers, not a diagnosis.</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-slate-700 p-4">
              <p className="text-sm text-slate-400">Low-mood items</p>
              <p className={`mt-1 text-xl font-bold ${moodScore >= 3 ? 'text-amber-300' : 'text-emerald-300'}`}>{moodScore}/6 · {moodScore >= 3 ? 'Further assessment signal' : 'Below signal threshold'}</p>
            </div>
            <div className="rounded-xl border border-slate-700 p-4">
              <p className="text-sm text-slate-400">Anxiety items</p>
              <p className={`mt-1 text-xl font-bold ${anxietyScore >= 3 ? 'text-amber-300' : 'text-emerald-300'}`}>{anxietyScore}/6 · {anxietyScore >= 3 ? 'Further assessment signal' : 'Below signal threshold'}</p>
            </div>
          </div>
          <p className="text-sm leading-relaxed text-slate-300">If these feelings are affecting your daily life, consider discussing them with a qualified health professional. A higher score can be a reason to talk further; only a qualified professional can assess what it means for you.</p>
          <div className="flex items-start gap-3 rounded-xl border border-teal-500/20 bg-teal-500/5 p-4 text-sm text-slate-300">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-teal-300" />
            <p>{DEMO_MODE
              ? 'Your individual answers stay on this page and are not stored. If you save, only the scores and date are kept in this browser’s local storage, which is not encrypted.'
              : 'Your individual answers stay on this page and are not stored. If you save, only the scores and date are stored with your account.'}</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <button onClick={startAgain} className="inline-flex items-center gap-2 rounded-xl border border-slate-700 px-4 py-2.5 text-sm text-slate-200 hover:bg-white/5 cursor-pointer">
              <RotateCcw className="h-4 w-4" /> Start again
            </button>
            <button
              onClick={() => setShowReportModal(true)}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-teal-500 to-emerald-600 hover:from-teal-400 hover:to-emerald-500 px-4 py-2.5 text-sm font-bold text-slate-950 shadow-md shadow-teal-500/20 cursor-pointer"
            >
              <FileText className="h-4 w-4" /> Therapy Summary Report (PDF)
            </button>
            <Link to="/wellness" className="rounded-xl bg-slate-800 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-700">Explore wellness activities</Link>
          </div>
          {authLoading ? (
            <p className="text-sm text-slate-400">Checking your account…</p>
          ) : user && (user.email || user.phone) ? (
            <div className="flex w-full flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-700 p-4">
              <p className="text-sm text-slate-300">
                Signed in as <strong>{user.email || user.phone}</strong> {user.isDemo && <span className="text-xs text-teal-400 font-mono">(Local Session)</span>}
              </p>
              <button onClick={async () => { await signOut(); setUser(null); setHistory([]); setSaved(false); }} className="inline-flex items-center gap-2 text-sm text-slate-400 hover:text-white cursor-pointer">
                <LogOut className="h-4 w-4" /> Sign out
              </button>
            </div>
          ) : user?.isDemo ? (
            <div className="w-full rounded-xl border border-slate-700 p-4 text-sm text-slate-300 flex items-center justify-between gap-3">
              <span>Demo session · saved check-ins stay in this browser.</span>
              <Link to="/login" className="text-xs text-violet-400 hover:text-violet-300 font-semibold underline">
                Sign in with account
              </Link>
            </div>
          ) : (
            <form onSubmit={handleAuthenticate} className="w-full space-y-3 rounded-xl border border-slate-700 p-4">
              <div>
                <h3 className="font-semibold text-white">{authMode === 'register' ? 'Create an account to save' : 'Sign in to save'}</h3>
                <p className="mt-1 text-xs text-slate-400">Saving is optional. Only scores and dates are stored under your account; your individual answers are not saved.</p>
              </div>
              <label className="block text-xs text-slate-300">Email
                <input type="email" autoComplete="email" required maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white" />
              </label>
              <label className="block text-xs text-slate-300">Password
                <input type="password" autoComplete={authMode === 'register' ? 'new-password' : 'current-password'} required minLength={authMode === 'register' ? 8 : 1} maxLength={128} value={password} onChange={(event) => setPassword(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white" />
              </label>
              <div className="flex flex-wrap items-center gap-3">
                <button type="submit" disabled={busy} className="rounded-xl bg-violet-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-violet-500 disabled:opacity-50">{busy ? 'Please wait…' : authMode === 'register' ? 'Create account' : 'Sign in'}</button>
                <button type="button" onClick={() => { setAuthMode(authMode === 'register' ? 'login' : 'register'); setError(''); }} className="text-xs text-slate-400 hover:text-white">{authMode === 'register' ? 'Already have an account? Sign in' : 'New here? Create an account'}</button>
              </div>
            </form>
          )}
          {error && <p role="alert" className="w-full text-sm text-rose-300">{error}</p>}
          <p className="text-xs text-slate-500">The PHQ-4 combines two PHQ-2 mood items and two GAD-2 anxiety items. Scores of 3 or more on either pair are commonly used as a signal for further assessment, not as a diagnosis.</p>
        </section>
      )}

      {user && (
        <section className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/50 p-5">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div>
              <h2 className="font-bold text-white">Your saved check-ins</h2>
              <p className="mt-1 text-xs text-slate-400">{user.isDemo ? 'Scores saved in this browser. Individual answers are not retained.' : 'Scores saved to your account. Individual answers are not retained.'}</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setShowReportModal(true)}
                className="text-xs text-teal-300 hover:text-teal-200 font-semibold flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-teal-500/10 border border-teal-500/20 cursor-pointer transition-colors"
                title="Open comprehensive Clinical Therapy Summary Report"
              >
                <FileText className="w-3.5 h-3.5" />
                Therapy Report
              </button>
              {history.length > 0 && <button onClick={async () => { setBusy(true); try { await deleteAllScreenings(); setHistory([]); } catch (requestError) { setError(requestError instanceof Error ? requestError.message : 'Could not clear history.'); } finally { setBusy(false); } }} disabled={busy} className="text-xs text-rose-300 hover:text-rose-200 disabled:opacity-50 cursor-pointer">Clear history</button>}
            </div>
          </div>
          {historyLoading ? <p className="text-sm text-slate-400">Loading history…</p> : history.length === 0 ? <p className="text-sm text-slate-500">No saved check-ins yet. Save a result after completing a check-in.</p> : <ul className="divide-y divide-slate-800">
            {history.map((record) => (
              <li key={record.id} className="flex items-center justify-between gap-3 py-3">
                <div>
                  <p className="text-sm font-medium text-slate-200">Score {record.total}/12 · Mood {record.mood}/6 · Anxiety {record.anxiety}/6</p>
                  <p className="mt-1 flex items-center gap-1 text-xs text-slate-500"><Clock className="h-3 w-3" />{new Date(record.timestamp).toLocaleString()}</p>
                </div>
                <button onClick={async () => { try { await deleteScreening(record.id); setHistory((previous) => previous.filter((item) => item.id !== record.id)); } catch (requestError) { setError(requestError instanceof Error ? requestError.message : 'Could not delete this check-in.'); } }} aria-label="Delete saved check-in" className="rounded-lg p-2 text-slate-500 hover:bg-rose-500/10 hover:text-rose-300">
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>}
        </section>
      )}

      {complete && user && <button onClick={handleSave} disabled={saved || busy} className="inline-flex items-center gap-2 rounded-xl border border-violet-400/30 px-4 py-2.5 text-sm font-semibold text-violet-200 hover:bg-violet-500/10 disabled:cursor-default disabled:opacity-60"><Save className="h-4 w-4" />{saved ? user.isDemo ? 'Saved on this device' : 'Saved to account' : busy ? 'Saving…' : user.isDemo ? 'Save scores on this device' : 'Save scores to account'}</button>}

      {/* Therapy Summary Report Modal */}
      <TherapyReportModal
        isOpen={showReportModal}
        onClose={() => setShowReportModal(false)}
      />
    </div>
  );
}
