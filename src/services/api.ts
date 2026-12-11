export interface AppUser {
  id: string;
  email: string;
  phone?: string;
  displayName?: string;
  isDemo?: boolean;
}

export interface ScreeningRecord {
  id: string;
  timestamp: string;
  total: number;
  mood: number;
  anxiety: number;
}

export const DEMO_MODE = import.meta.env.VITE_DEMO_MODE === 'true';
const DEMO_SCREENINGS_KEY = 'emotionvision_demo_screenings';
const DEMO_USER: AppUser = { id: 'demo-user', email: '', isDemo: true };

function readDemoScreenings(): ScreeningRecord[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(DEMO_SCREENINGS_KEY) ?? '[]');
    return Array.isArray(parsed) ? parsed as ScreeningRecord[] : [];
  } catch {
    return [];
  }
}

function writeDemoScreenings(records: ScreeningRecord[]) {
  try {
    localStorage.setItem(DEMO_SCREENINGS_KEY, JSON.stringify(records));
  } catch {
    throw new Error('The browser could not save demo history. Check that local storage is available.');
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, {
      ...options,
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'emotionvision-app',
        ...options.headers,
      },
    });
  } catch {
    throw new Error('The API is unavailable. Start the backend and MongoDB, then try again.');
  }
  const contentType = response.headers.get('content-type') ?? '';
  const isJson = contentType.includes('application/json');
  const body = isJson ? await response.json().catch(() => ({})) : {};
  if (!response.ok) {
    if (typeof body.error === 'string') {
      throw new Error(body.error);
    }
    if (response.status === 404 || response.status === 502 || response.status === 503 || response.status === 504) {
      throw new Error('The API is unavailable. Start the backend and MongoDB, then try again.');
    }
    throw new Error('The request could not be completed.');
  }
  if (!isJson) {
    throw new Error('The API returned a non-JSON response. Check that the /api routes are deployed.');
  }
  return body as T;
}

const SESSION_USER_KEY = 'emotionvision_session_user';
const LOCAL_ACCOUNTS_KEY = 'emotionvision_local_accounts';

export interface LocalAccount {
  id: string;
  email: string;
  password?: string; // legacy plaintext field (migrated on login if present)
  passwordHash?: string;
  salt?: string;
  createdAt: string;
}

async function hashLocalPassword(password: string, salt: string): Promise<string> {
  if (typeof globalThis.crypto?.subtle?.digest !== 'function') {
    throw new Error('Secure local hashing is unavailable in this environment.');
  }
  const data = new TextEncoder().encode(`${salt}:${password}`);
  const digest = await globalThis.crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

function generateSalt(): string {
  const bytes = new Uint8Array(16);
  globalThis.crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function getLocalAccounts(): LocalAccount[] {
  try {
    const raw = localStorage.getItem(LOCAL_ACCOUNTS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function saveLocalAccounts(accounts: LocalAccount[]) {
  try {
    localStorage.setItem(LOCAL_ACCOUNTS_KEY, JSON.stringify(accounts));
  } catch {}
}

export function getLocalSessionUser(): AppUser | null {
  try {
    const raw = localStorage.getItem(SESSION_USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function setLocalSessionUser(user: AppUser | null) {
  try {
    if (user) {
      localStorage.setItem(SESSION_USER_KEY, JSON.stringify(user));
    } else {
      localStorage.removeItem(SESSION_USER_KEY);
    }
  } catch {}
}

export async function getCurrentUser(): Promise<AppUser | null> {
  const localUser = getLocalSessionUser();
  if (DEMO_MODE && (!localUser || localUser.isDemo)) return localUser || DEMO_USER;
  try {
    const res = await request<{ user: AppUser }>('/api/auth/me');
    setLocalSessionUser(res.user);
    return res.user;
  } catch (error) {
    if (error instanceof Error && error.message === 'Please sign in to continue.') {
      if (localUser && !localUser.isDemo) {
        setLocalSessionUser(null);
        return null;
      }
      return localUser || null;
    }
    if (localUser) return localUser;
    throw error;
  }
}

function normalizePhoneInput(value: string): string {
  const phone = value.trim().replace(/[\s().-]/g, '');
  return /^\+[1-9]\d{7,14}$/.test(phone) ? phone : '';
}

function normalizeLoginIdentifier(value: string): string {
  const email = value.trim().toLowerCase();
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 254) return email;
  return normalizePhoneInput(value);
}

export async function authenticate(identifier: string, password: string, mode: 'login' | 'register', verificationToken?: string) {
  const normalizedIdentifier = normalizeLoginIdentifier(identifier);
  const isPhoneIdentifier = normalizedIdentifier.startsWith('+');
  if (!normalizedIdentifier) throw new Error('Enter a valid email address or mobile number with its country code.');
  if (typeof password !== 'string' || password.length < (mode === 'register' ? 8 : 1) || password.length > 128) {
    throw new Error(mode === 'register' ? 'Use a password with at least 8 characters.' : 'Enter your password.');
  }

  try {
    const res = await request<{ user: AppUser }>(`/api/auth/${mode}`, {
      method: 'POST',
      body: JSON.stringify({ identifier: normalizedIdentifier, password, ...(verificationToken ? { verificationToken } : {}) }),
    });
    setLocalSessionUser(res.user);
    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
      try { window.dispatchEvent(new CustomEvent('depressoai_mood_updated')); } catch {}
    }
    return res;
  } catch (error) {
    const msg = error instanceof Error ? error.message : '';
    if ([
      'An account with that email already exists.',
      'An account with that email or mobile number already exists.',
      'That mobile number already has an account. Sign in instead.',
      'Email or password is incorrect.',
      'Enter a valid email address or mobile number with its country code.',
      'Use a password with at least 8 characters.',
      'Verify this mobile number before creating your account.',
    ].includes(msg)) throw error;
    if (isPhoneIdentifier) {
      throw new Error(mode === 'register'
        ? 'Mobile sign-up needs the live API and SMS verification service. Configure Twilio Verify and try again.'
        : 'Mobile sign-in needs the live API server. Start the backend or try again when the service is available.');
    }
  }

  const accounts = getLocalAccounts();
  const existingAccount = accounts.find((account) => account.email === normalizedIdentifier);
  if (mode === 'register') {
    if (existingAccount) throw new Error('An account with that email already exists.');
    const salt = generateSalt();
    const passwordHash = await hashLocalPassword(password, salt);
    const newAccount: LocalAccount = {
      id: `local-${Date.now()}`,
      email: normalizedIdentifier,
      passwordHash,
      salt,
      createdAt: new Date().toISOString(),
    };
    saveLocalAccounts([newAccount, ...accounts]);
    const user: AppUser = { id: newAccount.id, email: newAccount.email, isDemo: true };
    setLocalSessionUser(user);
    return { user, isLocalAccount: true };
  }

  const isPreSeeded =
    ((normalizedIdentifier === 'demo@depresso.ai' || normalizedIdentifier === 'demo@emotionvision.ai') &&
      (password === 'Password12345!' || password === 'Password123!' || password === 'demo123')) ||
    ((normalizedIdentifier === 'alex.wellness@depresso.ai' || normalizedIdentifier === 'alex.wellness@emotionvision.ai') &&
      (password === 'Password12345!' || password === 'Password123!' || password === 'alex123'));
  if (isPreSeeded) {
    const user: AppUser = { id: `preset-${normalizedIdentifier}`, email: normalizedIdentifier, isDemo: true };
    setLocalSessionUser(user);
    return { user, isLocalAccount: true };
  }
  if (!existingAccount) throw new Error('Email or password is incorrect.');
  if (existingAccount.passwordHash && existingAccount.salt) {
    const candidateHash = await hashLocalPassword(password, existingAccount.salt);
    if (candidateHash !== existingAccount.passwordHash) throw new Error('Email or password is incorrect.');
  } else if (existingAccount.password && existingAccount.password !== password) {
    throw new Error('Email or password is incorrect.');
  }
  const user: AppUser = { id: existingAccount.id, email: existingAccount.email, isDemo: true };
  setLocalSessionUser(user);
  return { user, isLocalAccount: true };
}

export async function sendPhoneSignUpCode(phone: string): Promise<void> {
  const normalizedPhone = normalizePhoneInput(phone);
  if (!normalizedPhone) throw new Error('Enter a valid mobile number with its country code, such as +14155552671.');
  await request<{ ok: boolean }>('/api/auth/phone/send-code', {
    method: 'POST',
    body: JSON.stringify({ phone: normalizedPhone }),
  });
}

export async function verifyPhoneSignUpCode(phone: string, code: string): Promise<string> {
  const normalizedPhone = normalizePhoneInput(phone);
  if (!normalizedPhone || !/^\d{4,10}$/.test(code.trim())) throw new Error('Enter the mobile number and verification code.');
  const result = await request<{ verificationToken: string }>('/api/auth/phone/verify-code', {
    method: 'POST',
    body: JSON.stringify({ phone: normalizedPhone, code: code.trim() }),
  });
  return result.verificationToken;
}

export async function requestPasswordReset(identifier: string): Promise<void> {
  const normalizedIdentifier = normalizeLoginIdentifier(identifier);
  if (!normalizedIdentifier) throw new Error('Enter your account email or mobile number with its country code.');
  await request<{ ok: boolean }>('/api/auth/password/forgot', {
    method: 'POST',
    body: JSON.stringify({ identifier: normalizedIdentifier }),
  });
}

export async function verifyPhoneResetCode(phone: string, code: string): Promise<string> {
  const normalizedPhone = normalizePhoneInput(phone);
  if (!normalizedPhone || !/^\d{4,10}$/.test(code.trim())) throw new Error('Enter the mobile number and verification code.');
  const result = await request<{ resetToken: string }>('/api/auth/phone/verify-reset-code', {
    method: 'POST',
    body: JSON.stringify({ phone: normalizedPhone, code: code.trim() }),
  });
  return result.resetToken;
}

export async function resetPassword(resetToken: string, newPassword: string): Promise<void> {
  if (!resetToken) throw new Error('This reset link is missing or invalid. Request a new one.');
  if (newPassword.length < 8 || newPassword.length > 128) throw new Error('Use a password with at least 8 characters.');
  await request<{ ok: boolean }>('/api/auth/password/reset', {
    method: 'POST',
    body: JSON.stringify({ resetToken, newPassword }),
  });
}

export async function getGoogleClientId(): Promise<string> {
  const res = await request<{ clientId: string }>('/api/auth/google/config');
  if (typeof res.clientId !== 'string' || !res.clientId) {
    throw new Error('Google sign-in is not configured on this deployment.');
  }
  return res.clientId;
}

export async function signInWithGoogle(credential: string): Promise<{ user: AppUser }> {
  const res = await request<{ user: AppUser }>('/api/auth/google', {
    method: 'POST',
    body: JSON.stringify({ credential }),
  });
  setLocalSessionUser(res.user);
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    try { window.dispatchEvent(new CustomEvent('depressoai_mood_updated')); } catch {}
  }
  return res;
}

export async function signOut() {
  const localUser = getLocalSessionUser();
  setLocalSessionUser(null);
  if (DEMO_MODE && (!localUser || localUser.isDemo)) return { ok: true };
  try {
    return await request<{ ok: boolean }>('/api/auth/logout', { method: 'POST' });
  } catch {
    return { ok: true };
  }
}

export async function getScreenings(): Promise<ScreeningRecord[]> {
  try {
    const res = await request<{ records: ScreeningRecord[] }>('/api/screenings');
    if (Array.isArray(res.records)) {
      writeDemoScreenings(res.records);
      return res.records;
    }
  } catch {
    // API offline or guest mode: fallback to local records
  }
  return readDemoScreenings();
}

export async function saveScreening(total: number, mood: number, anxiety: number): Promise<ScreeningRecord> {
  try {
    const res = await request<{ record: ScreeningRecord }>('/api/screenings', {
      method: 'POST',
      body: JSON.stringify({ total, mood, anxiety }),
    });
    const local = readDemoScreenings();
    writeDemoScreenings([res.record, ...local.filter((r) => r.id !== res.record.id)]);
    return res.record;
  } catch {
    // Backend offline or guest mode: save locally
    const record: ScreeningRecord = {
      id: `local-${Date.now()}-${Math.random().toString(36).slice(2)}`,
      timestamp: new Date().toISOString(),
      total,
      mood,
      anxiety,
    };
    writeDemoScreenings([record, ...readDemoScreenings()]);
    return record;
  }
}

export async function deleteScreening(id: string) {
  try {
    await request<{ ok: boolean }>(`/api/screenings/${encodeURIComponent(id)}`, { method: 'DELETE' });
  } catch {}
  writeDemoScreenings(readDemoScreenings().filter((record) => record.id !== id));
  return { ok: true };
}

export async function deleteAllScreenings() {
  try {
    await request<{ ok: boolean }>('/api/screenings', { method: 'DELETE' });
  } catch {}
  writeDemoScreenings([]);
  return { ok: true };
}

/** Clear DepressoAI demo data without touching browser data owned by other sites. */
export function clearLocalDemoData() {
  if (!DEMO_MODE) return;
  try {
    for (let index = localStorage.length - 1; index >= 0; index -= 1) {
      const key = localStorage.key(index);
      if (key?.startsWith('emotionvision_') || key?.startsWith('depressoai_')) localStorage.removeItem(key);
    }
  } catch {
    throw new Error('The browser could not clear local demo data. Check that local storage is available.');
  }
}
