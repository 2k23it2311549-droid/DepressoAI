import React, { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Analytics } from '@vercel/analytics/react';
import { AppProvider } from './context/AppContext';
import { AppLayout } from './layouts/AppLayout';
import { ErrorBoundary } from './components/ErrorBoundary';

const LandingPage = lazy(() => import('./pages/LandingPage').then(module => ({ default: module.LandingPage })));
const Dashboard = lazy(() => import('./pages/Dashboard').then(module => ({ default: module.Dashboard })));
const FaceAnalysis = lazy(() => import('./pages/FaceAnalysis').then(module => ({ default: module.FaceAnalysis })));
const TextAnalysis = lazy(() => import('./pages/TextAnalysis').then(module => ({ default: module.TextAnalysis })));
const Wellness = lazy(() => import('./pages/Wellness').then(module => ({ default: module.Wellness })));
const MoodHistory = lazy(() => import('./pages/MoodHistory').then(module => ({ default: module.MoodHistory })));
const Settings = lazy(() => import('./pages/Settings').then(module => ({ default: module.Settings })));
const CheckIn = lazy(() => import('./pages/CheckIn').then(module => ({ default: module.CheckIn })));
const VoiceCompanion = lazy(() => import('./pages/VoiceCompanion').then(module => ({ default: module.VoiceCompanion })));
const Login = lazy(() => import('./pages/Login').then(module => ({ default: module.Login })));

export function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <BrowserRouter>
          <Analytics />
          <Suspense fallback={<div className="min-h-screen app-shell grid place-items-center" role="status"><div className="animate-pulse text-sm font-medium">Loading page…</div></div>}>
          <Routes>
            {/* Public Landing & Auth Pages */}
            <Route path="/" element={<LandingPage />} />
            <Route path="/login" element={<Login />} />

            {/* Application Layout Routes */}
            <Route
              path="/dashboard"
              element={
                <AppLayout>
                  <Dashboard />
                </AppLayout>
              }
            />
            <Route
              path="/voice-companion"
              element={
                <AppLayout>
                  <VoiceCompanion />
                </AppLayout>
              }
            />
            <Route
              path="/face-analysis"
              element={
                <AppLayout>
                  <ErrorBoundary>
                    <FaceAnalysis />
                  </ErrorBoundary>
                </AppLayout>
              }
            />
            <Route
              path="/check-in"
              element={
                <AppLayout>
                  <CheckIn />
                </AppLayout>
              }
            />
            <Route
              path="/text-analysis"
              element={
                <AppLayout>
                  <ErrorBoundary>
                    <TextAnalysis />
                  </ErrorBoundary>
                </AppLayout>
              }
            />
            <Route
              path="/wellness"
              element={
                <AppLayout>
                  <Wellness />
                </AppLayout>
              }
            />
            <Route
              path="/mood-history"
              element={
                <AppLayout>
                  <MoodHistory />
                </AppLayout>
              }
            />
            <Route
              path="/settings"
              element={
                <AppLayout>
                  <Settings />
                </AppLayout>
              }
            />

            {/* Fallback route */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          </Suspense>
        </BrowserRouter>
      </AppProvider>
    </ErrorBoundary>
  );
}

export default App;
