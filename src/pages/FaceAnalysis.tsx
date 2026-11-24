import React, { useState, useEffect } from 'react';
import {
  Camera,
  RefreshCw,
  Sparkles,
  Save,
  Check,
} from 'lucide-react';
import { useCamera } from '../hooks/useCamera';
import { useApp } from '../context/useApp';
import { useMoodHistory } from '../hooks/useMoodHistory';
import { CameraPreview } from '../components/CameraPreview';
import { ImageUploader } from '../components/ImageUploader';
import { AnalysisResultCard } from '../components/AnalysisResultCard';
import { LoadingAnimation } from '../components/LoadingAnimation';
import { PrivacyNotice } from '../components/PrivacyNotice';
import { analyzeFace, warmupFaceDetector, warmupFaceWorker } from '../services/emotionAnalysisService';
import { SAMPLE_FACE_DATA_URL } from '../data/sampleFace';
import type { FaceAnalysisResult } from '../types';

export const FaceAnalysis: React.FC = () => {
  const { addToast } = useApp();
  const { addEntry } = useMoodHistory();
  const { state: camState, videoRef, startCamera, stopCamera, captureImage } = useCamera();

  // Eagerly warm up MediaPipe and the HuggingFace ONNX worker as soon as
  // this page mounts — the models download in the background while the user
  // reads the UI, so they're ready (or nearly so) by the time they click.
  useEffect(() => {
    warmupFaceDetector();
    warmupFaceWorker();
  }, []);

  const [activeTab, setActiveTab] = useState<'camera' | 'upload'>('camera');
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisProgress, setAnalysisProgress] = useState('Preparing analysis…');
  const [analysisResult, setAnalysisResult] = useState<FaceAnalysisResult | null>(null);
  const [savedToHistory, setSavedToHistory] = useState(false);

  // Instant demo portrait loader for quick testing or webcam-free environments
  const handleUseDemoFace = () => {
    stopCamera();
    setCapturedImage(SAMPLE_FACE_DATA_URL);
    setAnalysisResult(null);
    setSavedToHistory(false);
    addToast('Demo portrait loaded! Click "Analyze Expression" to test the on-device AI model.', 'info');
  };

  // Wrapped start camera with user feedback
  const handleStartCamera = async () => {
    addToast('Requesting camera access… Check your browser address bar for the prompt.', 'info');
    await startCamera();
  };

  // Handle Snapshot from Live Camera
  const handleCapture = () => {
    const dataUrl = captureImage();
    if (dataUrl) {
      setCapturedImage(dataUrl);
      stopCamera();
      addToast('Face snapshot captured! Ready for analysis.', 'info');
    } else {
      addToast('Unable to capture frame from video.', 'error');
    }
  };

  // Perform Emotion Analysis
  const handleAnalyze = async () => {
    if (!capturedImage) return;

    setIsAnalyzing(true);
    try {
      const result = await analyzeFace(capturedImage, setAnalysisProgress);
      setAnalysisResult(result);
      setSavedToHistory(false);
      addToast('Facial expression reflection ready!', 'success');
    } catch (err) {
      addToast(err instanceof Error ? err.message : 'Expression analysis could not be completed.', 'error');
    } finally {
      setIsAnalyzing(false);
    }
  };

  // Retake or Clear Image
  const handleReset = () => {
    setCapturedImage(null);
    setAnalysisResult(null);
    setSavedToHistory(false);
  };

  // Explicitly Save result to Mood History
  const handleSaveToMoodHistory = () => {
    if (!analysisResult) return;
    const entry = addEntry(
      analysisResult.dominantEmotion,
      4,
      `Facial check-in: expression appears ${analysisResult.dominantEmotion}`,
      ['facial-analysis', 'reflection'],
      'face'
    );
    if (!entry) {
      addToast('Mood history saving is off. Turn it on in Settings to save this reflection.', 'warning');
      return;
    }
    setSavedToHistory(true);
    addToast('Saved to your private Mood History!', 'success');
  };

  return (
    <div className="max-w-6xl mx-auto space-y-8 animate-fade-in-up">
      {/* Header */}
      <div>
        <div className="flex items-center gap-2 mb-1">
          <span className="text-xs px-2.5 py-0.5 rounded-full bg-violet-500/20 text-violet-300 border border-violet-500/30 font-semibold tracking-wide uppercase">
            Facial Emotion Mirror
          </span>
          <span className="text-xs text-slate-400">
            • On-device FER2013 model
          </span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-white">
          Facial Expression Analysis
        </h1>
        <p className="text-sm text-slate-400 mt-1 max-w-2xl">
          A FER2013-trained model estimates visible facial expression from a webcam snapshot or uploaded photo. The image is analyzed in your browser.
        </p>
      </div>

      <PrivacyNotice compact />

      {/* Main Analysis Workflow */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: Camera / Image Capture */}
        <div className="lg:col-span-7 space-y-4">
          {/* Method selector tabs */}
          <div className="flex items-center gap-2 p-1 bg-slate-900/80 rounded-2xl border border-slate-800 w-fit">
            <button
              onClick={() => {
                setActiveTab('camera');
                if (capturedImage && !analysisResult) handleReset();
              }}
              className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all touch-press ${
                activeTab === 'camera'
                  ? 'bg-violet-600 text-white shadow-md'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Live Camera
            </button>
            <button
              onClick={() => {
                setActiveTab('upload');
                stopCamera();
              }}
              className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all touch-press ${
                activeTab === 'upload'
                  ? 'bg-violet-600 text-white shadow-md'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Upload Portrait Photo
            </button>
          </div>

          {/* Visual Container */}
          <div className="bg-slate-900/50 border border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xl backdrop-blur-md">
            {capturedImage ? (
              <div className="space-y-4">
                <div className="relative rounded-2xl overflow-hidden border border-slate-700 bg-slate-950">
                  <img
                    src={capturedImage}
                    alt="Captured portrait"
                    className="w-full max-h-96 object-contain mx-auto"
                  />
                  <div className="absolute top-3 left-3 px-3 py-1 bg-slate-900/80 backdrop-blur-md rounded-xl text-[11px] font-medium text-slate-300 border border-slate-700">
                    Portrait Ready
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <button
                    onClick={handleReset}
                    disabled={isAnalyzing}
                    className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold border border-slate-700 transition-colors flex items-center gap-2 touch-press"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Retake / Choose Another
                  </button>

                  <button
                    onClick={handleAnalyze}
                    disabled={isAnalyzing}
                    className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-teal-500 hover:from-violet-500 hover:to-teal-400 text-white text-xs font-bold shadow-lg shadow-violet-600/25 transition-all flex items-center gap-2 disabled:opacity-50 btn-glow touch-press"
                  >
                    <Sparkles className="w-4 h-4" />
                    {isAnalyzing ? 'Analyzing Expression...' : 'Analyze Expression'}
                  </button>
                </div>
              </div>
            ) : activeTab === 'camera' ? (
              <CameraPreview
                isActive={camState.isActive}
                videoRef={videoRef}
                onStart={handleStartCamera}
                onStop={stopCamera}
                onCapture={handleCapture}
                error={camState.error}
                isLoading={camState.isLoading}
                hasPermission={camState.hasPermission}
                permissionStatusName={camState.permissionStatusName}
                deviceCount={camState.deviceCount}
                onSwitchToUpload={() => setActiveTab('upload')}
                onUseDemoFace={handleUseDemoFace}
              />
            ) : (
              <ImageUploader
                onImageSelected={(url) => setCapturedImage(url)}
                selectedImage={capturedImage}
                onClear={handleReset}
                onUseDemoImage={handleUseDemoFace}
              />
            )}
          </div>
        </div>

        {/* Right Column: Analysis Results Panel */}
        <div className="lg:col-span-5">
          <div className="bg-slate-900/50 border border-slate-800 rounded-3xl p-6 shadow-xl backdrop-blur-md min-h-[420px]">
            {isAnalyzing ? (
              <div className="py-16">
                <LoadingAnimation message={analysisProgress} />
              </div>
            ) : analysisResult ? (
              <div className="space-y-6">
                <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                  <h3 className="text-base font-bold text-white">
                    Facial Expression Insights
                  </h3>
                  <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded-md bg-violet-400/10 text-violet-300 border border-violet-400/20">
                    FER2013 estimate
                  </span>
                </div>

                <AnalysisResultCard result={analysisResult} type="face" />

                {/* Self-Care Tip Suggestion */}
                <div className="p-4 rounded-2xl bg-teal-500/10 border border-teal-500/20">
                  <span className="text-xs font-bold text-teal-300 block mb-1">
                    💡 Suggested Reflection
                  </span>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    {analysisResult.wellnessTip}
                  </p>
                </div>

                {/* Explicit Save Action */}
                <div className="pt-2">
                  <button
                    onClick={handleSaveToMoodHistory}
                    disabled={savedToHistory}
                    className={`w-full py-2.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-all ${
                      savedToHistory
                        ? 'bg-emerald-600/30 text-emerald-300 border border-emerald-500/30 cursor-default'
                        : 'bg-violet-600 hover:bg-violet-500 text-white shadow-lg shadow-violet-600/20'
                    }`}
                  >
                    {savedToHistory ? (
                      <>
                        <Check className="w-4 h-4" />
                        Saved in Mood History
                      </>
                    ) : (
                      <>
                        <Save className="w-4 h-4" />
                        Save Insight to Mood History
                      </>
                    )}
                  </button>
                  <p className="text-[11px] text-slate-500 text-center mt-2">
                    Saving is optional. Entries stay in your local browser storage.
                  </p>
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-20 text-center">
                <div className="w-14 h-14 rounded-2xl bg-slate-800 border border-slate-700/80 flex items-center justify-center text-slate-500 mb-3">
                  <Camera className="w-7 h-7" />
                </div>
                <h4 className="text-sm font-semibold text-slate-300 mb-1">
                  Awaiting Capture
                </h4>
                <p className="text-xs text-slate-500 max-w-xs">
                  Snap a photo using your webcam or upload a portrait to observe emotional expression breakdowns.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
