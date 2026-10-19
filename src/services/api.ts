export interface AppUser {
  id: string;
  email: string;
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
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(typeof body.error === 'string' ? body.error : 'The request could not be completed.');
  return body as T;
}

export async function getCurrentUser(): Promise<AppUser | null> {
  if (DEMO_MODE) return DEMO_USER;
  try {
    return (await request<{ user: AppUser }>('/api/auth/me')).user;
  } catch (error) {
    if (error instanceof Error && error.message === 'Please sign in to continue.') return null;
    throw error;
  }
}

export async function authenticate(email: string, password: string, mode: 'login' | 'register') {
  if (DEMO_MODE) return { user: DEMO_USER };
  return request<{ user: AppUser }>(`/api/auth/${mode}`, {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
}

export async function signOut() {
  if (DEMO_MODE) return { ok: true };
  return request<{ ok: boolean }>('/api/auth/logout', { method: 'POST' });
}

export async function getScreenings() {
  if (DEMO_MODE) return readDemoScreenings();
  return (await request<{ records: ScreeningRecord[] }>('/api/screenings')).records;
}

export async function saveScreening(total: number, mood: number, anxiety: number) {
  if (DEMO_MODE) {
    const record: ScreeningRecord = {
      id: `demo-${Date.now()}-${Math.random().toString(36).slice(2)}`,
      timestamp: new Date().toISOString(),
      total,
      mood,
      anxiety,
    };
    writeDemoScreenings([record, ...readDemoScreenings()]);
    return record;
  }
  return (await request<{ record: ScreeningRecord }>('/api/screenings', {
    method: 'POST',
    body: JSON.stringify({ total, mood, anxiety }),
  })).record;
}

export async function deleteScreening(id: string) {
  if (DEMO_MODE) {
    writeDemoScreenings(readDemoScreenings().filter(record => record.id !== id));
    return { ok: true };
  }
  return request<{ ok: boolean }>(`/api/screenings/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export async function deleteAllScreenings() {
  if (DEMO_MODE) {
    writeDemoScreenings([]);
    return { ok: true };
  }
  return request<{ ok: boolean }>('/api/screenings', { method: 'DELETE' });
}

/** Clear EmotionVision demo data without touching browser data owned by other sites. */
export function clearLocalDemoData() {
  if (!DEMO_MODE) return;
  try {
    for (let index = localStorage.length - 1; index >= 0; index -= 1) {
      const key = localStorage.key(index);
      if (key?.startsWith('emotionvision_')) localStorage.removeItem(key);
    }
  } catch {
    throw new Error('The browser could not clear local demo data. Check that local storage is available.');
  }
}
