# EmotionVision AI 🧠🌿
### Mental Wellness Check-in Prototype

A modern, responsive, privacy-first mental wellness web application built with **React 19**, **TypeScript**, **Vite**, **Tailwind CSS v4**, **Lucide Icons**, and **Recharts**.

The app includes a PHQ-4 self-report check-in, optional MongoDB-backed score history, mood journaling, wellness activities, guided breathing, and on-device text and facial-expression models. AI labels are estimates and do not assess mental health.

For complete project details and step-by-step VS Code setup, see the [Project Guide](PROJECT_GUIDE.md).

---

## 🚀 How to Run the Project in VS Code

### Prerequisites
- [Node.js](https://nodejs.org/) (version 20.19 or higher)
- [VS Code](https://code.visualstudio.com/)

### Step 1: Open the Project in VS Code
1. Launch **Visual Studio Code**.
2. Go to **File > Open Folder...** and select:
   ```
   c:\Users\mohit\Desktop\emotionAI
   ```

### Step 2: Open Integrated Terminal in VS Code
- Press `Ctrl + \`` (backtick) or select **Terminal > New Terminal** from the top menu.

### Step 3: Install Dependencies
If you have not already installed the dependencies, run:
```bash
npm install
```

### Step 4: Run the Development Server
```bash
npm run dev
```

### Step 5: Open in Your Browser
Click on the localhost URL displayed in the terminal or navigate to:
```
http://localhost:5173
```

---

## 🛠️ Available Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Starts Vite dev server with hot module reloading (HMR) at `http://localhost:5173` |
| `npm run dev:server` | Starts the MongoDB API on `http://127.0.0.1:8000` |
| `npm run start:server` | Starts the MongoDB API without file watching |
| `npm test` | Runs the local-storage service tests with Node's built-in test runner |
| `npm run build` | Compiles TypeScript and creates an optimized production bundle in `/dist` |
| `npm run preview` | Previews the production build locally |

## Local Demo Mode

The default demo can run without MongoDB or the API server. Set `VITE_DEMO_MODE=true` in `.env` (copy `.env.example` if needed), then run `npm run dev` and open `http://localhost:5173`. Demo profile, preferences, manual mood entries, saved face/text reflection summaries, and any explicitly saved PHQ-4 summary stay in this browser's `localStorage`. This storage is specific to the browser profile and is not encrypted. Individual PHQ-4 answers are kept in page memory and are not saved. Use **Settings → Clear All Local Demo Data** to remove this app's local demo records.

Face and text analysis run in the browser. The first use downloads model files and related assets from public hosts, so internet access is needed for those models; captured images and typed text are not sent to the app server. Emotion labels are estimates, not mental-health diagnoses. Avoid entering identifying or sensitive information in a demo browser profile.

---

## MongoDB Backend Setup

The PHQ-4 check-in can optionally save scores to MongoDB. Saving requires an account. The database stores only total, mood, and anxiety scores plus a server timestamp; individual answers are not persisted. The MongoDB URI stays in the backend environment and is never bundled into the browser.

1. Start MongoDB Community locally, or create an Atlas cluster and database user. The official driver supports both: [MongoDB Node.js Driver](https://www.mongodb.com/docs/drivers/node/current/).
2. Copy `.env.example` to `.env`. For Atlas, replace `MONGODB_URI` with the private connection URI from Atlas. Keep `.env` out of source control.
3. Generate a unique session secret with `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"` and set it as `AUTH_SECRET` in `.env`.
4. In one terminal run `npm run dev:server`; in another run `npm run dev`.
5. Open `http://localhost:5173`, complete a check-in, and create an account to save it. `/api/health` checks the database connection.

The API hashes account passwords, uses an HTTP-only SameSite cookie, validates score ranges, and scopes reads and deletions to the signed-in account. Before production use, deploy behind HTTPS, set a strong unique `AUTH_SECRET`, restrict Atlas network access, and review applicable privacy and health-data requirements.

---

## 📂 Project Structure

```
emotionAI/
├── src/
│   ├── components/         # Reusable UI, Charts & Media components
│   │   ├── AnalysisResultCard.tsx
│   │   ├── BreathingExercise.tsx
│   │   ├── CameraPreview.tsx
│   │   ├── ConfidenceBar.tsx
│   │   ├── ConfirmationModal.tsx
│   │   ├── EmotionCard.tsx
│   │   ├── EmotionDistributionChart.tsx
│   │   ├── EmptyState.tsx
│   │   ├── ImageUploader.tsx
│   │   ├── LoadingAnimation.tsx
│   │   ├── MoodCalendar.tsx
│   │   ├── MoodTrendChart.tsx
│   │   ├── PrivacyNotice.tsx
│   │   ├── Sidebar.tsx
│   │   ├── TextEmotionForm.tsx
│   │   ├── ToastNotification.tsx
│   │   ├── TopNavbar.tsx
│   │   └── WellnessTipCard.tsx
│   ├── context/
│   │   └── AppContext.tsx      # Global theme, toasts, and settings context
│   ├── data/
│   │   └── mockData.ts         # Sample check-ins, trends, & wellness practices
│   ├── hooks/
│   │   ├── useCamera.ts        # getUserMedia webcam hook with snapshot capture
│   │   └── useMoodHistory.ts   # Persistent local storage mood manager
│   ├── layouts/
│   │   └── AppLayout.tsx       # Collapsible sidebar & responsive layout shell
│   ├── pages/
│   │   ├── Dashboard.tsx       # Overview, streak, quick check-in & analytics
│   │   ├── FaceAnalysis.tsx    # Live camera preview, snapshot & face reflection
│   │   ├── LandingPage.tsx     # High-conversion hero & wellness presentation
│   │   ├── MoodHistory.tsx     # Calendar view, history trends, JSON export
│   │   ├── Settings.tsx        # Profile, themes, privacy & AI model roadmap
│   │   ├── TextAnalysis.tsx    # Mindful text journaling & sentiment detection
│   │   └── Wellness.tsx        # Self-care activities & breathing circle tool
│   ├── services/
│   │   ├── api.ts                  # Authenticated API client for saved check-ins
│   │   ├── emotionAnalysisService.ts  # Modular facial analysis service (TensorFlow.js ready)
│   │   ├── moodService.ts             # Storage service for user entries
│   │   └── textAnalysisService.ts     # Modular NLP analysis service (BERT/API ready)
│   ├── types/
│   │   └── index.ts            # Strict TypeScript interfaces across the app
│   ├── utils/
│   │   └── emotionUtils.ts     # Formatting, emojis, and color tokens
│   ├── App.tsx                 # React Router routing setup
│   ├── index.css               # Tailwind CSS v4 custom animations & glassmorphism
│   └── main.tsx                # Application root entry point
├── .env.example                # Template for future backend endpoints
├── server/index.js                 # MongoDB API and account/session handling
├── package.json
├── tsconfig.json
└── vite.config.ts
```

---

## Integration Status

- **MongoDB:** Accounts and opt-in PHQ-4 score history are stored by the backend. The server stores scores and timestamps, not question-by-question answers.
- **Text emotion reflection:** Runs a quantized English emotion-classification model locally in the browser. First use downloads about 83 MB of model files; typed text is not sent to the API. The model predicts seven broad emotion labels and is not a mental-health assessment.
- **Face expression reflection:** MediaPipe detects and crops the largest face in the browser. A quantized ViT model fine-tuned on FER2013 then predicts seven visible-expression labels in a web worker. The model weights download from Hugging Face on first use (about 87 MB); MediaPipe assets download from their public CDNs. Photos are not sent to the app's analysis server. The model card reports 71.55% accuracy on FER2013; performance may vary, and expressions do not reliably reveal internal feelings or mental health. [Model card](https://huggingface.co/onnx-community/face-emotion-detection-ONNX).
- **Model evaluation:** For the publisher's original FER2013 CSV, run `npm run eval:fer2013 -- <path-to-fer2013.csv> --split PrivateTest --output reports/fer2013-private-test.json`. Or use the `Jeneral/fer-2013` test mirror: download `test.pt` from [the dataset repository](https://huggingface.co/datasets/Jeneral/fer-2013/tree/main), convert it with `python scripts/prepare-fer2013.py <test.pt> --output <test.jsonl>`, then run `npm run eval:fer2013 -- <test.jsonl> --output reports/fer2013-test.json`. The report includes accuracy, macro-F1, balanced accuracy, per-class metrics, and a confusion matrix. Model files download on first run. The mirror uses JPEG test images; this benchmark evaluates the classifier on already-cropped faces and does not measure real-photo face detection or generalization beyond FER2013. Our 7,178-image run scored 68.97% accuracy and 66.55% macro-F1; see [the evaluation report](reports/fer2013-test-evaluation.json). The model card's 71.55% is not reproduced on this mirror.
- **Class-weighted fine-tuning:** Download `train.pt` from the [Jeneral/fer-2013 dataset](https://huggingface.co/datasets/Jeneral/fer-2013/tree/main). `scripts/finetune-fer2013.py` starts from the current ViT checkpoint, reserves a deterministic stratified validation slice, and minimizes class-weighted cross entropy. The default freezes the ViT and trains its classifier head; pass `--full-finetune` on a GPU-capable machine to update all weights. Store downloaded data and checkpoints outside the repository; the trainer reads the checked pickle directly, so JSONL conversion is unnecessary. Example: `python scripts/finetune-fer2013.py <train.pt> --output <checkpoint-dir> --epochs 3`. The script rejects pickle files with non-primitive opcodes. Compare a candidate with `python scripts/compare-fer2013-checkpoints.py <test.pt> <checkpoint-dir> --output <comparison.json>`; this defaults to a deterministic stratified sample of 100 examples per class. Do not promote a checkpoint until it beats the current model on the complete held-out test set and is exported to the browser's ONNX format.
- **Weighted-head experiment:** A bounded one-epoch run used 1,400 naturally distributed training examples and a 700-example validation slice. On a separate balanced test sample of 700 images, the baseline scored 69.94% macro-F1 and the candidate scored 70.22% (+0.28 percentage points, 2 more correct predictions). This small difference is not enough to establish a reliable improvement; the app still uses its existing ONNX model. See [training metrics](reports/fer2013-weighted-head-larger-training.json) and [test comparison](reports/fer2013-weighted-head-larger-test-sample.json).
- **Clinical scope:** The PHQ-4 screen is not diagnostic, and the application is not a substitute for professional care.
