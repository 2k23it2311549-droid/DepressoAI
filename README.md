# DepressoAI 🧠🌿
### Privacy-First On-Device Multimodal Mental Wellness Companion

A modern, responsive, privacy-first mental wellness web application built with **React 19**, **TypeScript**, **Vite 8**, **Tailwind CSS v4**, **Three.js**, **Recharts**, and **@huggingface/transformers (ONNX/WASM)**.

DepressoAI combines **on-device facial expression reflection** (MediaPipe + FER2013 ONNX), **on-device text emotion analysis** (DistilRoBERTa ONNX), **on-device voice companion** (Wav2Vec2 speech-emotion classification + Whisper-tiny transcription + transcript sentiment + empathetic TTS), a PHQ-4 self-report check-in, mood journaling, guided breathing, and optional MongoDB-backed score history. AI labels are estimates and do not assess or diagnose mental health.

For complete project details and step-by-step setup, see the [Project Guide](PROJECT_GUIDE.md).

---

## ✨ Key Technical Features

- **100% On-Device Edge AI (Zero Raw Media Egress)**: Webcam snapshots, uploaded portraits, typed reflections, and microphone audio are processed locally inside dedicated browser Web Workers (`faceEmotionWorker.ts`, `emotionWorker.ts`, `whisperWorker.ts`).
- **Cold-Start Latency Optimization & OPFS Caching**:
  - `env.cacheDir = 'depressoai-models'` persists ONNX weights in the browser's Origin Private File System (OPFS) so repeat sessions skip model downloads.
  - MediaPipe `FaceDetector` is cached as a singleton (never closed between analyses), and Web Workers are warmed up eagerly on page mount.
  - Blank/too-dark frames and frames with no detected face are rejected before inference to prevent false predictions.
- **Voice Emotion Reflection**:
  - Uses an **on-device quantized Wav2Vec2 speech-emotion classifier** on the recorded waveform, then combines it with transcript sentiment when speech text is available. Web Speech API provides a fast transcript; on-device quantized Whisper-tiny (`onnx-community/whisper-tiny.en`) is the fallback. Basic Web Audio volume and speech-rate metrics provide context, not the emotion prediction by themselves.
- **Resilient Auth & Dual-Store Persistence**:
  - Zero-framework Node.js HTTP server (`server/index.js`) with `scrypt` password hashing, `HttpOnly; SameSite=Strict` HMAC-SHA256 cookies, CSRF header validation, per-IP rate limiting, and automatic local JSON fallback if MongoDB Atlas is unreachable.

---

## 🚀 How to Run Locally

### Prerequisites
- [Node.js](https://nodejs.org/) (version 20.19 or higher; CI runs Node 22)
- [VS Code](https://code.visualstudio.com/) (optional)

### 1. Install Dependencies
```bash
npm install
```

### 2. Run the Development Server
```bash
npm run dev
```
Open `http://localhost:5173` in your browser.

---

## 🛠️ Available Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Starts Vite dev server with HMR at `http://localhost:5173` |
| `npm run dev:server` | Starts the Node.js + MongoDB API on `http://127.0.0.1:8000` with watch mode |
| `npm run start:server` | Starts the API server without file watching |
| `npm run lint` | Runs `oxlint` across `src/` |
| `npm test` | Runs unit & integration tests (`tests/*.test.mjs` and `server/test-backend.mjs`) via `node --test` |
| `npm run test:backend` | Runs backend API integration tests (requires `MONGODB_URI` and `AUTH_SECRET`) |
| `npm run build` | Type-checks (`tsc -b`) and builds the production bundle into `dist/` |
| `npm run preview` | Previews the production build locally |
| `npm run eval:fer2013` | Evaluates the FER2013 ONNX model against a prepared test split |

The GitHub Actions workflow always runs lint, tests, and build on `main`. Vercel handles the active deployment. GitHub Pages is an optional second host; to enable it, first set **Settings → Pages → Build and deployment → Source** to **GitHub Actions**, then add the repository Actions variable `ENABLE_GITHUB_PAGES=true`.

---

## Local Demo Mode

The default demo runs without MongoDB or the API server. Set `VITE_DEMO_MODE=true` in `.env` (copy `.env.example` if needed), then run `npm run dev` and open `http://localhost:5173`. Demo profile, preferences, manual mood entries, saved reflection summaries, and explicitly saved PHQ-4 summaries stay in browser `localStorage` (with salted SHA-256 hashing for local offline accounts). Individual PHQ-4 answers are kept in page memory and are not saved. Use **Settings → Clear All Local Demo Data** to remove local demo records.

Face, text, and voice models run in the browser. First use downloads quantized model weights and MediaPipe WASM/TFLite assets from public hosts and caches them in OPFS; captured images, audio, and typed text are not sent to the app server. Emotion labels are estimates, not mental-health diagnoses.

---

## MongoDB Backend Setup

The PHQ-4 check-in and mood history can optionally sync to MongoDB. Saving requires an account. The database stores only scores, mood metadata, and server timestamps; individual PHQ-4 answers and raw media are never persisted.

1. Start MongoDB Community locally, or create an Atlas cluster and database user ([MongoDB Node.js Driver](https://www.mongodb.com/docs/drivers/node/current/)).
2. Copy `.env.example` to `.env`. For Atlas, replace `MONGODB_URI` with your private connection URI. Keep `.env` out of source control.
3. Generate a unique session secret (`>= 32` characters):
   ```bash
   node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
   ```
   and set it as `AUTH_SECRET` in `.env`.
4. In one terminal run `npm run dev:server`; in another run `npm run dev`.
5. Open `http://localhost:5173`, complete a check-in, and create an account to save it. `GET /api/health` checks live database connectivity.

If MongoDB Atlas is unreachable during local development, `server/index.js` falls back to a local JSON store (`server/data/depressoai_store.json`). Vercel API routes require MongoDB because function filesystems are not persistent. Set a strong unique `AUTH_SECRET` and a valid `MONGODB_URI` in Vercel before enabling account sign-in or cloud history.

### Google sign-in

The login page uses Google's Identity Services button. The browser sends Google's signed ID token to `/api/auth/google`; the server verifies it against `GOOGLE_CLIENT_ID`, then issues the same secure session cookie used by password sign-in. Google sign-in requires the Vercel API function and MongoDB backend, so it is unavailable on static-only hosts such as GitHub Pages.

1. In Google Cloud Console, create an OAuth client with application type **Web application**. Add `http://localhost:5173` as an authorized JavaScript origin and add the deployed Vercel domain (and any custom domain) before launch.
2. Copy the Web client ID into local `.env` as `GOOGLE_CLIENT_ID`.
3. In Vercel project settings, add `GOOGLE_CLIENT_ID`, `MONGODB_URI`, and a unique `AUTH_SECRET` (at least 32 characters) to the environments where the app is deployed. Do not put `AUTH_SECRET` or the MongoDB URI in any `VITE_` variable.
4. Redeploy the Vercel project. The Google button appears when the server has a client ID configured.

Google accounts are keyed by Google's stable subject ID. If a Google account presents a verified email already used by an app account, the server links it to that account.

### Email/mobile accounts and password recovery

The account page supports Google sign-in, email-and-password sign-in, and verified mobile-number sign-in. New mobile accounts must pass an SMS verification step before they can be created. Passwords are stored as salted scrypt hashes; password reset tokens are random, one-use challenges stored as hashes and expire after one hour. Email recovery sends a link with Resend; mobile recovery sends a Twilio Verify code. Phone numbers must use international E.164 format, for example `+14155552671`.

On Vercel, `api/[...path].js` routes nested `/api/*` requests to the Node API in `server/index.js`; the Vite rewrite serves the frontend for other paths. Vercel environment variables must include `MONGODB_URI` and `AUTH_SECRET` or the API intentionally refuses to start. The project’s production database connection string must point to a persistent MongoDB deployment.

Email/password accounts can be created without an email confirmation link. Set up Resend before launch if those users need password recovery. This feature requires the Node API and MongoDB; static-only GitHub Pages deployments cannot run these account endpoints. In Vercel, add the provider keys as server environment variables (never `VITE_` variables), then redeploy:

- Email reset: `RESEND_API_KEY`, `PASSWORD_RESET_FROM`, and `APP_BASE_URL`. The sender address must use a domain verified in Resend; set `APP_BASE_URL` to the production app URL so the email returns to the correct deployment.
- SMS sign-up and reset: `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, and `TWILIO_VERIFY_SERVICE_SID` for a Twilio Verify service with SMS enabled.
- Account storage/session: `MONGODB_URI` and a strong `AUTH_SECRET` (at least 32 characters), as above.

If provider settings are missing, the login page explains that Google/SMS/email recovery is unavailable rather than pretending the action succeeded. Local demo email accounts remain browser-local and cannot use server password recovery.

---

## 📂 Project Structure

```
DepressoAI/
├── src/
│   ├── components/             # UI, charts, 3D sphere, error boundary, and media components
│   │   ├── AnalysisResultCard.tsx
│   │   ├── AudioVisualizer.tsx
│   │   ├── BottomNav.tsx
│   │   ├── BreathingExercise.tsx
│   │   ├── CameraPreview.tsx
│   │   ├── ConfidenceBar.tsx
│   │   ├── ConfirmationModal.tsx
│   │   ├── EmotionCard.tsx
│   │   ├── EmotionDistributionChart.tsx
│   │   ├── EmptyState.tsx
│   │   ├── ErrorBoundary.tsx
│   │   ├── ImageUploader.tsx
│   │   ├── LoadingAnimation.tsx
│   │   ├── MoodCalendar.tsx
│   │   ├── MoodTrendChart.tsx
│   │   ├── PrivacyNotice.tsx
│   │   ├── Sidebar.tsx
│   │   ├── TextEmotionForm.tsx
│   │   ├── TherapyReportModal.tsx
│   │   ├── ThreeNeuralSphere.tsx
│   │   ├── ToastNotification.tsx
│   │   ├── TopNavbar.tsx
│   │   └── WellnessTipCard.tsx
│   ├── context/                # Global theme, toasts, notifications, and settings context
│   ├── data/                   # Sample face data URL & starter wellness content
│   ├── hooks/                  # useCamera, useMoodHistory, useVoiceRecorder
│   ├── layouts/                # AppLayout shell with responsive sidebar/bottom nav
│   ├── pages/                  # LandingPage, Login, Dashboard, FaceAnalysis, TextAnalysis,
│   │                           # VoiceCompanion, CheckIn, MoodHistory, Wellness, Settings
│   ├── services/               # api.ts, emotionAnalysisService.ts, textAnalysisService.ts,
│   │                           # voiceEmotionService.ts, whisperService.ts, voiceSynthesisService.ts, moodService.ts
│   ├── workers/                # Dedicated Web Workers for ONNX/WASM inference
│   │   ├── emotionWorker.ts        # DistilRoBERTa text emotion model
│   │   ├── faceEmotionWorker.ts    # FER2013 facial expression model
│   │   ├── whisperWorker.ts        # Whisper-tiny speech-to-text fallback
│   │   └── voiceEmotionWorker.ts   # Wav2Vec2 voice-expression classifier
│   ├── types/                  # TypeScript interfaces
│   ├── utils/                  # Emotion formatting, emojis, and color tokens
│   ├── App.tsx                 # Lazy-loaded routes + ErrorBoundary wrappers
│   ├── index.css               # Tailwind CSS v4 styles & animations
│   └── main.tsx                # App entry point & OPFS cache setup
├── server/                     # Node.js HTTP API, seed script, and backend integration tests
├── scripts/                    # FER2013 dataset prep, evaluation, and fine-tuning scripts
├── reports/                    # FER2013 benchmark and weighted-head experiment JSON reports
├── tests/                      # Unit tests (face-emotion, voice-emotion, local-storage)
├── .github/workflows/          # CI workflow (oxlint, node --test, tsc -b && vite build)
├── .env.example
├── package.json
├── tsconfig.json
└── vite.config.ts
```

---

## Integration Status & Model Benchmarks

- **MongoDB:** Accounts, mood entries, and opt-in PHQ-4 score history are stored by the backend. The server stores scores and timestamps, not question-by-question answers or raw media.
- **Text emotion reflection:** Runs quantized `onnx-community/emotion-english-distilroberta-base-ONNX` (`int8`) locally in `emotionWorker.ts`. Typed text is not sent to the API.
- **Voice companion:** Captures microphone audio via `MediaRecorder`, resamples it to 16 kHz mono, and runs an on-device Wav2Vec2 speech-emotion classifier on the waveform. Web Speech API supplies transcript text when available; otherwise on-device `onnx-community/whisper-tiny.en` (`q8`) transcribes it in `whisperWorker.ts`. Transcript sentiment is combined as a secondary signal. The Wav2Vec2 model is loaded only when a recorded voice is analyzed and is cached for later use.
- **Face expression reflection:** MediaPipe `FaceDetector` (`blaze_face_short_range`, singleton) detects and crops the largest face in the browser; dark/blank frames and frames with no detected face are rejected before inference. Quantized `onnx-community/face-emotion-detection-ONNX` (`uint8`) predicts seven visible-expression labels in `faceEmotionWorker.ts`. Photos are never sent to the server.
- **Model evaluation:** For the publisher's original FER2013 CSV, run `npm run eval:fer2013 -- <path-to-fer2013.csv> --split PrivateTest --output reports/fer2013-private-test.json`. Or use the `Jeneral/fer-2013` test mirror: download `test.pt` from [the dataset repository](https://huggingface.co/datasets/Jeneral/fer-2013/tree/main), convert it with `python scripts/prepare-fer2013.py <test.pt> --output <test.jsonl>`, then run `npm run eval:fer2013 -- <test.jsonl> --output reports/fer2013-test.json`. Our 7,178-image run scored **68.97% accuracy** and **66.55% macro-F1**; see [the evaluation report](reports/fer2013-test-evaluation.json).
- **Class-weighted fine-tuning:** `scripts/finetune-fer2013.py` trains a class-weighted head on `train.pt`; see [training metrics](reports/fer2013-weighted-head-larger-training.json) and [test comparison](reports/fer2013-weighted-head-larger-test-sample.json).
- **Clinical scope:** The PHQ-4 screen is not diagnostic, and the application is not a substitute for professional care.
