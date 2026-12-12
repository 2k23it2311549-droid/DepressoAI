<div align="center">
  <img src=".github/assets/depressoai-banner.svg" alt="DepressoAI — Privacy-First On-Device Multimodal Mental Wellness Companion" width="100%" />

  <br /><br />

  <p>
    <a href="https://react.dev/"><img src="https://img.shields.io/badge/React-19-0F172A?style=for-the-badge&logo=react&logoColor=61DAFB" alt="React 19" /></a>
    <a href="https://www.typescriptlang.org/"><img src="https://img.shields.io/badge/TypeScript-6.0-0F172A?style=for-the-badge&logo=typescript&logoColor=3178C6" alt="TypeScript" /></a>
    <a href="https://vite.dev/"><img src="https://img.shields.io/badge/Vite-8-0F172A?style=for-the-badge&logo=vite&logoColor=646CFF" alt="Vite 8" /></a>
    <a href="https://tailwindcss.com/"><img src="https://img.shields.io/badge/Tailwind_CSS-v4-0F172A?style=for-the-badge&logo=tailwindcss&logoColor=06B6D4" alt="Tailwind CSS v4" /></a>
    <a href="https://huggingface.co/docs/transformers.js"><img src="https://img.shields.io/badge/Transformers.js-ONNX%2FWASM-0F172A?style=for-the-badge&logo=huggingface&logoColor=FFD21E" alt="Transformers.js" /></a>
    <a href="https://www.mongodb.com/"><img src="https://img.shields.io/badge/MongoDB-Optional_Sync-0F172A?style=for-the-badge&logo=mongodb&logoColor=47A248" alt="MongoDB" /></a>
  </p>

  <p>
    <strong>100% On-Device Edge AI</strong> &nbsp;•&nbsp;
    <strong>Zero Raw Media Egress</strong> &nbsp;•&nbsp;
    <strong>Multimodal Reflection (Face + Voice + Text)</strong> &nbsp;•&nbsp;
    <strong>PHQ-4 &amp; Mood Trends</strong>
  </p>

  <p>
    <a href="#-architecture">Architecture</a> •
    <a href="#-edge-ai-pipeline--benchmarks">AI Benchmarks</a> •
    <a href="#-quick-start">Quick Start</a> •
    <a href="#-scripts">Scripts</a> •
    <a href="PROJECT_GUIDE.md">Full Project Guide</a>
  </p>
</div>

---

## Why DepressoAI?

Most wellness apps stream sensitive webcam frames, voice recordings, and personal journal entries to remote servers. **DepressoAI** flips that model: **every neural network runs locally inside dedicated browser Web Workers** using quantized ONNX/WASM models cached in the browser's Origin Private File System (OPFS).

> **Clinical Scope:** AI emotion labels are reflective estimates, and the PHQ-4 check-in is a self-report screening tool. DepressoAI does not diagnose mental health conditions or replace professional care.

---

## Core Capabilities

| Modality | Engine &amp; Runtime | Privacy &amp; Optimization |
| :--- | :--- | :--- |
| **Facial Expression** (`/face-analysis`) | MediaPipe `FaceDetector` (`blaze_face_short_range`) + `onnx-community/face-emotion-detection-ONNX` (`uint8`) | Singleton detector; rejects dark/blank/no-face frames pre-inference; images never leave the browser. |
| **Text Reflection** (`/text-analysis`) | `onnx-community/emotion-english-distilroberta-base-ONNX` (`int8`) in `emotionWorker.ts` | Eager worker warm-up + OPFS weight caching (`env.cacheDir = 'depressoai-models'`). |
| **Voice Companion** (`/voice-companion`) | Quantized **Wav2Vec2** speech-emotion + **Web Speech API** / `onnx-community/whisper-tiny.en` (`q8`) + TTS | Resamples mic audio to 16 kHz mono locally; combines acoustic emotion with transcript sentiment. |
| **PHQ-4 &amp; Mood Journal** (`/check-in`, `/mood-history`) | Interactive 4-item PHQ-4, Recharts trends, mood calendar, 3D Three.js neural sphere, guided breathing | Individual PHQ-4 answers stay in page memory; only summary scores are saved if opted in. |
| **Resilient Auth &amp; Sync** (`server/index.js`) | Zero-framework Node.js HTTP API + MongoDB Atlas (with automatic local JSON fallback) | `scrypt` password hashing, `HttpOnly; SameSite=Strict` HMAC-SHA256 cookies, CSRF header checks, rate limiting. |

---

## Architecture

```mermaid
flowchart LR
  User["User (Browser)"] --> UI["React 19 + Vite 8 UI"]

  subgraph Browser["100% On-Device Edge AI & Local State"]
    UI --> FW["faceEmotionWorker.ts (MediaPipe + FER2013 ONNX)"]
    UI --> TW["emotionWorker.ts (DistilRoBERTa ONNX)"]
    UI --> VW["voiceEmotionWorker.ts (Wav2Vec2)"]
    UI --> WW["whisperWorker.ts (Whisper-tiny q8)"]
    FW & TW & VW & WW <--> OPFS[("OPFS Model Cache")]
    UI --> LS[("localStorage (Demo Mode)")]
  end

  subgraph Cloud["Optional Backend (Score Summaries & Auth Only)"]
    UI -->|"/api/* (Auth & PHQ-4 Scores)"| API["Node.js HTTP Server (server/index.js)"]
    API --> DB[("MongoDB Atlas")]
    API -.->|"Local Dev Fallback"| JSON[("depressoai_store.json")]
  end
```

---

## Edge AI Pipeline & Benchmarks

- **FER2013 Facial Expression Evaluation:** Evaluated against 7,178 test images (`Jeneral/fer-2013`) — **68.97% accuracy** and **66.55% macro-F1** ([evaluation report](reports/fer2013-test-evaluation.json)).
- **Class-Weighted Fine-Tuning:** Includes dataset prep (`scripts/prepare-fer2013.py`), evaluation (`scripts/evaluate-fer2013.mjs`), and class-weighted head training (`scripts/finetune-fer2013.py`) with benchmark artifacts in [`reports/`](reports/).
- **Cold-Start Optimization:** Pre-warms Web Workers on mount and persists ONNX weights in OPFS so repeat sessions skip model downloads.

---

## Quick Start

### Prerequisites
- **Node.js 20.19+** (CI runs Node 22)

### 1. Run in Local Demo Mode (No Database Required)
```bash
git clone https://github.com/2k23it2311549-droid/DepressoAI.git
cd DepressoAI
npm install
cp .env.example .env   # Ensure VITE_DEMO_MODE=true
npm run dev
```
Open `http://localhost:5173`. Demo credentials &amp; 1-click quick-fill buttons are built right into the **Sign In** / **Create Account** page (`demo@depresso.ai` / `demo123`).

<details>
<summary><strong>Optional: MongoDB Backend, Google Sign-In, &amp; Recovery Setup</strong></summary>

<br />

1. Copy `.env.example` to `.env`, set `VITE_DEMO_MODE=false`, and configure `MONGODB_URI`.
2. Generate a strong session secret (`>= 32` characters):
   ```bash
   node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
   ```
   Set it as `AUTH_SECRET` in `.env`.
3. Start the API and frontend in two terminals:
   ```bash
   npm run dev:server   # http://127.0.0.1:8000
   npm run dev          # http://localhost:5173
   ```
4. **Optional Auth Providers (server env vars only, never `VITE_*`):**
   - **Google Sign-In:** `GOOGLE_CLIENT_ID`
   - **Email Password Reset (Resend):** `RESEND_API_KEY`, `PASSWORD_RESET_FROM`, `APP_BASE_URL`
   - **SMS Sign-Up &amp; Reset (Twilio Verify):** `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_VERIFY_SERVICE_SID`

If MongoDB Atlas is unreachable locally, `server/index.js` falls back to `server/data/depressoai_store.json`. On Vercel, `api/[...path].js` routes `/api/*` to `server/index.js` and requires `MONGODB_URI` and `AUTH_SECRET`.

</details>

---

## Scripts

| Command | Purpose |
| :--- | :--- |
| `npm run dev` | Start Vite dev server (`http://localhost:5173`) |
| `npm run dev:server` | Start Node.js + MongoDB API (`http://127.0.0.1:8000`, watch mode) |
| `npm run lint` | Run `oxlint` across `src/` |
| `npm test` | Run unit &amp; integration tests (`node --test`) |
| `npm run test:backend` | Run backend API integration tests (`MONGODB_URI` + `AUTH_SECRET` required) |
| `npm run build` | Type-check (`tsc -b`) and build production bundle into `dist/` |
| `npm run eval:fer2013` | Evaluate FER2013 ONNX model against a prepared test split |

---

<details>
<summary><strong>Project Structure</strong></summary>

```text
DepressoAI/
├── api/[...path].js         # Vercel serverless catch-all router -> server/index.js
├── server/                  # Zero-framework Node.js HTTP API, seed & integration tests
├── scripts/                 # FER2013 prep, evaluation, and fine-tuning scripts
├── reports/                 # Model evaluation & weighted-head experiment JSON reports
├── tests/                   # Unit tests (face-emotion, voice-emotion, local-storage)
└── src/
    ├── components/          # Charts, 3D neural sphere, camera, breathing, modals
    ├── context/             # Global app, theme, toast, and settings state
    ├── hooks/               # useCamera, useMoodHistory, useVoiceRecorder
    ├── pages/               # Landing, Login, Dashboard, Face, Text, Voice, CheckIn, History, Wellness, Settings
    ├── services/            # API client, mood storage, and worker orchestration
    └── workers/             # Dedicated Web Workers (FER2013, DistilRoBERTa, Wav2Vec2, Whisper)
```

</details>

---

<div align="center">
  <sub>Built by <a href="https://github.com/2k23it2311549-droid"><strong>Mohit Yadav</strong></a> &nbsp;•&nbsp; Presented at <strong>Elevate 2026 Innovation Event</strong></sub>
</div>
