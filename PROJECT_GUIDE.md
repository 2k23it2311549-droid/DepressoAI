# EmotionVision AI — Project and VS Code Guide

This guide explains what the project contains, how its main flows work, and how to run the local demo or optional MongoDB-backed mode from Visual Studio Code.

## 1. Project at a glance

EmotionVision AI is a browser-based wellness and self-reflection prototype built with React, TypeScript, and Vite. It combines manual mood check-ins, a PHQ-4 self-report screen, optional text and facial-expression estimates, mood history, and guided wellness activities.

The app is an educational wellness prototype. The PHQ-4 is a screening questionnaire, and the text and face models return estimates. None of these features diagnoses a mental-health condition or replaces care from a qualified professional.

### Main features

| Feature | Route | What it does |
| --- | --- | --- |
| Dashboard | `/dashboard` | Quick mood check-in, locally saved trends, recent mood, and wellness suggestions. |
| PHQ-4 check-in | `/check-in` | Four-question self-report. Individual answers are held in page memory; only a summary is saved when the user chooses Save. |
| Face analysis | `/face-analysis` | Starts the webcam or accepts an uploaded image, then estimates a visible facial-expression label in the browser. |
| Text analysis | `/text-analysis` | Analyzes a short English reflection in the browser and offers reflection prompts. Saving the result to mood history is optional. |
| Wellness | `/wellness` | Provides guided breathing and a library of self-care activities. |
| Mood history | `/mood-history` | Shows saved mood entries, calendar and trends, and supports exporting or clearing mood history. |
| Settings | `/settings` | Saves the local profile and preferences, controls mood-history saving, and provides local demo data controls. |

## 2. Technology and architecture

- **Frontend:** React 19, TypeScript, React Router, Vite, Tailwind CSS v4, Lucide icons, Recharts.
- **Optional API:** Node.js HTTP server in `server/index.js` with MongoDB for accounts and PHQ-4 summary records.
- **Browser storage:** `localStorage` holds demo profile, preferences, manual mood history, saved analysis summaries, and PHQ-4 summaries in demo mode.
- **Face model:** MediaPipe face detection and a FER2013 fine-tuned ViT classifier run in the browser. The model runs in a web worker.
- **Text model:** A quantized text emotion classifier runs in a web worker in the browser.

```mermaid
flowchart LR
  Person[User] --> UI[React pages]
  UI --> Mood[Local mood and profile services]
  Mood --> LS[(Browser localStorage)]
  UI --> Face[Face model worker]
  UI --> Text[Text model worker]
  Face --> Models[Public model and asset hosts on first use]
  Text --> Models
  UI -->|Demo mode| LS
  UI -->|Mongo mode: PHQ-4 summary and account requests| API[Node API]
  API --> DB[(MongoDB)]
```

In demo mode, the app does not require MongoDB or the API server. Face and text analysis inputs are processed in the browser and are not sent to this project’s API. Model files and face-detection assets are downloaded from public hosts the first time they are needed, so first-time analysis requires internet access.

## 3. Project folders

```text
emotionAI/
├── public/                 Static files served as-is by Vite
├── reports/                Saved FER2013 evaluation and training reports
├── scripts/                FER2013 preparation, evaluation, and training tools
├── server/
│   └── index.js             Optional Node/MongoDB API and authentication
├── src/
│   ├── components/          Reusable page controls, charts, camera, and UI
│   ├── context/             App provider, shared context, and useApp hook
│   ├── data/                Wellness content and static reference data
│   ├── hooks/               Camera and mood-history hooks
│   ├── layouts/             Shared application shell and sidebar
│   ├── pages/               Dashboard, check-in, analysis, wellness, settings
│   ├── services/            API, local storage, and model service modules
│   ├── types/               Shared TypeScript interfaces
│   ├── utils/               Formatting, emotion labels, and helpers
│   ├── workers/             Face and text model worker entry points
│   ├── App.tsx              Lazy-loaded page routes
│   └── main.tsx             React application entry point
├── tests/
│   └── local-storage.test.mjs  Automated local-storage service tests
├── .env.example             Safe template for local environment values
├── package.json             Scripts and dependencies
├── vite.config.ts           Vite, Tailwind, and API proxy configuration
└── PROJECT_GUIDE.md         This guide
```

## 4. Prerequisites for running in VS Code

1. Install **Node.js 20.19 or newer**. Node.js includes npm.
2. Install **Visual Studio Code**.
3. Internet access is recommended for installing npm packages and downloading AI model files.
4. MongoDB is **not** required for the local demo. It is only needed if you intentionally use the backend mode.

To check Node and npm in the VS Code terminal:

```powershell
node --version
npm --version
```

If either command is not recognized, install Node.js, close and reopen VS Code, and check again.

## 5. Open and run the local demo in VS Code

### Step 1 — Open the project folder

In VS Code, choose **File → Open Folder…** and open the project directory, for example:

```text
C:\Users\mohit\Desktop\emotionAI
```

Opening the project folder (rather than an individual source file) lets the terminal and npm commands run from the correct directory.

### Step 2 — Open the integrated terminal

Choose **Terminal → New Terminal**. Confirm the terminal prompt is inside the `emotionAI` folder. In PowerShell, you can check with:

```powershell
Get-Location
```

### Step 3 — Install project dependencies

Run this once after cloning the repository or when dependencies change:

```powershell
npm install
```

### Step 4 — Create local environment settings if needed

The repository includes `.env.example`. If you do not already have a local `.env`, copy the template:

```powershell
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
```

For the standalone demo, confirm this setting in `.env`:

```dotenv
VITE_DEMO_MODE=true
```

The demo setting is already enabled in the supplied template. `.env` is ignored by Git; keep it local and do not commit secrets or private database connection strings. Vite reads environment values when it starts, so restart the Vite server after changing `.env`.

### Step 5 — Start the frontend

```powershell
npm run dev
```

Vite prints a local URL, normally:

```text
http://localhost:5173/
```

Open that URL in a browser. If port 5173 is already in use, Vite may print another port; use the URL shown in the terminal. Hot module replacement updates the page as you edit most source files.

### Step 6 — Stop the frontend

Focus the terminal that is running Vite and press **Ctrl+C**. This stops the development server; it does not delete browser data.

## 6. Using the demo

1. Open the dashboard and try a one-tap mood check-in.
2. Open **Mood History** to see saved mood entries and the calendar.
3. Open **Mental health check-in** to review the four PHQ-4 questions. The form requires all four answers before it can show the result. A result is not stored unless the user chooses the save action.
4. Open **Text Analysis** and enter a short English reflection, or choose an example prompt. The first analysis may take time while the model downloads.
5. Open **Face Analysis** and choose **Start Camera**. Allow camera permission for the local site when the browser asks. Use **Stop Camera** when finished. The camera preview does not save an image; a still is analyzed only after capture or image upload.
6. Open **Wellness** to try a breathing cycle or browse the activity library.
7. Open **Settings** to change the demo display name, theme, or history preference. The **Clear All Local Demo Data** control deletes EmotionVision demo records stored in that browser.

### Local data and privacy notes

- Browser local storage is scoped to the browser profile and site origin. It is not encrypted and is not synced to another device.
- Local demo data can include profile name, preferences, mood entries, optional saved analysis summaries, and saved PHQ-4 totals. Avoid using identifying or sensitive real information in a demo profile.
- Individual PHQ-4 answers are not saved as a record. The saved summary includes the total, mood and anxiety subscores, and timestamp.
- The mood-history setting controls saving mood entries and saved analysis summaries. PHQ-4 summary saving has its own explicit save action.
- The text and face models run in the browser, but their model files are fetched from public model hosts the first time. Cached files may be reused by that browser later.
- **Settings → Clear All Local Demo Data** removes local storage keys prefixed with `emotionvision_`. It does not clear data for other websites.

## 7. Optional MongoDB-backed mode

Use this mode only when the backend and MongoDB are available. The backend stores registered accounts and explicitly saved PHQ-4 summary records. Mood history and model analysis remain browser-local.

### Step 1 — Start MongoDB

Use a local MongoDB Community installation or a MongoDB Atlas database. For a default local installation, the example URI is:

```dotenv
MONGODB_URI=mongodb://127.0.0.1:27017/emotionvision
```

For Atlas, use the private connection URI provided by Atlas and follow its network access and database-user setup. Do not paste a real URI or password into this guide or commit it to Git.

### Step 2 — Configure backend environment values

In `.env`, set `VITE_DEMO_MODE=false`, set `MONGODB_URI`, and create a private session secret. One way to generate a random 32-byte hexadecimal secret is:

```powershell
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Copy the generated value into `AUTH_SECRET` in `.env`. The API requires at least 32 characters. Never expose this secret in frontend code or source control.

```dotenv
VITE_DEMO_MODE=false
MONGODB_URI=mongodb://127.0.0.1:27017/emotionvision
AUTH_SECRET=paste-your-private-generated-value-here
PORT=8000
NODE_ENV=development
```

### Step 3 — Start the API and frontend in two terminals

In the first VS Code terminal:

```powershell
npm run dev:server
```

In a second terminal:

```powershell
npm run dev
```

The API listens on `http://127.0.0.1:8000`; Vite proxies frontend `/api` requests to it. Check the database health endpoint at:

```text
http://127.0.0.1:8000/api/health
```

Use the app’s registration/sign-in flow, then save a PHQ-4 summary explicitly. The API has account-specific access controls and stores a score summary, not the individual questionnaire answers.

### Step 4 — Stop the processes

Press **Ctrl+C** in each terminal: once for Vite and once for the API server.

## 8. Project commands

Run commands from the project folder in the VS Code terminal.

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the Vite development server. |
| `npm run dev:server` | Start the MongoDB API with Node watch mode. Requires valid backend environment settings and a reachable MongoDB database. |
| `npm run start:server` | Start the MongoDB API without watch mode. |
| `npm test` | Run the automated local-storage service tests using Node’s built-in test runner. |
| `npm run lint` | Run Oxlint checks. |
| `npm run build` | Type-check and create the optimized production build in `dist/`. |
| `npm run preview` | Serve the production build locally after `npm run build`. |
| `npm run eval:fer2013 -- <dataset> --split PrivateTest --output <report.json>` | Evaluate the face classifier against the publisher’s CSV split. See the FER2013 notes in `README.md` for supported formats and limitations. |

Recommended pre-demo check:

```powershell
npm test
npm run lint
npm run build
```

## 9. Troubleshooting

### `npm` or `node` is not recognized

Install Node.js 20.19 or newer, close and reopen VS Code so its terminal reloads `PATH`, and rerun `node --version` and `npm --version`.

### `vite` or dependencies cannot be found

Make sure the terminal is at the project root and run `npm install`. Do not run npm commands from inside `src/` or `server/`.

### The browser says the local site cannot be reached

Confirm `npm run dev` is still running. Use the exact URL and port printed by Vite; it can choose a different port if 5173 is busy.

### The app behaves as if demo mode is disabled

Check that `.env` contains `VITE_DEMO_MODE=true`, then stop and restart Vite. Vite environment variables are read at startup.

### Camera access does not start

Use the local Vite URL (`localhost` or `127.0.0.1`), allow camera access for that site in the browser’s site settings, check that another app is not holding the camera, then return to Face Analysis and press **Start Camera**. The camera preview is separate from capturing a still image.

### Text or face analysis is waiting or fails on first use

The model and some face-detection assets download on first use. Check the internet connection and wait for the download to finish. These files are much larger than ordinary page assets. A browser refresh can retry a failed download.

### The API reports that MongoDB is unavailable

This only applies to MongoDB mode. Check that MongoDB is running and reachable at `MONGODB_URI`, that `.env` is at the project root, that `AUTH_SECRET` has at least 32 characters, and that `npm run dev:server` is running. Use `/api/health` to inspect database connectivity.

### A test or build fails

Read the first error in the terminal, confirm dependencies are installed, and verify that the source file named in the error is saved. Run `npm test`, `npm run lint`, and `npm run build` individually to isolate which check failed.

## 10. Model and evaluation notes

The face model is trained on FER2013 labels for visible expressions. It does not measure a person’s internal feelings or mental-health state. FER2013 performance does not guarantee performance on webcam images or across all lighting, cameras, ages, and backgrounds. The current model evaluation results and training experiments are documented in `README.md` and `reports/`.

The text classifier produces broad English emotion labels. It can misunderstand context, sarcasm, cultural expression, or short text. Treat both model outputs as optional reflection prompts, not objective findings.

## 11. Before showing the project

- Run `npm test`, `npm run lint`, and `npm run build`.
- Start the intended mode and confirm the URL shown by Vite.
- For webcam demonstration, check browser camera permission before presenting.
- Allow time for the model to download before the first analysis.
- Keep real credentials and `.env` private.
- Explain that emotion labels are estimates and the app is not a diagnostic tool.
