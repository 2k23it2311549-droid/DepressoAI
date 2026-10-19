import 'dotenv/config';
import { createHmac, randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { createServer } from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { join, resolve, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { MongoClient, ObjectId } from 'mongodb';

const __dirname = fileURLToPath(new URL('.', import.meta.url));
const DIST_DIR = resolve(__dirname, '../dist');

const scrypt = promisify(scryptCallback);
const HOST = process.env.HOST ?? '0.0.0.0';
const PORT = Number(process.env.PORT ?? 8000);
const MONGODB_URI = process.env.MONGODB_URI;
const AUTH_SECRET = process.env.AUTH_SECRET;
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

const mongo = new MongoClient(MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
await mongo.connect();
const db = mongo.db();
const users = db.collection('users');
const screenings = db.collection('screenings');
const moodEntries = db.collection('mood_entries');
await Promise.all([
  users.createIndex({ email: 1 }, { unique: true }),
  screenings.createIndex({ userId: 1, createdAt: -1 }),
  moodEntries.createIndex({ userId: 1, createdAt: -1 }),
]);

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
  const user = await users.findOne({ _id: userId }, { projection: { email: 1 } });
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

const app = createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`);
  const method = req.method ?? 'GET';

  try {
    if (method === 'GET' && url.pathname === '/api/health') {
      await db.command({ ping: 1 });
      return send(res, 200, { ok: true });
    }

    if (method === 'POST' && ['/api/auth/register', '/api/auth/login', '/api/auth/logout'].includes(url.pathname) && !isSameOriginRequest(req)) {
      return send(res, 403, { error: 'Request could not be verified.' });
    }

    if (method === 'POST' && url.pathname === '/api/auth/register') {
      if (!allowAuthAttempt(req, res)) return;
      const { email, password } = await readJson(req);
      const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail) || normalizedEmail.length > 254) {
        return send(res, 400, { error: 'Enter a valid email address.' });
      }
      if (typeof password !== 'string' || password.length < 12 || password.length > 128) {
        return send(res, 400, { error: 'Use a password between 12 and 128 characters.' });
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
      if (!userDoc || typeof password !== 'string') return send(res, 401, { error: 'Email or password is incorrect.' });
      const candidate = (await scrypt(password, userDoc.salt, 64));
      const saved = Buffer.from(userDoc.passwordHash, 'hex');
      if (candidate.length !== saved.length || !timingSafeEqual(candidate, saved)) {
        return send(res, 401, { error: 'Email or password is incorrect.' });
      }
      const user = { id: userDoc._id.toString(), email: userDoc.email };
      return send(res, 200, { user }, { 'Set-Cookie': cookieHeader(signSession(user.id)) });
    }

    if (method === 'POST' && url.pathname === '/api/auth/logout') {
      return send(res, 200, { ok: true }, { 'Set-Cookie': cookieHeader('', 0) });
    }

    if (method === 'GET' && url.pathname === '/api/auth/me') {
      const user = await requireUser(req, res);
      if (!user) return;
      return send(res, 200, { user: { id: user._id.toString(), email: user.email } });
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

      if (filePath.startsWith(DIST_DIR) && existsSync(filePath) && statSync(filePath).isFile()) {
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
});

app.listen(PORT, HOST, () => {
  console.log(`EmotionVision API listening on http://${HOST}:${PORT}`);
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, async () => {
    app.close();
    await mongo.close();
    process.exit(0);
  });
}
