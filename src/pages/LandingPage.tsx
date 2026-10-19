import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import gsap from 'gsap';
import {
  Brain,
  Sparkles,
  Camera,
  MessageSquare,
  Mic,
  TrendingUp,
  HeartHandshake,
  ShieldCheck,
  ArrowRight,
  CheckCircle2,
} from 'lucide-react';
import { ThreeNeuralSphere, type NeuralColorTheme } from '../components/ThreeNeuralSphere';

export const LandingPage: React.FC = () => {
  const pageRef = useRef<HTMLDivElement | null>(null);
  const [heroTheme, setHeroTheme] = useState<NeuralColorTheme>('aurora');

  useEffect(() => {
    if (!pageRef.current) return;

    const ctx = gsap.context(() => {
      // Staggered hero entrance
      gsap.from('.hero-badge', {
        opacity: 0,
        y: -18,
        duration: 0.8,
        ease: 'power3.out',
      });
      gsap.from('.hero-title', {
        opacity: 0,
        y: 28,
        duration: 0.9,
        delay: 0.15,
        ease: 'power3.out',
      });
      gsap.from('.hero-desc', {
        opacity: 0,
        y: 20,
        duration: 0.8,
        delay: 0.28,
        ease: 'power3.out',
      });
      gsap.from('.hero-cta', {
        opacity: 0,
        scale: 0.94,
        duration: 0.7,
        delay: 0.4,
        ease: 'power2.out',
      });
      gsap.from('.hero-3d-stage', {
        opacity: 0,
        scale: 0.86,
        duration: 1.1,
        delay: 0.3,
        ease: 'back.out(1.3)',
      });
      gsap.from('.hero-mock-card', {
        opacity: 0,
        y: 35,
        duration: 0.9,
        delay: 0.55,
        ease: 'power3.out',
      });
      gsap.from('.feature-card-item', {
        opacity: 0,
        y: 30,
        stagger: 0.08,
        duration: 0.75,
        delay: 0.7,
        ease: 'power2.out',
      });
    }, pageRef);

    return () => ctx.revert();
  }, []);

  return (
    <div ref={pageRef} className="min-h-screen app-shell text-slate-100 flex flex-col selection:bg-violet-500 selection:text-white relative">
      {/* Ambient aura glow */}
      <div className="ambient-glow" aria-hidden="true" />
      {/* Top Header / Navigation */}
      <header className="sticky top-0 z-40 backdrop-blur-xl app-header border-b border-[var(--border-subtle)]">
        <div className="max-w-7xl mx-auto px-6 h-18 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-violet-600 via-indigo-500 to-teal-400 flex items-center justify-center shadow-lg shadow-violet-500/20">
              <Brain className="w-5 h-5 text-white" />
            </div>
            <div>
              <span className="text-base font-bold text-white tracking-tight">
                EmotionVision <span className="text-teal-400 font-mono text-sm">AI</span>
              </span>
              <span className="block text-[10px] text-violet-400 font-medium uppercase tracking-wider">
                Mental Wellness Companion
              </span>
            </div>
          </div>

          <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-slate-300">
            <a href="#features" className="hover:text-teal-300 transition-colors">
              Features
            </a>
            <a href="#how-it-works" className="hover:text-teal-300 transition-colors">
              How It Works
            </a>
            <a href="#privacy" className="hover:text-teal-300 transition-colors">
              Privacy First
            </a>
          </nav>

          <div className="flex items-center gap-3">
            <Link
              to="/login"
              className="px-4 py-2 rounded-xl text-slate-300 hover:text-white hover:bg-white/5 text-xs sm:text-sm font-medium transition-colors"
            >
              Sign In
            </Link>
            <Link
              to="/dashboard"
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-teal-500 hover:from-violet-500 hover:to-teal-400 text-white font-medium text-xs sm:text-sm shadow-lg shadow-violet-500/25 transition-all flex items-center gap-2 btn-glow touch-press"
            >
              <span>Launch App</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden pt-20 pb-28 px-6">
        {/* Glow ambient spots */}
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[400px] bg-gradient-to-tr from-violet-600/20 via-teal-500/15 to-transparent blur-[140px] pointer-events-none" />

        <div className="max-w-5xl mx-auto text-center relative z-10">
          <div className="hero-badge animate-float-gentle inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-violet-500/10 border border-violet-500/30 text-violet-300 text-xs font-semibold uppercase tracking-wider mb-6 shadow-lg shadow-violet-500/10">
            <Sparkles className="w-3.5 h-3.5 text-teal-400 animate-spin-slow" />
            Empowering Emotional Self-Awareness & Wellbeing
          </div>

          <h1 className="hero-title text-4xl sm:text-6xl md:text-7xl font-extrabold tracking-tight text-white mb-6 leading-tight">
            Understand Your Emotions.{' '}
            <span className="text-gradient-aurora">
              Support Your Wellbeing.
            </span>
          </h1>

          <p className="hero-desc text-base sm:text-lg md:text-xl text-slate-300/90 max-w-2xl mx-auto mb-8 leading-relaxed font-normal">
            A private, empathetic AI companion combining real-time facial expression insights and reflective text sentiment analysis with personalized, actionable mindfulness routines.
          </p>

          <div className="hero-cta flex flex-col sm:flex-row items-center justify-center gap-4 mb-8">
            <Link
              to="/dashboard"
              className="w-full sm:w-auto px-8 py-4 rounded-2xl bg-gradient-to-r from-violet-600 via-indigo-500 to-teal-400 hover:from-violet-500 hover:to-teal-300 text-white font-semibold text-base shadow-xl shadow-violet-600/35 transition-all flex items-center justify-center gap-2.5 group btn-glow touch-press"
            >
              <span>Start My Check-in</span>
              <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
            </Link>
            <a
              href="#features"
              className="w-full sm:w-auto px-8 py-4 rounded-2xl bg-slate-900/80 hover:bg-slate-800 text-slate-200 font-semibold text-base border border-slate-700/80 transition-all flex items-center justify-center gap-2"
            >
              Explore Features
            </a>
          </div>

          {/* Interactive 3D Emotion Sphere Stage */}
          <div className="hero-3d-stage relative mx-auto mb-4 w-full max-w-[340px] sm:max-w-md h-[250px] sm:h-[290px] flex items-center justify-center">
            <ThreeNeuralSphere variant="hero" colorTheme={heroTheme} pulseSpeed={1.05} showStardust={true} />
            <div className="absolute -bottom-2 px-3.5 py-1 rounded-full bg-slate-900/90 border border-slate-700/70 text-[11px] font-mono text-slate-300 flex items-center gap-2 backdrop-blur-md shadow-lg pointer-events-none">
              <span className="w-2 h-2 rounded-full bg-teal-400 animate-ping" />
              <span>Interactive 3D Neural Sphere • Swipe or move cursor</span>
            </div>
          </div>

          {/* Real-time Interactive Mood Aura Switcher */}
          <div className="flex flex-wrap items-center justify-center gap-2 mb-10 max-w-xl mx-auto px-4">
            <span className="text-[11px] text-slate-400 font-medium uppercase tracking-wider mr-1">
              Mood Aura:
            </span>
            {[
              { id: 'aurora', label: '🌈 Aurora', glow: 'border-teal-400/60 text-teal-300 shadow-teal-500/25' },
              { id: 'violet', label: '💜 Insight', glow: 'border-violet-400/60 text-violet-300 shadow-violet-500/25' },
              { id: 'teal', label: '🌊 Calm', glow: 'border-cyan-400/60 text-cyan-300 shadow-cyan-500/25' },
              { id: 'emerald', label: '🌿 Harmony', glow: 'border-emerald-400/60 text-emerald-300 shadow-emerald-500/25' },
              { id: 'amber', label: '☀️ Joy', glow: 'border-amber-400/60 text-amber-300 shadow-amber-500/25' },
              { id: 'rose', label: '🌸 Energy', glow: 'border-rose-400/60 text-rose-300 shadow-rose-500/25' },
            ].map(item => (
              <button
                key={item.id}
                onClick={() => setHeroTheme(item.id as NeuralColorTheme)}
                className={`px-3 py-1 rounded-full text-xs font-semibold border transition-all duration-200 cursor-pointer touch-press glow-pill ${
                  heroTheme === item.id
                    ? `bg-white/10 ${item.glow} shadow-lg scale-105 border-2`
                    : 'bg-slate-900/60 border-slate-700/60 text-slate-400 hover:text-white hover:border-slate-500'
                }`}
                aria-pressed={heroTheme === item.id}
              >
                {item.label}
              </button>
            ))}
          </div>

          {/* Interactive AI Emotion Visualizer / Mock Card */}
          <div className="hero-mock-card max-w-3xl mx-auto bg-slate-900/60 border border-slate-700/60 rounded-3xl p-6 sm:p-8 backdrop-blur-xl shadow-2xl relative">
            <div className="flex items-center justify-between border-b border-slate-800 pb-4 mb-6">
              <div className="flex items-center gap-2.5">
                <div className="w-3 h-3 rounded-full bg-teal-400 animate-ping" />
                <span className="text-xs font-mono text-slate-400 uppercase tracking-wider">
                  Live Neural Emotional Reflection
                </span>
              </div>
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-teal-400/10 text-teal-300 border border-teal-400/20 font-medium">
                100% Client-Side Privacy
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-left">
              <div className="p-4 rounded-2xl bg-slate-800/40 border border-slate-700/40 flex flex-col justify-between">
                <div>
                  <span className="text-xs font-medium text-slate-400 block mb-1">
                    Facial Expression
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="text-3xl">😊</span>
                    <span className="text-lg font-bold text-white">Contentment</span>
                  </div>
                </div>
                <div className="mt-4">
                  <div className="flex justify-between text-xs text-slate-400 mb-1">
                    <span>Confidence</span>
                    <span>88%</span>
                  </div>
                  <div className="w-full bg-slate-700 h-1.5 rounded-full overflow-hidden">
                    <div className="bg-teal-400 h-full w-[88%]" />
                  </div>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-slate-800/40 border border-slate-700/40 flex flex-col justify-between">
                <div>
                  <span className="text-xs font-medium text-slate-400 block mb-1">
                    Text Sentiment
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="text-3xl">🌿</span>
                    <span className="text-lg font-bold text-white">Positive Calm</span>
                  </div>
                </div>
                <div className="mt-4">
                  <div className="flex justify-between text-xs text-slate-400 mb-1">
                    <span>Key Theme</span>
                    <span className="text-violet-300">Gratitude</span>
                  </div>
                  <div className="w-full bg-slate-700 h-1.5 rounded-full overflow-hidden">
                    <div className="bg-violet-400 h-full w-[76%]" />
                  </div>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-slate-800/40 border border-slate-700/40 flex flex-col justify-between">
                <div>
                  <span className="text-xs font-medium text-slate-400 block mb-1">
                    Recommended Self-Care
                  </span>
                  <span className="text-sm font-semibold text-white block mt-1">
                    4-7-8 Breathing & Gratitude Log
                  </span>
                </div>
                <div className="mt-4">
                  <Link
                    to="/wellness"
                    className="text-xs text-teal-400 hover:text-teal-300 font-semibold flex items-center gap-1 group"
                  >
                    <span>Start 3-min Session</span>
                    <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Feature Cards Grid */}
      <section id="features" className="py-20 px-6 max-w-7xl mx-auto w-full">
        <div className="text-center max-w-2xl mx-auto mb-16">
          <h2 className="text-xs font-bold text-teal-400 uppercase tracking-widest mb-2">
            Holistic Insights
          </h2>
          <h3 className="text-3xl sm:text-4xl font-extrabold text-white">
            Designed for Mindfulness, Built with Precision
          </h3>
          <p className="text-slate-400 text-sm sm:text-base mt-3">
            Every feature is structured around ethical AI guidance and gentle self-reflection.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {/* Card 1: Face */}
          <div className="feature-card-item p-6 rounded-3xl bg-slate-900/60 border border-slate-800 hover:border-violet-500/50 transition-all group flex flex-col justify-between">
            <div>
              <div className="w-12 h-12 rounded-2xl bg-violet-500/10 border border-violet-500/20 text-violet-400 flex items-center justify-center mb-5 group-hover:scale-110 transition-transform">
                <Camera className="w-6 h-6" />
              </div>
              <h4 className="text-lg font-bold text-white mb-2">
                Face Emotion Analysis
              </h4>
              <p className="text-xs text-slate-400 leading-relaxed mb-4">
                Real-time webcam or snapshot expression mapping to identify micro-indicators of happiness, surprise, fatigue, or neutral calm.
              </p>
            </div>
            <Link
              to="/face-analysis"
              className="text-xs font-semibold text-violet-400 hover:text-violet-300 flex items-center gap-1 mt-2"
            >
              <span>Try Face Check</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {/* Card 2: Voice AI Companion */}
          <div className="feature-card-item p-6 rounded-3xl bg-slate-900/60 border border-slate-800 hover:border-teal-400/50 transition-all group flex flex-col justify-between relative overflow-hidden">
            <div className="absolute top-3 right-3 px-2 py-0.5 rounded-full bg-teal-500/15 border border-teal-500/30 text-[10px] font-semibold text-teal-300 uppercase tracking-wider">
              New
            </div>
            <div>
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-teal-500/20 to-violet-500/20 border border-teal-500/30 text-teal-300 flex items-center justify-center mb-5 group-hover:scale-110 transition-transform">
                <Mic className="w-6 h-6" />
              </div>
              <h4 className="text-lg font-bold text-white mb-2">
                Voice Emotion &amp; AI Companion
              </h4>
              <p className="text-xs text-slate-400 leading-relaxed mb-4">
                Record your voice or spoken check-in. The AI analyzes vocal sentiment &amp; acoustic cadence, then speaks empathetic reflections back to you.
              </p>
            </div>
            <Link
              to="/voice-companion"
              className="text-xs font-semibold text-teal-400 hover:text-teal-300 flex items-center gap-1 mt-2"
            >
              <span>Try Voice Companion</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {/* Card 3 */}
          <div className="feature-card-item p-6 rounded-3xl bg-slate-900/60 border border-slate-800 hover:border-teal-500/50 transition-all group flex flex-col justify-between">
            <div>
              <div className="w-12 h-12 rounded-2xl bg-teal-500/10 border border-teal-500/20 text-teal-400 flex items-center justify-center mb-5 group-hover:scale-110 transition-transform">
                <MessageSquare className="w-6 h-6" />
              </div>
              <h4 className="text-lg font-bold text-white mb-2">
                Text Sentiment Insights
              </h4>
              <p className="text-xs text-slate-400 leading-relaxed mb-4">
                Express thoughts freely. NLP extracts underlying sentiments, key themes, and offers guided journaling prompts.
              </p>
            </div>
            <Link
              to="/text-analysis"
              className="text-xs font-semibold text-teal-400 hover:text-teal-300 flex items-center gap-1 mt-2"
            >
              <span>Analyze Thoughts</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {/* Card 4 */}
          <div className="feature-card-item p-6 rounded-3xl bg-slate-900/60 border border-slate-800 hover:border-indigo-500/50 transition-all group flex flex-col justify-between">
            <div>
              <div className="w-12 h-12 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 flex items-center justify-center mb-5 group-hover:scale-110 transition-transform">
                <TrendingUp className="w-6 h-6" />
              </div>
              <h4 className="text-lg font-bold text-white mb-2">
                Mood Tracking Trends
              </h4>
              <p className="text-xs text-slate-400 leading-relaxed mb-4">
                Spot weekly cycles and monthly triggers with interactive Recharts visualizations and calendar logs.
              </p>
            </div>
            <Link
              to="/mood-history"
              className="text-xs font-semibold text-indigo-400 hover:text-indigo-300 flex items-center gap-1 mt-2"
            >
              <span>View History</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {/* Card 5 */}
          <div className="feature-card-item p-6 rounded-3xl bg-slate-900/60 border border-slate-800 hover:border-amber-500/50 transition-all group flex flex-col justify-between">
            <div>
              <div className="w-12 h-12 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-400 flex items-center justify-center mb-5 group-hover:scale-110 transition-transform">
                <HeartHandshake className="w-6 h-6" />
              </div>
              <h4 className="text-lg font-bold text-white mb-2">
                Wellness Recommendations
              </h4>
              <p className="text-xs text-slate-400 leading-relaxed mb-4">
                Interactive Box Breathing circles, 5-4-3-2-1 grounding exercises, and restorative sleep habits tailored to how you feel.
              </p>
            </div>
            <Link
              to="/wellness"
              className="text-xs font-semibold text-amber-400 hover:text-amber-300 flex items-center gap-1 mt-2"
            >
              <span>Explore Self-Care</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </section>

      {/* How It Works Section */}
      <section id="how-it-works" className="py-20 px-6 bg-slate-950/60 border-y border-slate-800/80">
        <div className="max-w-5xl mx-auto">
          <div className="text-center max-w-2xl mx-auto mb-16">
            <h2 className="text-xs font-bold text-teal-400 uppercase tracking-widest mb-2">
              Simple 3-Step Journey
            </h2>
            <h3 className="text-3xl font-extrabold text-white">How EmotionVision Works</h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 relative">
            <div className="p-6 rounded-3xl bg-slate-900/70 border border-slate-800 flex flex-col items-center text-center">
              <div className="w-12 h-12 rounded-full bg-violet-600/20 text-violet-400 font-bold flex items-center justify-center text-lg mb-4 border border-violet-500/30">
                1
              </div>
              <h4 className="text-base font-bold text-white mb-2">Check-in Your Mood</h4>
              <p className="text-xs text-slate-400 leading-relaxed">
                Choose facial capture, quick text journaling, or manual mood slider whenever you feel like reflecting.
              </p>
            </div>

            <div className="p-6 rounded-3xl bg-slate-900/70 border border-slate-800 flex flex-col items-center text-center">
              <div className="w-12 h-12 rounded-full bg-teal-500/20 text-teal-400 font-bold flex items-center justify-center text-lg mb-4 border border-teal-500/30">
                2
              </div>
              <h4 className="text-base font-bold text-white mb-2">Receive Mindful Insights</h4>
              <p className="text-xs text-slate-400 leading-relaxed">
                Review balanced emotional indicators, confidence metrics, and underlying sentiment themes without diagnostic pressure.
              </p>
            </div>

            <div className="p-6 rounded-3xl bg-slate-900/70 border border-slate-800 flex flex-col items-center text-center">
              <div className="w-12 h-12 rounded-full bg-indigo-500/20 text-indigo-400 font-bold flex items-center justify-center text-lg mb-4 border border-indigo-500/30">
                3
              </div>
              <h4 className="text-base font-bold text-white mb-2">Practice Self-Care</h4>
              <p className="text-xs text-slate-400 leading-relaxed">
                Engage in guided breathing workouts, mindfulness exercises, and track your resilience over days and weeks.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Privacy-First Section */}
      <section id="privacy" className="py-20 px-6 max-w-5xl mx-auto">
        <div className="rounded-3xl bg-gradient-to-br from-violet-950/40 via-slate-900 to-teal-950/30 border border-slate-700/80 p-8 sm:p-12 relative overflow-hidden">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-teal-500/10 border border-teal-500/30 text-teal-300 text-xs font-semibold uppercase tracking-wider mb-4">
              <ShieldCheck className="w-4 h-4" />
              Privacy & Ethical AI Architecture
            </div>
            <h3 className="text-2xl sm:text-3xl font-extrabold text-white mb-4">
              Your Well-being, Guarded with Complete Confidentiality
            </h3>
            <p className="text-sm text-slate-300 leading-relaxed mb-6">
              EmotionVision AI is built strictly as a personal wellness mirror, not a clinical diagnostic system. 
              We believe mental wellness tools must respect your digital boundary:
            </p>

            <ul className="space-y-3 text-xs sm:text-sm text-slate-300 mb-8">
              <li className="flex items-center gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-teal-400 shrink-0" />
                <span><strong>No Automatic Storage:</strong> Camera feeds and journal entries never leave your browser unprompted.</span>
              </li>
              <li className="flex items-center gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-teal-400 shrink-0" />
                <span><strong>No Diagnostic Claims:</strong> We reflect observable expressions, avoiding any clinical stigma or labels.</span>
              </li>
              <li className="flex items-center gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-teal-400 shrink-0" />
                <span><strong>Zero Third-Party Tracking:</strong> Your mood data remains stored in your local browser sandbox.</span>
              </li>
            </ul>

            <Link
              to="/dashboard"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold text-xs uppercase tracking-wider transition-colors"
            >
              Start Private Session
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="mt-auto border-t border-slate-800/80 bg-slate-950/80 py-10 px-6 text-xs text-slate-500">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-2">
            <Brain className="w-4 h-4 text-violet-400" />
            <span className="font-semibold text-slate-300">EmotionVision AI</span>
            <span>— Mental Wellness Companion</span>
          </div>

          <div className="flex items-center gap-6 text-slate-400">
            <Link to="/dashboard" className="hover:text-white transition-colors">
              Dashboard
            </Link>
            <Link to="/login" className="hover:text-white transition-colors">
              Sign In
            </Link>
            <Link to="/face-analysis" className="hover:text-white transition-colors">
              Face Analysis
            </Link>
            <Link to="/wellness" className="hover:text-white transition-colors">
              Wellness
            </Link>
            <Link to="/settings" className="hover:text-white transition-colors">
              Disclaimer & Privacy
            </Link>
          </div>

          <div className="flex flex-col sm:items-end gap-1 text-center sm:text-right">
            <p className="text-[11px] text-slate-600">
              © 2026 EmotionVision AI. Built for demo & academic demonstration.
            </p>
            <p className="text-[11px] text-slate-500">
              Made by <span className="text-slate-400 font-medium">Naitik</span>, <span className="text-slate-400 font-medium">Shubhendu</span>, and <span className="text-slate-400 font-medium">Mohit</span>
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
};
