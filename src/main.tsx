import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

// ---------------------------------------------------------------------------
// HuggingFace Transformers — enable browser-side model caching via OPFS.
// After the first ever download the model files are stored in the browser's
// Origin Private File System and subsequent page loads skip the download
// entirely, making every session after the first one near-instant.
// ---------------------------------------------------------------------------
import { env } from '@huggingface/transformers'
env.cacheDir = 'depressoai-models'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
