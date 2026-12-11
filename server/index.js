import 'dotenv/config';
import { createHmac, randomBytes, scrypt as scryptCallback, scryptSync, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { createServer } from 'node:http';
import { createReadStream, existsSync, statSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, resolve, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { MongoClient, ObjectId } from 'mongodb';
import { OAuth2Client } from 'google-auth-library';

const __dirname = fileURLToPath(new URL('.', import.meta.url));
const DIST_DIR = resolve(__dirname, '../dist');

const scrypt = promisify(scryptCallback);
const HOST = process.env.HOST ?? '0.0.0.0';
const PORT = Number(process.env.PORT ?? 8000);
const MONGODB_URI = process.env.MONGODB_URI;
const AUTH_SECRET = process.env.AUTH_SECRET;
const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID;
const googleAuthClient = new OAuth2Client();
const COOKIE_NAME = 'emotionvision_session';
const SESSION_SECONDS = 60 * 60 * 24 * 7;
const MAX_BODY_BYTES = 16 * 1024;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.wasm': 'application/wasm',
  '.ico': 'image/x-icon',
  '.webp': 'image/webp',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.txt': 'text/plain; charset=utf-8',
};

function serveStaticFile(res, filePath, isImmutable = false) {
  try {
    const ext = extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] ?? 'application/octet-stream';
    const cacheControl = isImmutable
      ? 'public, max-age=31536000, immutable'
      : ext === '.html'
      ? 'no-cache'
      : 'public, max-age=3600';

    res.writeHead(200, {
      'Content-Type': contentType,
      'Cache-Control': cacheControl,
      'X-Content-Type-Options': 'nosniff',
    });
    createReadStream(filePath).pipe(res);
  } catch {
    send(res, 500, { error: 'Failed to serve asset.' });
  }
}

if (!MONGODB_URI) throw new Error('MONGODB_URI is required. Copy .env.example to .env and configure it.');
if (!AUTH_SECRET || AUTH_SECRET.length < 32) throw new Error('AUTH_SECRET must contain at least 32 characters.');

function setupFallbackDb() {
  const DATA_DIR = resolve(__dirname, 'data');
  const DATA_FILE = resolve(DATA_DIR, 'depressoai_store.json');
  if (!existsSync(DATA_DIR)) mkdirSync(DATA_DIR, { recursive: true });

  let store = { users: [], screenings: [], moodEntries: [] };
  try {
    if (existsSync(DATA_FILE)) {
      store = JSON.parse(readFileSync(DATA_FILE, 'utf8'));
    }
  } catch {}

  function persist() {
    try {
      writeFileSync(DATA_FILE, JSON.stringify(store, null, 2), 'utf8');
    } catch (err) {
      console.error('Failed to persist fallback store:', err);
    }
  }

  // Pre-seed demo users if store is fresh
  if (!store.users || store.users.length === 0) {
    store.users = [];
    const seedAccounts = [
      'demo@depresso.ai',
      'demo@emotionvision.ai',
      'alex.wellness@depresso.ai',
      'alex.wellness@emotionvision.ai',
    ];
    for (const email of seedAccounts) {
      const salt = randomBytes(16).toString('hex');
      const passwordHash = scryptSync('Password12345!', salt, 64).toString('hex');
      store.users.push({
        _id: new ObjectId(),
        email,
        passwordHash,
        salt,
        createdAt: new Date().toISOString(),
      });
    }
    persist();
  }

  if (!store.screenings || store.screenings.length === 0) {
    store.screenings = [];
    const demoUser = store.users.find((u) => u.email === 'demo@emotionvision.ai');
    if (demoUser) {
      const demoScreeningSeeds = [
        { daysAgo: 14, mood: 3, anxiety: 4, total: 7 },
        { daysAgo: 11, mood: 3, anxiety: 3, total: 6 },
        { daysAgo: 9,  mood: 2, anxiety: 3, total: 5 },
        { daysAgo: 7,  mood: 2, anxiety: 2, total: 4 },
        { daysAgo: 5,  mood: 1, anxiety: 2, total: 3 },
        { daysAgo: 3,  mood: 1, anxiety: 1, total: 2 },
        { daysAgo: 1,  mood: 0, anxiety: 1, total: 1 },
        { daysAgo: 0,  mood: 1, anxiety: 0, total: 1 },
      ];
      for (const s of demoScreeningSeeds) {
        const d = new Date();
        d.setDate(d.getDate() - s.daysAgo);
        store.screenings.push({
          _id: new ObjectId(),
          userId: demoUser._id,
          mood: s.mood,
          anxiety: s.anxiety,
          total: s.total,
          createdAt: d.toISOString(),
        });
      }
    }
    const alexUser = store.users.find((u) => u.email === 'alex.wellness@emotionvision.ai');
    if (alexUser) {
      const alexScreeningSeeds = [
        { daysAgo: 6, mood: 1, anxiety: 1, total: 2 },
        { daysAgo: 3, mood: 0, anxiety: 1, total: 1 },
        { daysAgo: 0, mood: 0, anxiety: 0, total: 0 },
      ];
      for (const s of alexScreeningSeeds) {
        const d = new Date();
        d.setDate(d.getDate() - s.daysAgo);
        store.screenings.push({
          _id: new ObjectId(),
          userId: alexUser._id,
          mood: s.mood,
          anxiety: s.anxiety,
          total: s.total,
          createdAt: d.toISOString(),
        });
      }
    }
    persist();
  }

  if (!store.moodEntries || store.moodEntries.length === 0) {
    store.moodEntries = [];
    const demoUser = store.users.find((u) => u.email === 'demo@emotionvision.ai');
    if (demoUser) {
      const demoMoodSeeds = [
        { daysAgo: 0, mood: 'calm', intensity: 4, source: 'voice', notes: 'Morning voice reflection: Feeling centered after 10-minute mindfulness breathing.', tags: ['morning', 'breathwork', 'calm'] },
        { daysAgo: 0, mood: 'happy', intensity: 5, source: 'face', notes: 'Face analysis detected sustained genuine smiles during sprint demo.', tags: ['work', 'presentation', 'accomplishment'] },
        { daysAgo: 1, mood: 'anxious', intensity: 3, source: 'text', notes: 'Evening journal: Overwhelmed by project timelines, practiced 4-7-8 breathing.', tags: ['journaling', 'deadline', 'anxiety'] },
        { daysAgo: 2, mood: 'calm', intensity: 4, source: 'manual', notes: 'Took a brisk 30-minute walk through campus. Tension noticeably dissolved.', tags: ['exercise', 'nature', 'refresh'] },
        { daysAgo: 3, mood: 'excited', intensity: 5, source: 'voice', notes: 'Voice companion check-in: Received approval on the thesis abstract!', tags: ['academic', 'celebration', 'energy'] },
        { daysAgo: 5, mood: 'sad', intensity: 2, source: 'text', notes: 'Felt depleted and isolated. Listened to acoustic soundscapes before sleep.', tags: ['rest', 'low-energy', 'evening'] },
        { daysAgo: 6, mood: 'neutral', intensity: 3, source: 'face', notes: 'Midday webcam scan: Focused, neutral affective state with low blink strain.', tags: ['focus', 'routine', 'neutral'] },
        { daysAgo: 8, mood: 'anxious', intensity: 4, source: 'voice', notes: 'Elevated vocal pitch and speech rate detected. Recommended box breathing.', tags: ['morning', 'stress', 'voice-companion'] },
        { daysAgo: 10, mood: 'happy', intensity: 4, source: 'manual', notes: 'Coffee with friends and family. Social connection energized me.', tags: ['social', 'gratitude', 'recharge'] },
        { daysAgo: 12, mood: 'calm', intensity: 4, source: 'text', notes: 'Completed bedtime body scan meditation. Sleeping better this week.', tags: ['sleep', 'meditation', 'wellness'] },
        { daysAgo: 13, mood: 'anxious', intensity: 3, source: 'face', notes: 'Slight furrowing detected during exam prep. Prompted micro-break.', tags: ['study', 'fatigue'] },
      ];
      for (const m of demoMoodSeeds) {
        const d = new Date();
        d.setDate(d.getDate() - m.daysAgo);
        store.moodEntries.push({
          _id: new ObjectId(),
          userId: demoUser._id,
          date: d.toISOString().slice(0, 10),
          mood: m.mood,
          intensity: m.intensity,
          notes: m.notes,
          tags: m.tags,
          source: m.source,
          createdAt: d.toISOString(),
        });
      }
    }
    const alexUser = store.users.find((u) => u.email === 'alex.wellness@emotionvision.ai');
    if (alexUser) {
      const alexMoodSeeds = [
        { daysAgo: 2, mood: 'calm', intensity: 5, source: 'face', notes: 'Baseline check-in before clinical session.', tags: ['clinical', 'calm'] },
        { daysAgo: 0, mood: 'happy', intensity: 4, source: 'voice', notes: 'Client session completed successfully.', tags: ['session', 'positive'] },
      ];
      for (const m of alexMoodSeeds) {
        const d = new Date();
        d.setDate(d.getDate() - m.daysAgo);
        store.moodEntries.push({
          _id: new ObjectId(),
          userId: alexUser._id,
          date: d.toISOString().slice(0, 10),
          mood: m.mood,
          intensity: m.intensity,
          notes: m.notes,
          tags: m.tags,
          source: m.source,
          createdAt: d.toISOString(),
        });
      }
    }
    persist();
  }

  const usersCollection = {
    async createIndex() {},
    async findOne(query) {
      if (query._id) {
        const idStr = query._id.toString();
        return store.users.find((u) => u._id.toString() === idStr) || null;
      }
      if (query.googleSub) {
        return store.users.find((u) => u.googleSub === query.googleSub) || null;
      }
      if (query.email) {
        return store.users.find((u) => u.email.toLowerCase() === query.email.toLowerCase()) || null;
      }
      return null;
    },
    async updateOne(query, update) {
      const user = query.googleSub
        ? store.users.find((u) => u.googleSub === query.googleSub)
        : query._id
        ? store.users.find((u) => u._id.toString() === query._id.toString())
        : query.email
        ? store.users.find((u) => u.email.toLowerCase() === query.email.toLowerCase())
        : null;
      if (!user) return { matchedCount: 0, modifiedCount: 0 };
      Object.assign(user, update.$set ?? {});
      persist();
      return { matchedCount: 1, modifiedCount: 1 };
    },
    async insertOne(doc) {
      if (store.users.some((u) => u.email.toLowerCase() === doc.email.toLowerCase())) {
        const err = new Error('An account with that email already exists.');
        err.code = 11000;
        throw err;
      }
      const _id = new ObjectId();
      const user = { ...doc, _id, createdAt: doc.createdAt?.toISOString?.() ?? new Date().toISOString() };
      store.users.push(user);
      persist();
      return { insertedId: _id };
    },
  };

  const screeningsCollection = {
    async createIndex() {},
    find(query) {
      const userIdStr = query.userId?.toString();
      let records = (store.screenings || []).filter((s) => s.userId.toString() === userIdStr);
      return {
        sort() {
          records.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
          return this;
        },
        limit(n) {
          records = records.slice(0, n);
          return this;
        },
        async toArray() {
          return records.map((r) => ({ ...r, createdAt: new Date(r.createdAt) }));
        },
      };
    },
    async insertOne(doc) {
      const _id = new ObjectId();
      const record = { ...doc, _id, createdAt: doc.createdAt?.toISOString?.() ?? new Date().toISOString() };
      if (!store.screenings) store.screenings = [];
      store.screenings.push(record);
      persist();
      return { insertedId: _id };
    },
    async deleteMany(query) {
      const userIdStr = query.userId?.toString();
      store.screenings = (store.screenings || []).filter((s) => s.userId.toString() !== userIdStr);
      persist();
      return { deletedCount: 1 };
    },
    async deleteOne(query) {
      const idStr = query._id?.toString();
      const userIdStr = query.userId?.toString();
      store.screenings = (store.screenings || []).filter(
        (s) => !(s._id.toString() === idStr && s.userId.toString() === userIdStr)
      );
      persist();
      return { deletedCount: 1 };
    },
  };

  const moodEntriesCollection = {
    async createIndex() {},
    find(query) {
      const userIdStr = query.userId?.toString();
      let records = (store.moodEntries || []).filter((m) => m.userId.toString() === userIdStr);
      return {
        sort() {
          records.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
          return this;
        },
        limit(n) {
          records = records.slice(0, n);
          return this;
        },
        async toArray() {
          return records.map((r) => ({ ...r, createdAt: new Date(r.createdAt) }));
        },
      };
    },
    async insertOne(doc) {
      const _id = new ObjectId();
      const record = { ...doc, _id, createdAt: doc.createdAt?.toISOString?.() ?? new Date().toISOString() };
      if (!store.moodEntries) store.moodEntries = [];
      store.moodEntries.push(record);
      persist();
      return { insertedId: _id };
    },
    async deleteMany(query) {
      const userIdStr = query.userId?.toString();
      store.moodEntries = (store.moodEntries || []).filter((m) => m.userId.toString() !== userIdStr);
      persist();
      return { deletedCount: 1 };
    },
    async deleteOne(query) {
      const idStr = query._id?.toString();
      const userIdStr = query.userId?.toString();
      store.moodEntries = (store.moodEntries || []).filter(
        (m) => !(m._id.toString() === idStr && m.userId.toString() === userIdStr)
      );
      persist();
      return { deletedCount: 1 };
    },
  };

  return { users: usersCollection, screenings: screeningsCollection, moodEntries: moodEntriesCollection };
}

let mongo = null;
let db = null;
let users;
let screenings;
let moodEntries;
let isMongoConnected = false;

try {
  mongo = new MongoClient(MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
  await mongo.connect();
  db = mongo.db();
  users = db.collection('users');
  screenings = db.collection('screenings');
  moodEntries = db.collection('mood_entries');
  await Promise.all([
    users.createIndex({ email: 1 }, { unique: true }),
    users.createIndex({ googleSub: 1 }, { unique: true, sparse: true }),
    screenings.createIndex({ userId: 1, createdAt: -1 }),
    moodEntries.createIndex({ userId: 1, createdAt: -1 }),
  ]);
  isMongoConnected = true;
  console.log('✅ Connected to MongoDB Atlas successfully.');
} catch (mongoError) {
  if (process.env.VERCEL) {
    throw new Error(`MongoDB is required for Vercel API routes: ${mongoError.message}`);
  }
  const hostMatch = MONGODB_URI.match(/@([^/?]+)/);
  const host = hostMatch ? hostMatch[1] : 'MongoDB Cluster';
  console.warn('\n======================================================');
  console.warn('⚠️  MONGODB CONNECTION NOTICE:');
  console.warn(`   Could not establish direct connection to: ${host}`);
  console.warn(`   Detail: ${mongoError.message}`);
  console.warn('   👉 Action: To store directly in MongoDB Atlas:');
  console.warn('      1. Go to cloud.mongodb.com -> Security -> Network Access');
  console.warn('      2. Add IP Address: 0.0.0.0/0 (Allow from Anywhere)');
  console.warn('   Running on persistent local store so API & storage remain 100% active.');
  console.warn('======================================================\n');

  const fallback = setupFallbackDb();
  users = fallback.users;
  screenings = fallback.screenings;
  moodEntries = fallback.moodEntries;
}

const authAttempts = new Map();

function send(res, status, body, extraHeaders = {}) {
  const payload = body === null ? '' : JSON.stringify(body);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    'X-Frame-Options': 'DENY',
    ...extraHeaders,
  });
  res.end(payload);
}

function cookieHeader(token, maxAge = SESSION_SECONDS) {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  return `${COOKIE_NAME}=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${maxAge}${secure}`;
}

function signSession(userId) {
  const payload = Buffer.from(JSON.stringify({ sub: userId, exp: Math.floor(Date.now() / 1000) + SESSION_SECONDS })).toString('base64url');
  const signature = createHmac('sha256', AUTH_SECRET).update(payload).digest('base64url');
  return `${payload}.${signature}`;
}

function readCookie(req, name) {
  const cookie = req.headers.cookie?.split(';').map((part) => part.trim()).find((part) => part.startsWith(`${name}=`));
  return cookie ? decodeURIComponent(cookie.slice(name.length + 1)) : null;
}

function getSessionUserId(req) {
  const token = readCookie(req, COOKIE_NAME);
  if (!token) return null;
  const [payload, signature] = token.split('.');
  if (!payload || !signature) return null;
  const expected = createHmac('sha256', AUTH_SECRET).update(payload).digest();
  let provided;
  try { provided = Buffer.from(signature, 'base64url'); } catch { return null; }
  if (provided.length !== expected.length || !timingSafeEqual(provided, expected)) return null;
  try {
    const session = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (typeof session.sub !== 'string' || session.exp < Math.floor(Date.now() / 1000)) return null;
    return ObjectId.isValid(session.sub) ? new ObjectId(session.sub) : null;
  } catch { return null; }
}

async function readJson(req) {
  let parsedBody;
  try {
    parsedBody = req.body;
  } catch {
    throw Object.assign(new Error('Request body must be valid JSON.'), { status: 400 });
  }
  if (parsedBody !== undefined && parsedBody !== null) {
    if (typeof parsedBody === 'object' && !Buffer.isBuffer(parsedBody)) {
      if (Buffer.byteLength(JSON.stringify(parsedBody), 'utf8') > MAX_BODY_BYTES) {
        throw Object.assign(new Error('Request body is too large.'), { status: 413 });
      }
      return parsedBody;
    }
    const parsedText = Buffer.isBuffer(parsedBody) ? parsedBody.toString('utf8') : parsedBody;
    if (typeof parsedText !== 'string') {
      throw Object.assign(new Error('Request body must be valid JSON.'), { status: 400 });
    }
    if (Buffer.byteLength(parsedText, 'utf8') > MAX_BODY_BYTES) {
      throw Object.assign(new Error('Request body is too large.'), { status: 413 });
    }
    try { return JSON.parse(parsedText || '{}'); }
    catch { throw Object.assign(new Error('Request body must be valid JSON.'), { status: 400 }); }
  }

  const chunks = [];
  let bytes = 0;
  for await (const chunk of req) {
    bytes += chunk.length;
    if (bytes > MAX_BODY_BYTES) throw Object.assign(new Error('Request body is too large.'), { status: 413 });
    chunks.push(chunk);
  }
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'); }
  catch { throw Object.assign(new Error('Request body must be valid JSON.'), { status: 400 }); }
}

async function requireUser(req, res) {
  const userId = getSessionUserId(req);
  if (!userId) {
    send(res, 401, { error: 'Please sign in to continue.' });
    return null;
  }
  const user = await users.findOne({ _id: userId }, { projection: { email: 1, displayName: 1 } });
  if (!user) {
    send(res, 401, { error: 'Please sign in to continue.' });
    return null;
  }
  return user;
}

function allowAuthAttempt(req, res) {
  const now = Date.now();
  const key = req.socket.remoteAddress ?? 'unknown';
  const current = authAttempts.get(key);
  if (!current || now - current.startedAt > 60_000) {
    authAttempts.set(key, { startedAt: now, count: 1 });
    return true;
  }
  current.count += 1;
  if (current.count <= 10) return true;
  send(res, 429, { error: 'Too many sign-in attempts. Please try again in a minute.' });
  return false;
}

function isSameOriginRequest(req) {
  // The custom header cannot be sent by a cross-origin browser form or fetch without CORS.
  return req.headers['x-requested-with'] === 'emotionvision-app';
}

async function handleApiRequest(req, res) {
  const url = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`);
  const method = req.method ?? 'GET';

  try {
    if (method === 'GET' && url.pathname === '/api/health') {
      let mongoHealthy = false;
      if (isMongoConnected && db) {
        try {
          await db.command({ ping: 1 });
          mongoHealthy = true;
        } catch {
          mongoHealthy = false;
        }
      }
      return send(res, 200, {
        ok: true,
        database: mongoHealthy ? 'mongodb-atlas' : 'local-persistent-fallback',
        mongoConnected: mongoHealthy,
      });
    }

    if (method === 'GET' && url.pathname === '/api/auth/google/config') {
      if (!GOOGLE_CLIENT_ID) {
        return send(res, 503, { error: 'Google sign-in is not configured on this deployment.' });
      }
      return send(res, 200, { clientId: GOOGLE_CLIENT_ID });
    }

    if (method === 'POST' && ['/api/auth/register', '/api/auth/login', '/api/auth/logout', '/api/auth/google'].includes(url.pathname) && !isSameOriginRequest(req)) {
      return send(res, 403, { error: 'Request could not be verified.' });
    }

    if (method === 'POST' && url.pathname === '/api/auth/register') {
      if (!allowAuthAttempt(req, res)) return;
      const { email, password } = await readJson(req);
      const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail) || normalizedEmail.length > 254) {
        return send(res, 400, { error: 'Enter a valid email address.' });
      }
      if (typeof password !== 'string' || password.length < 4 || password.length > 128) {
        return send(res, 400, { error: 'Use a password of at least 4 characters.' });
      }
      const salt = randomBytes(16).toString('hex');
      const passwordHash = (await scrypt(password, salt, 64)).toString('hex');
      try {
        const result = await users.insertOne({ email: normalizedEmail, passwordHash, salt, createdAt: new Date() });
        const user = { id: result.insertedId.toString(), email: normalizedEmail };
        return send(res, 201, { user }, { 'Set-Cookie': cookieHeader(signSession(user.id)) });
      } catch (error) {
        if (error?.code === 11000) return send(res, 409, { error: 'An account with that email already exists.' });
        throw error;
      }
    }

    if (method === 'POST' && url.pathname === '/api/auth/login') {
      if (!allowAuthAttempt(req, res)) return;
      const { email, password } = await readJson(req);
      const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
      const userDoc = await users.findOne({ email: normalizedEmail });
      if (!userDoc || typeof password !== 'string' || typeof userDoc.passwordHash !== 'string' || typeof userDoc.salt !== 'string') {
        return send(res, 401, { error: 'Email or password is incorrect.' });
      }
      const candidate = (await scrypt(password, userDoc.salt, 64));
      const saved = Buffer.from(userDoc.passwordHash, 'hex');
      if (candidate.length !== saved.length || !timingSafeEqual(candidate, saved)) {
        return send(res, 401, { error: 'Email or password is incorrect.' });
      }
      const user = { id: userDoc._id.toString(), email: userDoc.email };
      return send(res, 200, { user }, { 'Set-Cookie': cookieHeader(signSession(user.id)) });
    }

    if (method === 'POST' && url.pathname === '/api/auth/google') {
      if (!allowAuthAttempt(req, res)) return;
      if (!GOOGLE_CLIENT_ID) return send(res, 503, { error: 'Google sign-in is not configured on this deployment.' });
      const { credential } = await readJson(req);
      if (typeof credential !== 'string' || credential.length < 100 || credential.length > 12_000) {
        return send(res, 400, { error: 'Google did not return a valid sign-in credential.' });
      }

      let googleUser;
      try {
        const ticket = await googleAuthClient.verifyIdToken({ idToken: credential, audience: GOOGLE_CLIENT_ID });
        const payload = ticket.getPayload();
        if (!payload?.sub || typeof payload.email !== 'string' || payload.email_verified !== true) {
          return send(res, 401, { error: 'Google could not verify this account email.' });
        }
        googleUser = {
          googleSub: payload.sub,
          email: payload.email.trim().toLowerCase(),
          displayName: typeof payload.name === 'string' ? payload.name.slice(0, 80) : '',
        };
      } catch {
        return send(res, 401, { error: 'Google sign-in could not be verified. Please try again.' });
      }

      let userDoc = await users.findOne({ googleSub: googleUser.googleSub });
      if (!userDoc) {
        const existingEmailUser = await users.findOne({ email: googleUser.email });
        if (existingEmailUser?.googleSub && existingEmailUser.googleSub !== googleUser.googleSub) {
          return send(res, 409, { error: 'This email is already linked to a different Google account.' });
        }
        if (existingEmailUser) {
          await users.updateOne(
            { _id: existingEmailUser._id },
            { $set: { googleSub: googleUser.googleSub, displayName: existingEmailUser.displayName || googleUser.displayName } },
          );
          userDoc = { ...existingEmailUser, googleSub: googleUser.googleSub, displayName: existingEmailUser.displayName || googleUser.displayName };
        } else {
          const result = await users.insertOne({
            email: googleUser.email,
            googleSub: googleUser.googleSub,
            displayName: googleUser.displayName,
            createdAt: new Date(),
          });
          userDoc = { _id: result.insertedId, ...googleUser };
        }
      }

      const user = {
        id: userDoc._id.toString(),
        email: userDoc.email,
        ...(userDoc.displayName ? { displayName: userDoc.displayName } : {}),
      };
      return send(res, 200, { user }, { 'Set-Cookie': cookieHeader(signSession(user.id)) });
    }

    if (method === 'POST' && url.pathname === '/api/auth/logout') {
      return send(res, 200, { ok: true }, { 'Set-Cookie': cookieHeader('', 0) });
    }

    if (method === 'GET' && url.pathname === '/api/auth/me') {
      const user = await requireUser(req, res);
      if (!user) return;
      return send(res, 200, { user: { id: user._id.toString(), email: user.email, ...(user.displayName ? { displayName: user.displayName } : {}) } });
    }

    if (url.pathname === '/api/screenings') {
      const user = await requireUser(req, res);
      if (!user) return;
      if (method === 'GET') {
        const records = await screenings.find({ userId: user._id }).sort({ createdAt: -1 }).limit(100).toArray();
        return send(res, 200, { records: records.map((record) => ({
          id: record._id.toString(),
          timestamp: record.createdAt.toISOString(),
          total: record.total,
          mood: record.mood,
          anxiety: record.anxiety,
        })) });
      }
      if (method === 'POST') {
        if (!isSameOriginRequest(req)) return send(res, 403, { error: 'Request could not be verified.' });
        const { total, mood, anxiety } = await readJson(req);
        if (![total, mood, anxiety].every(Number.isInteger) || mood < 0 || mood > 6 || anxiety < 0 || anxiety > 6 || total !== mood + anxiety) {
          return send(res, 400, { error: 'Screening scores are invalid.' });
        }
        const record = { userId: user._id, total, mood, anxiety, createdAt: new Date() };
        const result = await screenings.insertOne(record);
        return send(res, 201, { record: { id: result.insertedId.toString(), timestamp: record.createdAt.toISOString(), total, mood, anxiety } });
      }
      if (method === 'DELETE') {
        if (!isSameOriginRequest(req)) return send(res, 403, { error: 'Request could not be verified.' });
        await screenings.deleteMany({ userId: user._id });
        return send(res, 200, { ok: true });
      }
    }

    const screeningMatch = url.pathname.match(/^\/api\/screenings\/([a-f\d]{24})$/i);
    if (method === 'DELETE' && screeningMatch) {
      if (!isSameOriginRequest(req)) return send(res, 403, { error: 'Request could not be verified.' });
      const user = await requireUser(req, res);
      if (!user) return;
      await screenings.deleteOne({ _id: new ObjectId(screeningMatch[1]), userId: user._id });
      return send(res, 200, { ok: true });
    }

    if (url.pathname === '/api/mood-entries') {
      const user = await requireUser(req, res);
      if (!user) return;
      if (method === 'GET') {
        const records = await moodEntries.find({ userId: user._id }).sort({ createdAt: -1 }).limit(200).toArray();
        return send(res, 200, {
          entries: records.map((record) => ({
            id: record._id.toString(),
            date: record.date ?? (record.createdAt ? record.createdAt.toISOString().split('T')[0] : ''),
            timestamp: record.createdAt?.toISOString?.() ?? new Date().toISOString(),
            mood: record.mood,
            intensity: record.intensity,
            notes: record.notes ?? '',
            tags: Array.isArray(record.tags) ? record.tags : [],
            source: record.source ?? 'manual',
          })),
        });
      }
      if (method === 'POST') {
        if (!isSameOriginRequest(req)) return send(res, 403, { error: 'Request could not be verified.' });
        const { mood, intensity, notes, tags, source, date } = await readJson(req);
        const validMoods = ['happy', 'sad', 'angry', 'neutral', 'fearful', 'surprised', 'disgusted', 'anxious', 'excited', 'calm'];
        if (typeof mood !== 'string' || !validMoods.includes(mood)) {
          return send(res, 400, { error: 'Invalid mood specified.' });
        }
        if (!Number.isInteger(intensity) || intensity < 1 || intensity > 5) {
          return send(res, 400, { error: 'Mood intensity must be an integer between 1 and 5.' });
        }
        const validSources = ['face', 'text', 'voice', 'manual'];
        const normalizedSource = typeof source === 'string' && validSources.includes(source) ? source : 'manual';
        const normalizedNotes = typeof notes === 'string' ? notes.slice(0, 1000) : '';
        const normalizedTags = Array.isArray(tags) ? tags.filter((t) => typeof t === 'string').slice(0, 20) : [];
        const isoDate = typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : new Date().toISOString().split('T')[0];
        const record = {
          userId: user._id,
          date: isoDate,
          mood,
          intensity,
          notes: normalizedNotes,
          tags: normalizedTags,
          source: normalizedSource,
          createdAt: new Date(),
        };
        const result = await moodEntries.insertOne(record);
        return send(res, 201, {
          entry: {
            id: result.insertedId.toString(),
            date: record.date,
            timestamp: record.createdAt.toISOString(),
            mood: record.mood,
            intensity: record.intensity,
            notes: record.notes,
            tags: record.tags,
            source: record.source,
          },
        });
      }
      if (method === 'DELETE') {
        if (!isSameOriginRequest(req)) return send(res, 403, { error: 'Request could not be verified.' });
        await moodEntries.deleteMany({ userId: user._id });
        return send(res, 200, { ok: true });
      }
    }

    const moodMatch = url.pathname.match(/^\/api\/mood-entries\/([a-f\d]{24})$/i);
    if (method === 'DELETE' && moodMatch) {
      if (!isSameOriginRequest(req)) return send(res, 403, { error: 'Request could not be verified.' });
      const user = await requireUser(req, res);
      if (!user) return;
      await moodEntries.deleteOne({ _id: new ObjectId(moodMatch[1]), userId: user._id });
      return send(res, 200, { ok: true });
    }

    // Serve static files from dist/ when built for production
    if (method === 'GET' && !url.pathname.startsWith('/api/') && existsSync(DIST_DIR)) {
      const relativePath = decodeURIComponent(url.pathname.replace(/^\/+/, ''));
      const filePath = resolve(DIST_DIR, relativePath);

      if ((filePath === DIST_DIR || filePath.startsWith(DIST_DIR + sep)) && existsSync(filePath) && statSync(filePath).isFile()) {
        const isAsset = relativePath.startsWith('assets/');
        return serveStaticFile(res, filePath, isAsset);
      }

      // Single Page Application (SPA) fallback to index.html for client-side routing
      const indexPath = join(DIST_DIR, 'index.html');
      if (existsSync(indexPath)) {
        return serveStaticFile(res, indexPath, false);
      }
    }

    return send(res, 404, { error: 'Not found.' });
  } catch (error) {
    console.error('Request failed:', error?.message ?? 'Unknown error');
    return send(res, error?.status ?? 500, { error: error?.status ? error.message : 'The request could not be completed.' });
  }
}

export { handleApiRequest };

if (!process.env.VERCEL) {
  const app = createServer(handleApiRequest);
  app.listen(PORT, HOST, () => {
    console.log(`EmotionVision API listening on http://${HOST}:${PORT}`);
  });

  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.on(signal, async () => {
      app.close();
      await mongo?.close();
      process.exit(0);
    });
  }
}
