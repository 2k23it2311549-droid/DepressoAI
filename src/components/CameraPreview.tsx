import React, { useState } from 'react';
import { Camera, CameraOff, Sparkles, AlertCircle } from 'lucide-react';

interface CameraPreviewProps {
  isActive: boolean;
  videoRef: React.RefObject<HTMLVideoElement | null>;
  onStart: () => void;
  onStop: () => void;
  onCapture: () => void;
  error?: string | null;
  isLoading?: boolean;
  hasPermission?: boolean | null;
  permissionStatusName?: 'granted' | 'prompt' | 'denied' | 'unsupported';
  deviceCount?: number | null;
  onSwitchToUpload?: () => void;
  onUseDemoFace?: () => void;
}

export const CameraPreview: React.FC<CameraPreviewProps> = ({
  isActive,
  videoRef,
  onStart,
  onStop,
  onCapture,
  error,
  isLoading = false,
  hasPermission = null,
  permissionStatusName = 'prompt',
  deviceCount: _deviceCount = null,
  onSwitchToUpload,
  onUseDemoFace,
}) => {
  const [faceOverlayActive, setFaceOverlayActive] = useState(true);

  const isPermissionBlocked = permissionStatusName === 'denied' || hasPermission === false || Boolean(error && /block|permission|denied/i.test(error));

  return (
    <div className="flex flex-col items-center w-full">
      <div className="relative w-full aspect-video max-w-2xl bg-slate-900/80 rounded-2xl overflow-hidden border border-slate-700/50 shadow-2xl flex items-center justify-center">
        {/* Live video */}
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className={`w-full h-full object-cover transition-opacity duration-300 ${
            isActive ? 'opacity-100' : 'opacity-0 absolute inset-0 pointer-events-none'
          }`}
        />

        {/* Mock Face Detection Bounding Box / Scan Reticle */}
        {isActive && faceOverlayActive && (
          <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
            <div className="relative w-48 h-60 sm:w-56 sm:h-72 border-2 border-dashed border-teal-400/70 rounded-3xl animate-pulse">
              <span className="absolute -top-3 left-4 px-2 py-0.5 bg-teal-500/80 text-[10px] font-semibold text-slate-950 uppercase tracking-widest rounded-md">
                Face Detection Zone
              </span>
              <div className="absolute top-2 right-2 w-2 h-2 rounded-full bg-teal-400 animate-ping" />
            </div>
          </div>
        )}

        {/* Offline / Placeholder state */}
        {!isActive && (
          <div className="flex flex-col items-center justify-center p-6 text-center max-w-md w-full">
            <div className={`w-16 h-16 rounded-2xl flex items-center justify-center mb-3 transition-all ${
              isLoading
                ? 'bg-violet-950/50 border border-violet-500/50 text-violet-300 animate-pulse'
                : 'bg-slate-800/80 border border-slate-700 text-slate-400'
            }`}>
              {isLoading ? (
                <div className="w-8 h-8 border-2 border-violet-400 border-t-transparent rounded-full animate-spin" />
              ) : (
                <CameraOff className="w-8 h-8" />
              )}
            </div>

            <h4 className="text-base font-semibold text-slate-200 mb-1">
              {isLoading ? 'Requesting Camera Access' : 'Camera is Offline'}
            </h4>

            <p className="text-xs text-slate-400 max-w-sm mb-4">
              {isLoading
                ? 'Waiting for camera permission… If no dialog appeared, your browser has blocked it or camera is in use.'
                : 'Start the live camera, upload a photo, or test instantly with a demo portrait.'}
            </p>

            <div className="flex items-center gap-2.5 justify-center flex-wrap">
              <button
                onClick={onStart}
                disabled={isLoading}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-teal-500 hover:from-violet-500 hover:to-teal-400 text-white font-medium text-xs sm:text-sm flex items-center gap-2 shadow-lg shadow-violet-500/20 transition-all cursor-pointer disabled:opacity-70"
              >
                <Camera className="w-4 h-4" />
                {isLoading ? 'Requesting…' : 'Start Camera'}
              </button>

              {onUseDemoFace && (
                <button
                  onClick={onUseDemoFace}
                  type="button"
                  className="px-4 py-2.5 rounded-xl bg-teal-500/15 hover:bg-teal-500/25 text-teal-300 border border-teal-500/30 text-xs sm:text-sm font-medium transition-all flex items-center gap-1.5 cursor-pointer"
                  title="Run on-device AI emotion model with sample portrait"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Try Demo Portrait
                </button>
              )}

              {isLoading && (
                <button
                  onClick={onStop}
                  type="button"
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium border border-slate-700 transition-all"
                >
                  Cancel
                </button>
              )}

              {onSwitchToUpload && (
                <button
                  onClick={onSwitchToUpload}
                  type="button"
                  className="px-4 py-2 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-300 text-xs font-medium border border-slate-700 transition-all"
                >
                  Upload Photo
                </button>
              )}
            </div>

            {error && (
              <div className="mt-4 p-3 rounded-xl bg-red-950/60 border border-red-500/30 text-red-200 text-xs text-left flex items-start gap-2 w-full">
                <AlertCircle className="w-4 h-4 shrink-0 text-red-400 mt-0.5" />
                <span className="leading-relaxed">{error}</span>
              </div>
            )}

            {isPermissionBlocked && !isLoading && (
              <div className="mt-3 p-3.5 rounded-2xl bg-amber-950/40 border border-amber-500/30 text-amber-200 text-xs text-left space-y-2 w-full">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-amber-300 flex items-center gap-1.5">
                    ⚠️ Why didn&apos;t the browser ask for permission?
                  </span>
                </div>
                <p className="text-[11px] leading-relaxed text-amber-200/90">
                  Google Chrome and Edge <strong>only show the permission prompt once</strong>. If camera was previously dismissed or blocked, the browser silences future prompts automatically until you reset it.
                </p>
                <div className="bg-slate-900/80 p-2.5 rounded-xl border border-amber-500/20 text-[11px] space-y-1.5">
                  <span className="font-semibold text-slate-200 block">How to unblock in 5 seconds:</span>
                  <ol className="list-decimal list-inside space-y-1 text-slate-300">
                    <li>Look at the top address bar next to <code>localhost:5173</code>.</li>
                    <li>Click the <strong>padlock 🔒 or tune/settings icon (🎚️)</strong> on the far left of the address bar.</li>
                    <li>Toggle <strong>Camera</strong> to <strong>Allow</strong> (or click <em>Reset permission</em>).</li>
                    <li>Refresh this page (<kbd className="px-1 py-0.5 rounded bg-slate-800 border border-slate-700 font-mono text-[10px]">Ctrl+R</kbd>) and click <strong>Start Camera</strong>.</li>
                  </ol>
                </div>
                <div className="text-[11px] text-amber-300/90 space-y-1">
                  <div>💡 <strong>Quick instant alternative:</strong> Open this URL in a <strong>New Incognito Window</strong> (<kbd className="px-1 py-0.5 rounded bg-slate-800 border border-slate-700 font-mono text-[10px]">Ctrl+Shift+N</kbd>) — Incognito resets permissions and prompts immediately!</div>
                  <div>🖥️ <strong>Windows check:</strong> Open Windows Settings → Privacy &amp; security → Camera → ensure <em>&quot;Let desktop apps access your camera&quot;</em> is <strong>ON</strong>.</div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Control bar when active */}
      {isActive && (
        <div className="flex items-center gap-3 mt-4 flex-wrap justify-center">
          <button
            onClick={onCapture}
            className="px-6 py-2.5 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 font-semibold text-sm flex items-center gap-2 shadow-lg shadow-teal-500/25 transition-all cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            Capture Snapshot
          </button>
          <button
            onClick={() => setFaceOverlayActive(!faceOverlayActive)}
            className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-sm font-medium border border-slate-700 transition-all cursor-pointer"
          >
            {faceOverlayActive ? 'Hide Reticle' : 'Show Reticle'}
          </button>
          <button
            onClick={onStop}
            className="px-4 py-2.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 text-sm font-medium border border-rose-500/30 transition-all cursor-pointer"
          >
            Stop Camera
          </button>
        </div>
      )}
    </div>
  );
};
