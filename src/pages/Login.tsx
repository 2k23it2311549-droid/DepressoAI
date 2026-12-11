import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Brain,
  Lock,
  Mail,
  ArrowRight,
  ShieldCheck,
  Sparkles,
  UserCheck,
  AlertCircle,
} from 'lucide-react';
import { useApp } from '../context/useApp';
import { authenticate, getGoogleClientId, signInWithGoogle } from '../services/api';

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (options: {
            client_id: string;
            callback: (response: { credential?: string }) => void;
          }) => void;
          renderButton: (parent: HTMLElement, options: {
            theme: 'outline';
            size: 'large';
            shape: 'rectangular';
            text: 'continue_with';
            width: number;
          }) => void;
        };
      };
    };
  }
}

type GoogleCredentialHandler = (credential: string) => Promise<void>;
let activeGoogleCredentialHandler: GoogleCredentialHandler | null = null;
let configuredGoogleClientId: string | null = null;
let googleScriptPromise: Promise<void> | null = null;

function loadGoogleIdentityScript(): Promise<void> {
  if (window.google?.accounts.id) return Promise.resolve();
  if (googleScriptPromise) return googleScriptPromise;

  googleScriptPromise = new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    script.id = 'google-identity-services';
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => {
      googleScriptPromise = null;
      script.remove();
      reject(new Error('Google sign-in could not load. Check your network connection and try again.'));
    };
    document.head.appendChild(script);
  });
  return googleScriptPromise;
}

export const Login: React.FC = () => {
  const navigate = useNavigate();
  const { addToast, updateProfileName } = useApp();

  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isBusy, setIsBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [isApiOffline, setIsApiOffline] = useState(false);
  const [googleError, setGoogleError] = useState('');
  const [isGoogleLoading, setIsGoogleLoading] = useState(true);
  const [isGoogleBusy, setIsGoogleBusy] = useState(false);
  const googleButtonRef = useRef<HTMLDivElement>(null);
  const googleBusyRef = useRef(false);

  useEffect(() => {
    let isMounted = true;

    const handleGoogleCredential: GoogleCredentialHandler = async (credential) => {
      if (googleBusyRef.current) return;
      googleBusyRef.current = true;
      setIsGoogleBusy(true);
      setGoogleError('');
      try {
        const result = await signInWithGoogle(credential);
        const displayName = result.user.displayName || result.user.email.split('@')[0] || 'Wellness User';
        updateProfileName(displayName);
        addToast('Signed in with Google successfully.', 'success');
        navigate('/dashboard');
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Google sign-in failed. Please try again.';
        if (isMounted) setGoogleError(message);
      } finally {
        googleBusyRef.current = false;
        if (isMounted) setIsGoogleBusy(false);
      }
    };

    activeGoogleCredentialHandler = handleGoogleCredential;

    const setupGoogleButton = async () => {
      try {
        const clientId = await getGoogleClientId();
        await loadGoogleIdentityScript();
        if (!isMounted) return;
        if (!window.google?.accounts.id) throw new Error('Google sign-in service did not initialize. Please refresh and try again.');
        if (!googleButtonRef.current) return;

        if (configuredGoogleClientId !== clientId) {
          window.google.accounts.id.initialize({
            client_id: clientId,
            callback: (response) => {
              if (response.credential) void activeGoogleCredentialHandler?.(response.credential);
            },
          });
          configuredGoogleClientId = clientId;
        }

        googleButtonRef.current.replaceChildren();
        window.google.accounts.id.renderButton(googleButtonRef.current, {
          theme: 'outline',
          size: 'large',
          shape: 'rectangular',
          text: 'continue_with',
          width: Math.min(350, googleButtonRef.current.clientWidth),
        });
        setGoogleError('');
        setIsGoogleLoading(false);
      } catch (error) {
        if (!isMounted) return;
        setGoogleError(error instanceof Error ? error.message : 'Google sign-in is unavailable.');
        setIsGoogleLoading(false);
      }
    };

    void setupGoogleButton();
    return () => {
      isMounted = false;
      if (activeGoogleCredentialHandler === handleGoogleCredential) activeGoogleCredentialHandler = null;
    };
  }, [addToast, navigate, updateProfileName]);

  // Quick preset accounts for evaluation
  const fillPresetAccount = (presetEmail: string, presetPass: string) => {
    setEmail(presetEmail);
    setPassword(presetPass);
    setErrorMessage('');
    setAuthMode('login');
    addToast(`Filled credentials for ${presetEmail}`, 'info');
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setIsApiOffline(false);
    setIsBusy(true);

    try {
      const res = await authenticate(email, password, authMode);
      const displayName = res.user.email ? res.user.email.split('@')[0] : 'Wellness User';
      updateProfileName(displayName);

      if ('isLocalAccount' in res && res.isLocalAccount) {
        addToast(
          authMode === 'register'
            ? 'Account created and saved in private browser session!'
            : 'Welcome back! Signed in to your private browser session.',
          'success'
        );
      } else {
        addToast(
          authMode === 'register' ? 'Account created and signed in!' : 'Welcome back! Signed in successfully.',
          'success'
        );
      }
      navigate('/dashboard');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Authentication failed.';
      if (msg.includes('API is unavailable') || msg.includes('Failed to fetch')) {
        setIsApiOffline(true);
        setErrorMessage(
          'The backend API / MongoDB server is offline or running on static web hosting. You can continue instantly in Local Browser Mode with full privacy and on-device AI.'
        );
      } else {
        setErrorMessage(msg);
      }
    } finally {
      setIsBusy(false);
    }
  };

  // Instant Guest / Demo Mode
  const handleContinueAsGuest = () => {
    const guestName = email.trim() ? email.split('@')[0] : 'Demo User';
    updateProfileName(guestName);
    addToast('Continuing in 100% Private Local Browser Mode', 'info');
    navigate('/dashboard');
  };

  return (
    <div className="min-h-screen app-shell flex flex-col justify-center items-center px-4 py-12 relative overflow-hidden">
      {/* Ambient background glow */}
      <div className="ambient-glow" aria-hidden="true" />
      <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[350px] bg-gradient-to-tr from-violet-600/15 via-teal-500/15 to-transparent blur-[140px] pointer-events-none" />

      {/* Main Container */}
      <div className="w-full max-w-md relative z-10 space-y-6">
        {/* Brand Header */}
        <div className="text-center space-y-2">
          <Link to="/" className="inline-flex items-center gap-2.5 group">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-violet-600 via-indigo-500 to-teal-400 flex items-center justify-center shadow-lg shadow-violet-500/20 group-hover:scale-105 transition-transform">
              <Brain className="w-6 h-6 text-white" />
            </div>
            <div className="text-left">
              <span className="text-lg font-bold text-white tracking-tight block">
                Depresso<span className="text-teal-400 font-mono text-sm">AI</span>
              </span>
              <span className="text-[10px] text-violet-400 font-semibold uppercase tracking-wider block">
                Mental Wellness Companion
              </span>
            </div>
          </Link>

          <h1 className="text-2xl font-extrabold text-white mt-4">
            {authMode === 'login' ? 'Sign in to your account' : 'Create your account'}
          </h1>
          <p className="text-xs text-slate-400 max-w-xs mx-auto">
            {authMode === 'login'
              ? 'Access your private emotional wellness records or explore using on-device demo mode.'
              : 'Sign up to keep your wellness check-ins securely synchronized with your profile.'}
          </p>
        </div>

        {/* Auth Card */}
        <div className="bg-slate-900/60 border border-slate-800 rounded-3xl p-6 sm:p-8 backdrop-blur-xl shadow-2xl space-y-6">
          {/* Mode Switcher Tabs */}
          <div className="flex p-1 rounded-xl bg-slate-950 border border-slate-800 text-xs font-semibold">
            <button
              type="button"
              onClick={() => {
                setAuthMode('login');
                setErrorMessage('');
              }}
              className={`flex-1 py-2 rounded-lg transition-all cursor-pointer touch-press ${
                authMode === 'login'
                  ? 'bg-violet-600 text-white shadow-md'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthMode('register');
                setErrorMessage('');
              }}
              className={`flex-1 py-2 rounded-lg transition-all cursor-pointer touch-press ${
                authMode === 'register'
                  ? 'bg-violet-600 text-white shadow-md'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Create Account
            </button>
          </div>

          {/* Offline / Error Alert */}
          {errorMessage && (
            <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/25 text-rose-200 text-xs space-y-2">
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <span className="leading-relaxed">{errorMessage}</span>
              </div>
              {isApiOffline && (
                <button
                  type="button"
                  onClick={handleContinueAsGuest}
                  className="w-full mt-2 py-2 rounded-lg bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Continue in Local Browser Mode
                </button>
              )}
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleAuthSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  autoComplete="email"
                  maxLength={254}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-sm focus:outline-none focus:border-violet-500 transition-colors placeholder:text-slate-600"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-medium text-slate-300">
                  Password
                </label>
                {authMode === 'register' && (
                  <span className="text-[11px] text-violet-400">Min. 4 characters</span>
                )}
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  autoComplete={authMode === 'register' ? 'new-password' : 'current-password'}
                  minLength={authMode === 'register' ? 4 : 1}
                  maxLength={128}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={authMode === 'register' ? '••••••' : '••••••••'}
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-sm focus:outline-none focus:border-violet-500 transition-colors placeholder:text-slate-600"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isBusy}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-violet-600 to-teal-500 hover:from-violet-500 hover:to-teal-400 text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-lg shadow-violet-500/20 transition-all disabled:opacity-50 cursor-pointer btn-glow touch-press"
            >
              {isBusy ? (
                'Verifying credentials…'
              ) : authMode === 'login' ? (
                <>
                  <span>Sign In</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              ) : (
                <>
                  <span>Create Account</span>
                  <UserCheck className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          {/* Google Identity Services renders the official Google sign-in button here. */}
          <div className="space-y-3">
            <div className="flex items-center gap-3 text-[10px] uppercase tracking-wider text-slate-500">
              <span className="h-px flex-1 bg-slate-800" />
              <span>or continue with</span>
              <span className="h-px flex-1 bg-slate-800" />
            </div>
            <div
              ref={googleButtonRef}
              className={`min-h-10 flex justify-center ${isGoogleBusy ? 'pointer-events-none opacity-60' : ''}`}
              aria-label="Continue with Google"
            />
            {(googleError || isGoogleLoading) && (
              <p className={`text-center text-[11px] ${googleError ? 'text-amber-300' : 'text-slate-500'}`} role={googleError ? 'status' : undefined}>
                {googleError || 'Loading Google sign-in…'}
              </p>
            )}
          </div>

          {/* Quick Demo Credentials */}
          <div className="pt-2 border-t border-slate-800 space-y-2">
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">
              1-Click Demo Credentials:
            </span>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => fillPresetAccount('demo@depresso.ai', 'Password12345!')}
                className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 hover:border-slate-700 text-left transition-all text-xs cursor-pointer group touch-press"
              >
                <span className="font-semibold text-slate-200 block group-hover:text-teal-300">
                  Primary Demo
                </span>
                <span className="text-[10px] text-slate-500 truncate block">
                  demo@depresso.ai
                </span>
              </button>

              <button
                type="button"
                onClick={() => fillPresetAccount('alex.wellness@depresso.ai', 'Password12345!')}
                className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 hover:border-slate-700 text-left transition-all text-xs cursor-pointer group touch-press"
              >
                <span className="font-semibold text-slate-200 block group-hover:text-violet-300">
                  Secondary Tester
                </span>
                <span className="text-[10px] text-slate-500 truncate block">
                  alex.wellness@...
                </span>
              </button>
            </div>
          </div>

          {/* Guest / On-device Mode */}
          <div className="pt-2 border-t border-slate-800">
            <button
              type="button"
              onClick={handleContinueAsGuest}
              className="w-full py-2.5 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer touch-press"
            >
              <Sparkles className="w-3.5 h-3.5 text-teal-400" />
              <span>Continue as Guest (100% Private On-Device)</span>
            </button>
          </div>
        </div>

        {/* Privacy Note */}
        <div className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-teal-500/10 border border-teal-500/20 text-xs text-slate-300">
          <ShieldCheck className="w-4 h-4 text-teal-400 shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            <strong>Client-Side Security:</strong> Camera and voice biometric models evaluate emotions locally inside your browser via WebAssembly. Neither raw video nor audio is ever sent to external cloud servers.
          </p>
        </div>

        {/* Back Link */}
        <div className="text-center">
          <Link to="/" className="text-xs text-slate-400 hover:text-white transition-colors">
            ← Back to DepressoAI Home
          </Link>
        </div>
      </div>
    </div>
  );
};
