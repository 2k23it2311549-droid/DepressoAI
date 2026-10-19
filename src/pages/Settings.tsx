import React, { useState } from 'react';
import {
  User,
  Moon,
  Sun,
  Monitor,
  Shield,
  Camera,
  Trash2,
  Cpu,
  Save,
  AlertTriangle,
} from 'lucide-react';
import { useApp } from '../context/useApp';
import { mockUser } from '../data/mockData';
import { clearLocalDemoData, DEMO_MODE } from '../services/api';
import { ConfirmationModal } from '../components/ConfirmationModal';
import { clearMoodHistory } from '../services/moodService';

export const Settings: React.FC = () => {
  const { settings, updateSettings, addToast, profileName, updateProfileName } = useApp();
  const [profileDraft, setProfileDraft] = useState(profileName);
  const [showClearModal, setShowClearModal] = useState(false);

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    updateProfileName(profileDraft);
    addToast('Display name saved on this device.', 'success');
  };
  const profileInitials = profileDraft.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase() || 'D';

  const handleResetData = () => {
    try {
      if (DEMO_MODE) {
        clearLocalDemoData();
        window.location.reload();
        return;
      }
      clearMoodHistory();
      setShowClearModal(false);
      addToast('Local mood records cleared successfully.', 'info');
    } catch (error) {
      setShowClearModal(false);
      addToast(error instanceof Error ? error.message : 'Could not clear local data.', 'error');
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-8 animate-fade-in-up">
      {/* Header */}
      <div>
        <div className="flex items-center gap-2 mb-1">
          <span className="text-xs px-2.5 py-0.5 rounded-full bg-violet-500/20 text-violet-300 border border-violet-500/30 font-semibold tracking-wide uppercase">
            Preferences & Security
          </span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-white">
          Settings & Profile
        </h1>
        <p className="text-sm text-slate-400 mt-1 max-w-xl">
          Customize your interface, manage camera permissions, review AI models architecture, and configure privacy retention.
        </p>
      </div>

      <div className="space-y-6">
        {/* Local profile */}
        <div className="bg-slate-900/60 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-xl backdrop-blur-md">
          <h3 className="text-base font-bold text-white mb-4 flex items-center gap-2">
            <User className="w-5 h-5 text-violet-400" />
            User Profile
          </h3>

          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div className="flex items-center gap-4 mb-4">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-violet-600 to-teal-400 flex items-center justify-center text-white text-xl font-bold shadow-lg shadow-violet-500/20">
                {profileInitials}
              </div>
              <div>
                <h4 className="text-sm font-bold text-white">{profileName}</h4>
                <p className="text-xs text-slate-400">
                  {DEMO_MODE ? 'Demo profile · saved in this browser' : `Member since ${mockUser.joinedDate}`}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1">
                  Display Name
                </label>
                <input
                  type="text"
                  value={profileDraft}
                  maxLength={40}
                  onChange={(e) => setProfileDraft(e.target.value)}
                  className="w-full p-2.5 rounded-xl bg-slate-800/80 border border-slate-700 text-sm text-white focus:outline-none focus:border-violet-500"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1">
                  Interface Language
                </label>
                <select
                  value={settings.language}
                  onChange={(e) => updateSettings({ language: e.target.value })}
                  className="w-full p-2.5 rounded-xl bg-slate-800/80 border border-slate-700 text-sm text-white focus:outline-none focus:border-violet-500"
                >
                  <option value="en">English (US)</option>
                  <option value="es">Español</option>
                  <option value="fr">Français</option>
                  <option value="de">Deutsch</option>
                  <option value="hi">Hindi</option>
                </select>
              </div>
            </div>

            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold shadow-md shadow-violet-600/20 transition-all flex items-center gap-1.5 btn-glow touch-press"
            >
              <Save className="w-3.5 h-3.5" />
              Save Profile
            </button>
          </form>
        </div>

        {/* Theme & Display Preferences */}
        <div className="bg-slate-900/60 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-xl backdrop-blur-md">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                {settings.theme === 'dark' ? (
                  <Moon className="w-5 h-5 text-violet-400" />
                ) : settings.theme === 'light' ? (
                  <Sun className="w-5 h-5 text-amber-400" />
                ) : (
                  <Monitor className="w-5 h-5 text-teal-400" />
                )}
                Theme & Appearance
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Choose the visual aesthetic that best supports your focus and peace of mind
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {/* Dark Theme Option */}
            <button
              type="button"
              onClick={() => {
                updateSettings({ theme: 'dark' });
                addToast('Switched to Obsidian Dark theme', 'info');
              }}
              className={`p-4 rounded-2xl border text-left transition-all cursor-pointer relative group touch-press active:scale-[0.98] ${
                settings.theme === 'dark'
                  ? 'bg-violet-950/40 border-violet-500/60 shadow-lg shadow-violet-500/10 scale-[1.01]'
                  : 'bg-slate-800/30 border-slate-800/80 hover:bg-slate-800/60 hover:border-slate-700'
              }`}
            >
              <div className="w-9 h-9 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-center text-violet-400 mb-3 shadow">
                <Moon className="w-4 h-4" />
              </div>
              <h4 className="text-sm font-bold text-white mb-0.5">Obsidian Dark</h4>
              <p className="text-xs text-slate-400 leading-relaxed">
                Deep midnight aura, gentle on the eyes for relaxed reflection.
              </p>
              <div className="mt-3 flex items-center gap-1.5">
                <span className="w-3.5 h-3.5 rounded-full bg-[#080d1a] border border-white/20" />
                <span className="w-3.5 h-3.5 rounded-full bg-violet-600" />
                <span className="w-3.5 h-3.5 rounded-full bg-teal-400" />
              </div>
            </button>

            {/* Light Theme Option */}
            <button
              type="button"
              onClick={() => {
                updateSettings({ theme: 'light' });
                addToast('Switched to Porcelain Light theme', 'info');
              }}
              className={`p-4 rounded-2xl border text-left transition-all cursor-pointer relative group touch-press active:scale-[0.98] ${
                settings.theme === 'light'
                  ? 'bg-amber-500/10 border-amber-500/60 shadow-lg shadow-amber-500/10 scale-[1.01]'
                  : 'bg-slate-800/30 border-slate-800/80 hover:bg-slate-800/60 hover:border-slate-700'
              }`}
            >
              <div className="w-9 h-9 rounded-xl bg-amber-500/20 border border-amber-500/30 flex items-center justify-center text-amber-500 mb-3 shadow">
                <Sun className="w-4 h-4" />
              </div>
              <h4 className="text-sm font-bold text-white mb-0.5">Porcelain Light</h4>
              <p className="text-xs text-slate-400 leading-relaxed">
                Crisp, airy daytime palette with clean contrast and serene tones.
              </p>
              <div className="mt-3 flex items-center gap-1.5">
                <span className="w-3.5 h-3.5 rounded-full bg-[#f5f7fc] border border-slate-300" />
                <span className="w-3.5 h-3.5 rounded-full bg-violet-500" />
                <span className="w-3.5 h-3.5 rounded-full bg-teal-500" />
              </div>
            </button>

            {/* System Auto Theme Option */}
            <button
              type="button"
              onClick={() => {
                updateSettings({ theme: 'system' });
                addToast('Theme set to automatically match system preferences', 'info');
              }}
              className={`p-4 rounded-2xl border text-left transition-all cursor-pointer relative group ${
                settings.theme === 'system'
                  ? 'bg-teal-950/40 border-teal-500/60 shadow-lg shadow-teal-500/10'
                  : 'bg-slate-800/30 border-slate-800/80 hover:bg-slate-800/60 hover:border-slate-700'
              }`}
            >
              <div className="w-9 h-9 rounded-xl bg-teal-500/20 border border-teal-500/30 flex items-center justify-center text-teal-400 mb-3 shadow">
                <Monitor className="w-4 h-4" />
              </div>
              <h4 className="text-sm font-bold text-white mb-0.5">System Dynamic</h4>
              <p className="text-xs text-slate-400 leading-relaxed">
                Seamlessly follows your device’s daytime or dark mode schedule.
              </p>
              <div className="mt-3 flex items-center gap-1.5">
                <span className="w-3.5 h-3.5 rounded-full bg-gradient-to-r from-slate-900 to-slate-200 border border-white/20" />
                <span className="text-[10px] font-mono text-slate-400 uppercase tracking-wider ml-1">Auto</span>
              </div>
            </button>
          </div>
        </div>

        {/* Privacy & Camera Guidance */}
        <div className="bg-slate-900/60 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-xl backdrop-blur-md space-y-4">
          <h3 className="text-base font-bold text-white flex items-center gap-2">
            <Shield className="w-5 h-5 text-teal-400" />
            Privacy & Permissions
          </h3>

          {/* Toggle mood history saving */}
          <div className="flex items-center justify-between p-4 rounded-2xl bg-slate-800/40 border border-slate-800">
            <div>
              <h4 className="text-sm font-semibold text-white">
                Save Mood History on This Device
              </h4>
              <p className="text-xs text-slate-400">
                Store manual mood entries and saved face or text reflections in this browser. PHQ-4 summaries use a separate Save action.
              </p>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={settings.saveMoodHistory}
                onChange={(e) => updateSettings({ saveMoodHistory: e.target.checked })}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-slate-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-teal-500"></div>
            </label>
          </div>

          {/* Camera Permission Guidance */}
          <div className="p-4 rounded-2xl bg-slate-800/40 border border-slate-800">
            <div className="flex items-start gap-3">
              <Camera className="w-5 h-5 text-violet-400 shrink-0 mt-0.5" />
              <div>
                <h4 className="text-sm font-semibold text-white">
                  Camera Access Guidance
                </h4>
                <p className="text-xs text-slate-400 leading-relaxed mt-1">
                  Webcam streams are accessed exclusively via standard{' '}
                  <code className="text-teal-300">navigator.mediaDevices.getUserMedia</code>.
                  Frames are processed immediately in-browser and never streamed or uploaded to any cloud server.
                  You can revoke permissions at any time via your browser address bar settings.
                </p>
              </div>
            </div>
          </div>

          {/* Clear Demo Data */}
          <div className="flex items-center justify-between p-4 rounded-2xl bg-rose-950/20 border border-rose-900/40">
            <div>
              <h4 className="text-sm font-semibold text-rose-300">
                {DEMO_MODE ? 'Clear All Local Demo Data' : 'Clear Local Mood History'}
              </h4>
              <p className="text-xs text-slate-400">
                {DEMO_MODE
                  ? 'Remove this app’s saved mood entries, check-in scores, profile, settings, and notifications from this browser.'
                  : 'Permanently wipe saved mood entries from this browser.'}
              </p>
            </div>
            <button
              onClick={() => setShowClearModal(true)}
              className="px-4 py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 text-xs font-semibold border border-rose-500/30 transition-colors flex items-center gap-1.5"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear Data
            </button>
          </div>
        </div>

        {/* AI Models & Architectural Notice */}
        <div className="bg-slate-900/60 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-xl backdrop-blur-md">
          <h3 className="text-base font-bold text-white mb-4 flex items-center gap-2">
            <Cpu className="w-5 h-5 text-indigo-400" />
            On-device AI Models
          </h3>

          <div className="space-y-3 text-xs text-slate-300 leading-relaxed">
            <p>
              <strong className="text-white">Runs in your browser:</strong> Face expression and text emotion estimates run on-device. Their models download from public model hosts on first use; captured images and typed text are not sent to the analysis API.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
              <div className="p-3 rounded-xl bg-slate-800/60 border border-slate-700/80">
                <span className="font-bold text-violet-300 block mb-1">
                  Facial Expression Model
                </span>
                <span>
                  MediaPipe face detection with a ViT classifier fine-tuned on FER2013. The model predicts one of seven visible expression labels and is not a mental-health assessment.
                </span>
              </div>
              <div className="p-3 rounded-xl bg-slate-800/60 border border-slate-700/80">
                <span className="font-bold text-teal-300 block mb-1">
                  Text Emotion Model
                </span>
                <span>
                  Quantized on-device neural emotion classifier. Text stays in the browser and is not sent to the analysis API.
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Mental Wellness Clinical Disclaimer */}
        <div className="bg-amber-950/20 border border-amber-500/30 rounded-3xl p-6 shadow-xl backdrop-blur-md flex items-start gap-3">
          <AlertTriangle className="w-6 h-6 text-amber-400 shrink-0 mt-0.5" />
          <div className="space-y-1.5">
            <h4 className="text-sm font-bold text-amber-300">
              Mental Wellness & Medical Disclaimer
            </h4>
            <p className="text-xs text-amber-200/90 leading-relaxed">
              <strong>EmotionVision AI is an educational wellness support companion, NOT a diagnostic medical device.</strong>{' '}
              Facial expressions and sentiment analysis do not diagnose clinical conditions like depression or generalized anxiety disorders.
              If you or someone you know is experiencing acute crisis or thoughts of self-harm, please connect with a qualified healthcare professional or call emergency crisis helplines immediately (e.g., dial <strong>988</strong> in the US & Canada).
            </p>
          </div>
        </div>
      </div>

      <ConfirmationModal
        isOpen={showClearModal}
        title={DEMO_MODE ? 'Clear All Local Demo Data?' : 'Clear Local Mood History?'}
        message={DEMO_MODE
          ? 'This removes EmotionVision data stored in this browser, including mood entries, optional check-in scores, profile, preferences, and notifications. This cannot be undone.'
          : 'This permanently deletes mood records saved in this browser. This cannot be undone.'}
        confirmLabel="Clear Data"
        variant="danger"
        onConfirm={handleResetData}
        onCancel={() => setShowClearModal(false)}
      />
    </div>
  );
};
