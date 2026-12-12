import React, { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Brain,
  CheckCircle2,
  ChevronLeft,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  Phone,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { useApp } from '../context/useApp';
import {
  authenticate,
  getGoogleClientId,
  requestPasswordReset,
  resetPassword,
  sendPhoneSignUpCode,
  signInWithGoogle,
  verifyPhoneResetCode,
  verifyPhoneSignUpCode,
} from '../services/api';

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

type AuthMode = 'login' | 'register' | 'forgot' | 'reset';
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
  const [searchParams, setSearchParams] = useSearchParams();
  const { addToast, updateProfileName } = useApp();
  const initialResetToken = searchParams.get('resetToken') ?? '';

  const [authMode, setAuthMode] = useState<AuthMode>(initialResetToken ? 'reset' : 'login');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [signupMethod, setSignupMethod] = useState<'email' | 'phone'>('email');
  const [phoneCode, setPhoneCode] = useState('');
  const [phoneVerificationToken, setPhoneVerificationToken] = useState('');
  const [resetToken, setResetToken] = useState(initialResetToken);
  const [recoveryRequested, setRecoveryRequested] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [notice, setNotice] = useState('');
  const [googleError, setGoogleError] = useState('');
  const [googleLoading, setGoogleLoading] = useState(true);
  const [googleReady, setGoogleReady] = useState(false);
  const googleButtonRef = useRef<HTMLDivElement>(null);
  const googleBusyRef = useRef(false);

  const isPhoneSignup = authMode === 'register' && signupMethod === 'phone';
  const isPhoneRecovery = authMode === 'forgot' && identifier.trim().startsWith('+');

  useEffect(() => {
    let isMounted = true;
    const handleGoogleCredential: GoogleCredentialHandler = async (credential) => {
      if (googleBusyRef.current) return;
      googleBusyRef.current = true;
      setBusy(true);
      setGoogleError('');
      try {
        const result = await signInWithGoogle(credential);
        const name = result.user.displayName || result.user.email.split('@')[0] || 'Wellness User';
        updateProfileName(name);
        addToast('Signed in with Google successfully.', 'success');
        navigate('/dashboard');
      } catch (error) {
        if (isMounted) setGoogleError(error instanceof Error ? error.message : 'Google sign-in failed. Please try again.');
      } finally {
        googleBusyRef.current = false;
        if (isMounted) setBusy(false);
      }
    };
    activeGoogleCredentialHandler = handleGoogleCredential;

    const setupGoogleButton = async () => {
      try {
        const clientId = await getGoogleClientId();
        await loadGoogleIdentityScript();
        if (!isMounted || !googleButtonRef.current || !window.google?.accounts.id) return;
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
        setGoogleReady(true);
        setGoogleError('');
      } catch (error) {
        if (!isMounted) return;
        const message = error instanceof Error ? error.message : '';
        if (message.includes('not configured')) {
          setGoogleError('Google direct sign-in needs GOOGLE_CLIENT_ID configured on the server.');
        } else if (message.includes('API is unavailable') || message.includes('non-JSON')) {
          setGoogleError('Google direct sign-in needs the Vercel API route and Google client ID enabled.');
        } else {
          setGoogleError(message || 'Google sign-in is unavailable.');
        }
      } finally {
        if (isMounted) setGoogleLoading(false);
      }
    };

    void setupGoogleButton();
    return () => {
      isMounted = false;
      if (activeGoogleCredentialHandler === handleGoogleCredential) activeGoogleCredentialHandler = null;
    };
  }, [addToast, authMode, navigate, updateProfileName]);

  const clearMessages = () => {
    setErrorMessage('');
    setNotice('');
  };

  const fillDemoLogin = (demoEmail: string, demoPass: string) => {
    clearMessages();
    setIdentifier(demoEmail);
    setPassword(demoPass);
  };

  const handleInstantDemoLogin = async () => {
    clearMessages();
    const demoEmail = 'demo@depresso.ai';
    const demoPass = 'demo123';
    setIdentifier(demoEmail);
    setPassword(demoPass);
    setBusy(true);
    try {
      const result = await authenticate(demoEmail, demoPass, 'login');
      const name = result.user.displayName || result.user.email.split('@')[0] || 'Demo User';
      updateProfileName(name);
      addToast('Signed in with demo account.', 'success');
      navigate('/dashboard');
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Demo sign-in failed.';
      setErrorMessage(message);
    } finally {
      setBusy(false);
    }
  };

  const fillDemoSignup = () => {
    clearMessages();
    if (signupMethod === 'email') {
      const suffix = Math.floor(1000 + Math.random() * 9000);
      setIdentifier(`tester.${suffix}@depresso.ai`);
    } else {
      setIdentifier('+14155552671');
    }
    setPassword('Password12345!');
    setConfirmPassword('Password12345!');
  };

  const handleAuthSubmit = async (event: FormEvent) => {
    event.preventDefault();
    clearMessages();
    if (authMode === 'register' && password !== confirmPassword) {
      setErrorMessage('Your passwords do not match.');
      return;
    }
    if (isPhoneSignup && !phoneVerificationToken) {
      setErrorMessage('Verify your mobile number before creating the account.');
      return;
    }

    setBusy(true);
    try {
      const result = await authenticate(identifier, password, authMode as 'login' | 'register', phoneVerificationToken || undefined);
      const name = result.user.displayName || result.user.email.split('@')[0] || result.user.phone || 'Wellness User';
      updateProfileName(name);
      addToast(authMode === 'register' ? 'Your account is ready.' : 'Welcome back.', 'success');
      navigate('/dashboard');
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Sign-in failed. Please try again.';
      setErrorMessage(message);
    } finally {
      setBusy(false);
    }
  };

  const handleSendPhoneCode = async () => {
    clearMessages();
    setBusy(true);
    try {
      await sendPhoneSignUpCode(identifier);
      setPhoneCode('');
      setPhoneVerificationToken('');
      setNotice('A verification code was sent by SMS. Enter it below.');
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Could not send the verification code.');
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyPhoneCode = async () => {
    clearMessages();
    setBusy(true);
    try {
      const proof = await verifyPhoneSignUpCode(identifier, phoneCode);
      setPhoneVerificationToken(proof);
      setNotice('Mobile number verified. Finish creating your account.');
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'The code could not be verified.');
    } finally {
      setBusy(false);
    }
  };

  const handleForgotSubmit = async (event: FormEvent) => {
    event.preventDefault();
    clearMessages();
    setBusy(true);
    try {
      await requestPasswordReset(identifier);
      setRecoveryRequested(true);
      setNotice(isPhoneRecovery
        ? 'If this mobile number is registered, a reset code has been sent.'
        : 'If this email is registered, a reset link has been sent. Check your inbox and spam folder.');
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Password recovery could not be started.');
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyResetCode = async () => {
    clearMessages();
    setBusy(true);
    try {
      const token = await verifyPhoneResetCode(identifier, phoneCode);
      setResetToken(token);
      setAuthMode('reset');
      setPassword('');
      setConfirmPassword('');
      setNotice('Mobile number verified. Choose a new password.');
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'The reset code could not be verified.');
    } finally {
      setBusy(false);
    }
  };

  const handleResendResetCode = async () => {
    clearMessages();
    setBusy(true);
    try {
      await requestPasswordReset(identifier);
      setNotice('If this mobile number is registered, a new reset code has been sent.');
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Could not resend the recovery code.');
    } finally {
      setBusy(false);
    }
  };

  const handleResetSubmit = async (event: FormEvent) => {
    event.preventDefault();
    clearMessages();
    if (password !== confirmPassword) {
      setErrorMessage('Your passwords do not match.');
      return;
    }
    setBusy(true);
    try {
      await resetPassword(resetToken, password);
      setPassword('');
      setConfirmPassword('');
      setResetToken('');
      setSearchParams({}, { replace: true });
      setAuthMode('login');
      setNotice('Password updated. Sign in with your new password.');
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Password reset failed. Request a new link or code.');
    } finally {
      setBusy(false);
    }
  };

  const switchMode = (mode: AuthMode) => {
    setAuthMode(mode);
    setPhoneCode('');
    setPhoneVerificationToken('');
    setRecoveryRequested(false);
    if (mode === 'login') {
      setResetToken('');
      setSearchParams({}, { replace: true });
    }
    clearMessages();
  };

  const pageTitle = authMode === 'login'
    ? 'Welcome back'
    : authMode === 'register'
    ? 'Create your account'
    : authMode === 'forgot'
    ? 'Reset your password'
    : 'Choose a new password';

  return (
    <div className="min-h-screen app-shell flex flex-col justify-center items-center px-4 py-10 relative overflow-hidden">
      <div className="ambient-glow" aria-hidden="true" />
      <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[350px] bg-gradient-to-tr from-violet-600/15 via-teal-500/15 to-transparent blur-[140px] pointer-events-none" />

      <div className="w-full max-w-md relative z-10 space-y-5">
        <div className="text-center space-y-2">
          <Link to="/" className="inline-flex items-center gap-2.5 group">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-violet-600 via-indigo-500 to-teal-400 flex items-center justify-center shadow-lg shadow-violet-500/20 group-hover:scale-105 transition-transform">
              <Brain className="w-6 h-6 text-white" />
            </div>
            <div className="text-left">
              <span className="text-lg font-bold text-white tracking-tight block">Depresso<span className="text-teal-400 font-mono text-sm">AI</span></span>
              <span className="text-[10px] text-violet-400 font-semibold uppercase tracking-wider block">Mental Wellness Companion</span>
            </div>
          </Link>
          <h1 className="text-2xl font-extrabold text-white mt-4">{pageTitle}</h1>
          <p className="text-xs text-slate-400 max-w-xs mx-auto">
            {authMode === 'login' && 'Sign in with Google, email, or your verified mobile number.'}
            {authMode === 'register' && 'Create a secure account with an email address or verified mobile number.'}
            {authMode === 'forgot' && 'Enter the email or mobile number connected to your account.'}
            {authMode === 'reset' && 'Use a password you have not used for another account.'}
          </p>
        </div>

        <div className="bg-slate-900/70 border border-slate-800 rounded-3xl p-5 sm:p-7 backdrop-blur-xl shadow-2xl space-y-5">
          {(authMode === 'login' || authMode === 'register') && (
            <div className="flex p-1 rounded-xl bg-slate-950 border border-slate-800 text-xs font-semibold">
              <button type="button" onClick={() => switchMode('login')} className={`flex-1 py-2.5 rounded-lg transition-all ${authMode === 'login' ? 'bg-violet-600 text-white shadow-md' : 'text-slate-400 hover:text-white'}`}>Sign In</button>
              <button type="button" onClick={() => switchMode('register')} className={`flex-1 py-2.5 rounded-lg transition-all ${authMode === 'register' ? 'bg-violet-600 text-white shadow-md' : 'text-slate-400 hover:text-white'}`}>Create Account</button>
            </div>
          )}

          {notice && (
            <div className="flex items-start gap-2 rounded-xl bg-teal-500/10 border border-teal-500/25 p-3 text-xs text-teal-100" role="status">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-teal-300" />
              <span>{notice}</span>
            </div>
          )}
          {errorMessage && (
            <div className="flex items-start gap-2 rounded-xl bg-rose-500/10 border border-rose-500/25 p-3 text-xs text-rose-200" role="alert">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
              <span>{errorMessage}</span>
            </div>
          )}

          {(authMode === 'login' || authMode === 'register') && (
            <>
              <div className="space-y-2">
                <div ref={googleButtonRef} className="min-h-10 flex justify-center" aria-label="Continue with Google">
                  {!googleReady && (
                    <button
                      type="button"
                      disabled
                      className="w-full min-h-11 rounded-xl border border-slate-700 bg-white text-slate-500 font-semibold text-sm flex items-center justify-center gap-3 opacity-70 cursor-not-allowed"
                      aria-describedby="google-signin-status"
                    >
                      <span className="text-base font-extrabold text-slate-500">G</span>
                      {googleLoading ? 'Loading Google sign-in…' : 'Continue with Google'}
                    </button>
                  )}
                </div>
                {googleError && <p id="google-signin-status" className="text-center text-[10px] leading-relaxed text-amber-300">{googleError}</p>}
              </div>

              <div className="flex items-center gap-3 text-[10px] uppercase tracking-wider text-slate-500">
                <span className="h-px flex-1 bg-slate-800" />
                <span>or use your account</span>
                <span className="h-px flex-1 bg-slate-800" />
              </div>
            </>
          )}

          {authMode === 'login' && (
            <form onSubmit={handleAuthSubmit} className="space-y-4">
              <label className="block text-xs font-medium text-slate-300">
                Email or mobile number
                <span className="relative mt-1.5 block">
                  <Mail className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    autoComplete="username"
                    maxLength={254}
                    value={identifier}
                    onChange={(event) => setIdentifier(event.target.value)}
                    placeholder="name@gmail.com or +14155552671"
                    className="w-full pl-10 pr-4 py-3 rounded-xl bg-slate-950 border border-slate-800 text-white text-sm focus:outline-none focus:border-violet-500 transition-colors placeholder:text-slate-600"
                  />
                </span>
              </label>

              <label className="block text-xs font-medium text-slate-300">
                <span className="flex items-center justify-between gap-2">
                  <span>Password</span>
                  <button type="button" onClick={() => { switchMode('forgot'); setIdentifier(identifier); }} className="text-violet-300 hover:text-violet-200 font-semibold">Forgot password?</button>
                </span>
                <span className="relative mt-1.5 block">
                  <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    maxLength={128}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder="Enter your password"
                    className="w-full pl-10 pr-11 py-3 rounded-xl bg-slate-950 border border-slate-800 text-white text-sm focus:outline-none focus:border-violet-500 transition-colors placeholder:text-slate-600"
                  />
                  <button type="button" onClick={() => setShowPassword((visible) => !visible)} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white" aria-label={showPassword ? 'Hide password' : 'Show password'}>
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </span>
              </label>
              <button type="submit" disabled={busy} className="w-full py-3 rounded-xl bg-gradient-to-r from-violet-600 to-teal-500 hover:from-violet-500 hover:to-teal-400 text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-lg shadow-violet-500/20 transition-all disabled:opacity-50">
                {busy ? 'Signing in…' : <>Sign In <ArrowRight className="w-4 h-4" /></>}
              </button>

              <div className="rounded-xl border border-violet-500/25 bg-violet-500/5 p-3 space-y-2.5">
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-violet-200">
                    <Sparkles className="w-3.5 h-3.5 text-teal-400" />
                    Testing Demo Accounts
                  </span>
                  <span className="text-slate-400 font-mono text-[10px]">demo@depresso.ai / demo123</span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => fillDemoLogin('demo@depresso.ai', 'demo123')}
                    className="py-2 px-2.5 rounded-lg border border-slate-700 bg-slate-950/80 hover:border-violet-500/50 text-[11px] font-medium text-slate-200 transition-colors disabled:opacity-50"
                  >
                    Fill Demo User
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => fillDemoLogin('alex.wellness@depresso.ai', 'alex123')}
                    className="py-2 px-2.5 rounded-lg border border-slate-700 bg-slate-950/80 hover:border-violet-500/50 text-[11px] font-medium text-slate-200 transition-colors disabled:opacity-50"
                  >
                    Fill Alex Preset
                  </button>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleInstantDemoLogin}
                  className="w-full py-2 rounded-lg bg-slate-800/90 hover:bg-slate-700 text-teal-300 font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  1-Click Demo Sign In
                </button>
              </div>
            </form>
          )}

          {authMode === 'register' && (
            <form onSubmit={handleAuthSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-950 border border-slate-800 p-1 text-xs font-semibold">
                <button type="button" onClick={() => { setSignupMethod('email'); setIdentifier(''); setPhoneCode(''); setPhoneVerificationToken(''); clearMessages(); }} className={`py-2 rounded-lg ${signupMethod === 'email' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-white'}`}><Mail className="inline w-3.5 h-3.5 mr-1.5" />Email</button>
                <button type="button" onClick={() => { setSignupMethod('phone'); setIdentifier(''); setPhoneCode(''); setPhoneVerificationToken(''); clearMessages(); }} className={`py-2 rounded-lg ${signupMethod === 'phone' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-white'}`}><Phone className="inline w-3.5 h-3.5 mr-1.5" />Mobile</button>
              </div>

              <label className="block text-xs font-medium text-slate-300">
                {signupMethod === 'email' ? 'Email address' : 'Mobile number'}
                <span className="relative mt-1.5 block">
                  {signupMethod === 'email' ? <Mail className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" /> : <Phone className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />}
                  <input
                    type={signupMethod === 'email' ? 'email' : 'tel'}
                    required
                    autoComplete={signupMethod === 'email' ? 'email' : 'tel'}
                    maxLength={254}
                    value={identifier}
                    onChange={(event) => { setIdentifier(event.target.value); setPhoneVerificationToken(''); }}
                    placeholder={signupMethod === 'email' ? 'name@gmail.com' : '+14155552671'}
                    className="w-full pl-10 pr-4 py-3 rounded-xl bg-slate-950 border border-slate-800 text-white text-sm focus:outline-none focus:border-violet-500 transition-colors placeholder:text-slate-600"
                  />
                </span>
              </label>

              {isPhoneSignup && (
                <div className="space-y-2 rounded-xl border border-slate-800 bg-slate-950/70 p-3">
                  {!phoneVerificationToken ? (
                    <>
                      <button type="button" onClick={handleSendPhoneCode} disabled={busy} className="w-full rounded-lg border border-violet-500/40 bg-violet-500/10 py-2.5 text-xs font-semibold text-violet-200 hover:bg-violet-500/20 disabled:opacity-50">
                        {busy ? 'Sending…' : 'Send SMS verification code'}
                      </button>
                      <div className="flex gap-2">
                        <input inputMode="numeric" autoComplete="one-time-code" value={phoneCode} onChange={(event) => setPhoneCode(event.target.value.replace(/\D/g, '').slice(0, 10))} placeholder="SMS code" className="min-w-0 flex-1 rounded-lg border border-slate-800 bg-slate-950 px-3 py-2.5 text-sm text-white placeholder:text-slate-600" />
                        <button type="button" onClick={handleVerifyPhoneCode} disabled={busy || !phoneCode} className="rounded-lg bg-slate-800 px-3 text-xs font-semibold text-white hover:bg-slate-700 disabled:opacity-50">Verify</button>
                      </div>
                    </>
                  ) : (
                    <p className="flex items-center gap-2 text-xs font-medium text-teal-200"><CheckCircle2 className="w-4 h-4" /> Mobile number verified</p>
                  )}
                  <p className="text-[10px] text-slate-500">Use the international format with country code. SMS verification must be enabled by the app owner.</p>
                </div>
              )}

              <label className="block text-xs font-medium text-slate-300">
                Password <span className="ml-1 text-slate-500">At least 8 characters</span>
                <span className="relative mt-1.5 block">
                  <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input type={showPassword ? 'text' : 'password'} required minLength={8} maxLength={128} autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Create a password" className="w-full pl-10 pr-11 py-3 rounded-xl bg-slate-950 border border-slate-800 text-white text-sm focus:outline-none focus:border-violet-500 placeholder:text-slate-600" />
                  <button type="button" onClick={() => setShowPassword((visible) => !visible)} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white" aria-label={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}</button>
                </span>
              </label>
              <label className="block text-xs font-medium text-slate-300">
                Confirm password
                <span className="relative mt-1.5 block">
                  <KeyRound className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input type={showPassword ? 'text' : 'password'} required minLength={8} maxLength={128} autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} placeholder="Enter it again" className="w-full pl-10 pr-4 py-3 rounded-xl bg-slate-950 border border-slate-800 text-white text-sm focus:outline-none focus:border-violet-500 placeholder:text-slate-600" />
                </span>
              </label>
              <button type="submit" disabled={busy || (isPhoneSignup && !phoneVerificationToken)} className="w-full py-3 rounded-xl bg-gradient-to-r from-violet-600 to-teal-500 text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-lg shadow-violet-500/20 transition-all disabled:opacity-50">
                {busy ? 'Creating account…' : <>Create Account <UserCheck className="w-4 h-4" /></>}
              </button>

              <div className="rounded-xl border border-violet-500/25 bg-violet-500/5 p-3 flex items-center justify-between gap-2">
                <div className="text-[11px] text-slate-300">
                  <span className="font-semibold text-violet-200 block">Testing Sign Up?</span>
                  <span className="text-[10px] text-slate-400">Auto-fill a test {signupMethod === 'email' ? 'email' : 'number'} &amp; password</span>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={fillDemoSignup}
                  className="shrink-0 py-2 px-3 rounded-lg border border-slate-700 bg-slate-950/80 hover:border-teal-500/50 text-[11px] font-semibold text-teal-300 inline-flex items-center gap-1.5 transition-colors disabled:opacity-50"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Fill Demo Data
                </button>
              </div>
            </form>
          )}

          {authMode === 'forgot' && (
            <div className="space-y-4">
              {!recoveryRequested ? (
                <form onSubmit={handleForgotSubmit} className="space-y-4">
                  <label className="block text-xs font-medium text-slate-300">
                    Account email or mobile number
                    <span className="relative mt-1.5 block">
                      <Mail className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input type="text" required autoComplete="username" value={identifier} onChange={(event) => { setIdentifier(event.target.value); setRecoveryRequested(false); }} placeholder="name@gmail.com or +14155552671" className="w-full pl-10 pr-4 py-3 rounded-xl bg-slate-950 border border-slate-800 text-white text-sm focus:outline-none focus:border-violet-500 placeholder:text-slate-600" />
                    </span>
                  </label>
                  <button type="submit" disabled={busy} className="w-full py-3 rounded-xl bg-gradient-to-r from-violet-600 to-teal-500 text-white font-semibold text-sm disabled:opacity-50">{busy ? 'Sending recovery…' : 'Send recovery instructions'}</button>
                </form>
              ) : isPhoneRecovery ? (
                <div className="space-y-3">
                  <label className="block text-xs font-medium text-slate-300">SMS verification code
                    <input inputMode="numeric" autoComplete="one-time-code" value={phoneCode} onChange={(event) => setPhoneCode(event.target.value.replace(/\D/g, '').slice(0, 10))} placeholder="Enter the code" className="mt-1.5 w-full rounded-xl border border-slate-800 bg-slate-950 px-4 py-3 text-sm text-white placeholder:text-slate-600" />
                  </label>
                  <button type="button" onClick={handleVerifyResetCode} disabled={busy || !phoneCode} className="w-full py-3 rounded-xl bg-gradient-to-r from-violet-600 to-teal-500 text-white font-semibold text-sm disabled:opacity-50">{busy ? 'Verifying…' : 'Verify code and continue'}</button>
                  <button type="button" onClick={handleResendResetCode} disabled={busy} className="w-full py-2 text-xs font-semibold text-violet-300 hover:text-violet-200 disabled:opacity-50">{busy ? 'Please wait…' : 'Resend SMS code'}</button>
                </div>
              ) : (
                <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4 text-sm text-slate-300">
                  <p>If the address belongs to an account, a reset link will arrive shortly. Open it on this device to choose a new password.</p>
                  <p className="mt-2 text-xs text-slate-500">The link expires after one hour.</p>
                </div>
              )}
            </div>
          )}

          {authMode === 'reset' && (
            <form onSubmit={handleResetSubmit} className="space-y-4">
              <label className="block text-xs font-medium text-slate-300">
                New password
                <span className="relative mt-1.5 block">
                  <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input type={showPassword ? 'text' : 'password'} required minLength={8} maxLength={128} autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="At least 8 characters" className="w-full pl-10 pr-11 py-3 rounded-xl bg-slate-950 border border-slate-800 text-white text-sm focus:outline-none focus:border-violet-500 placeholder:text-slate-600" />
                  <button type="button" onClick={() => setShowPassword((visible) => !visible)} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white" aria-label={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}</button>
                </span>
              </label>
              <label className="block text-xs font-medium text-slate-300">
                Confirm new password
                <span className="relative mt-1.5 block">
                  <KeyRound className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input type={showPassword ? 'text' : 'password'} required minLength={8} maxLength={128} autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} placeholder="Enter it again" className="w-full pl-10 pr-4 py-3 rounded-xl bg-slate-950 border border-slate-800 text-white text-sm focus:outline-none focus:border-violet-500 placeholder:text-slate-600" />
                </span>
              </label>
              <button type="submit" disabled={busy || !resetToken} className="w-full py-3 rounded-xl bg-gradient-to-r from-violet-600 to-teal-500 text-white font-semibold text-sm disabled:opacity-50">{busy ? 'Updating password…' : 'Save new password'}</button>
            </form>
          )}

          {(authMode === 'forgot' || authMode === 'reset') && (
            <button type="button" onClick={() => switchMode('login')} className="w-full inline-flex items-center justify-center gap-1 text-xs text-slate-400 hover:text-white"><ChevronLeft className="w-3.5 h-3.5" /> Back to sign in</button>
          )}
        </div>

        <div className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-teal-500/10 border border-teal-500/20 text-xs text-slate-300">
          <ShieldCheck className="w-4 h-4 text-teal-400 shrink-0 mt-0.5" />
          <p className="leading-relaxed"><strong>Privacy:</strong> Camera, microphone, and emotion analysis stay on your device. The account service stores only your sign-in details and any history you choose to save.</p>
        </div>

        <div className="text-center">
          <Link to="/" className="text-xs text-slate-400 hover:text-white transition-colors">← Back to DepressoAI Home</Link>
        </div>
      </div>
    </div>
  );
};
