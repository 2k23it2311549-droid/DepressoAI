import { useState, useEffect, useRef } from 'react';
import { Play, Pause, RotateCcw, Wind } from 'lucide-react';
import type { BreathingPattern } from '../types';
import { breathingPatterns } from '../data/mockData';

export function BreathingExercise() {
  const [selectedPattern, setSelectedPattern] = useState<BreathingPattern>(breathingPatterns[0]);
  const [phase, setPhase] = useState<'idle' | 'inhale' | 'hold' | 'exhale' | 'holdOut' | 'done'>('idle');
  const [timeLeft, setTimeLeft] = useState(0);
  const [cycle, setCycle] = useState(0);
  const [isRunning, setIsRunning] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const phaseLabels = {
    idle: 'Press Play to begin',
    inhale: 'Breathe In...',
    hold: 'Hold...',
    exhale: 'Breathe Out...',
    holdOut: 'Hold Empty...',
    done: 'Well done! 🎉',
  };

  const phaseColors = {
    idle: '#a78bfa',
    inhale: '#2dd4bf',
    hold: '#fbbf24',
    exhale: '#60a5fa',
    holdOut: '#f97316',
    done: '#22c55e',
  };

  const runPhases = (pattern: BreathingPattern) => {
    const phases: Array<{ name: typeof phase; duration: number }> = [
      { name: 'inhale', duration: pattern.inhale },
      { name: 'hold', duration: pattern.hold },
      { name: 'exhale', duration: pattern.exhale },
    ];
    if (pattern.holdOut) phases.push({ name: 'holdOut', duration: pattern.holdOut });

    let phaseIdx = 0;
    let currentCycle = 0;
    let countdown = phases[0].duration;

    setPhase('inhale');
    setTimeLeft(phases[0].duration);
    setCycle(0);

    const tick = () => {
      countdown--;
      if (countdown <= 0) {
        phaseIdx = (phaseIdx + 1) % phases.length;
        if (phaseIdx === 0) {
          currentCycle++;
          setCycle(currentCycle);
          if (currentCycle >= pattern.cycles) {
            setPhase('done');
            setIsRunning(false);
            return;
          }
        }
        const next = phases[phaseIdx];
        setPhase(next.name);
        countdown = next.duration;
        setTimeLeft(next.duration);
      } else {
        setTimeLeft(countdown);
      }
      timerRef.current = setTimeout(tick, 1000);
    };
    timerRef.current = setTimeout(tick, 1000);
  };

  const start = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setIsRunning(true);
    setCycle(0);
    runPhases(selectedPattern);
  };

  const pause = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setIsRunning(false);
    setPhase('idle');
  };

  const reset = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setIsRunning(false);
    setPhase('idle');
    setTimeLeft(0);
    setCycle(0);
  };

  useEffect(() => () => { if (timerRef.current) clearTimeout(timerRef.current); }, []);

  const circleColor = phaseColors[phase];
  const isBreathing = phase === 'inhale' || phase === 'exhale';
  return (
    <div className="flex flex-col items-center gap-6 py-6">
      {/* Pattern selector */}
      <div className="flex gap-2 flex-wrap justify-center">
        {breathingPatterns.map(pattern => (
          <button
            key={pattern.name}
            onClick={() => { reset(); setSelectedPattern(pattern); }}
            className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-all ${
              selectedPattern.name === pattern.name
                ? 'bg-violet-500 text-white'
                : 'bg-white/5 text-slate-400 hover:bg-white/10'
            }`}
          >
            {pattern.name}
          </button>
        ))}
      </div>

      {/* Description */}
      <p className="text-xs text-slate-400 text-center max-w-xs">{selectedPattern.description}</p>

      {/* Breathing circle */}
      <div className="relative flex items-center justify-center my-2" style={{ width: 190, height: 190 }}>
        {/* Ambient aura glow */}
        <div
          className="absolute inset-0 rounded-full blur-2xl transition-all duration-1000 pointer-events-none"
          style={{ background: `${circleColor}25` }}
        />
        {/* Outer pulse ring */}
        <div
          className={`absolute inset-0 rounded-full transition-transform duration-1000 ${isBreathing ? 'animate-breathe-ring' : ''}`}
          style={{ background: `${circleColor}18`, border: `1px solid ${circleColor}30` }}
        />
        {/* Middle ring */}
        <div
          className={`absolute rounded-full transition-all duration-1000 ${isBreathing ? 'animate-breathe' : ''}`}
          style={{
            width: 136, height: 136,
            background: `${circleColor}18`,
            border: `2px solid ${circleColor}50`,
            boxShadow: `0 0 25px ${circleColor}30`,
          }}
        />
        {/* Inner circle */}
        <div
          className="flex flex-col items-center justify-center rounded-full transition-all duration-1000 z-10"
          style={{
            width: 104, height: 104,
            background: `radial-gradient(circle, ${circleColor}35 0%, ${circleColor}15 100%)`,
            border: `2px solid ${circleColor}`,
            boxShadow: `0 0 35px ${circleColor}60, inset 0 0 15px ${circleColor}35`,
          }}
        >
          <Wind className="w-5 h-5 mb-1 animate-float-gentle" style={{ color: circleColor }} />
          {timeLeft > 0 && <span className="text-xl font-extrabold text-white tracking-wider">{timeLeft}</span>}
        </div>
      </div>

      {/* Phase label */}
      <div className="text-center">
        <p className="text-lg font-semibold text-white" style={{ color: circleColor }}>
          {phaseLabels[phase]}
        </p>
        {cycle > 0 && phase !== 'done' && (
          <p className="text-xs text-slate-400 mt-1">Cycle {cycle}/{selectedPattern.cycles}</p>
        )}
      </div>

      {/* Controls */}
      <div className="flex gap-3">
        {!isRunning ? (
          <button
            onClick={start}
            disabled={phase === 'done'}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-violet-500 hover:bg-violet-600 text-white text-sm font-medium transition-colors disabled:opacity-50"
          >
            <Play className="w-4 h-4" />
            {phase === 'idle' ? 'Start' : 'Resume'}
          </button>
        ) : (
          <button
            onClick={pause}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-600 hover:bg-slate-500 text-white text-sm font-medium transition-colors"
          >
            <Pause className="w-4 h-4" /> Pause
          </button>
        )}
        <button
          onClick={reset}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-white/10 text-slate-400 hover:text-white hover:border-white/20 text-sm font-medium transition-colors"
        >
          <RotateCcw className="w-4 h-4" /> Reset
        </button>
      </div>
    </div>
  );
}
