import { useState, useRef, useCallback, useEffect } from 'react';

export interface VoiceMetrics {
  durationSeconds: number;
  wordCount: number;
  speechRateWpm: number;
  averageVolume: number; // 0-100 scale
  vocalEnergy: 'Soft & Gentle' | 'Balanced & Steady' | 'Expressive & Energetic';
}

export interface VoiceRecorderState {
  isRecording: boolean;
  isPaused: boolean;
  hasPermission: boolean | null;
  audioBlob: Blob | null;
  audioUrl: string | null;
  transcript: string;
  isTranscribing: boolean;
  recordingTime: number; // in seconds
  volumeLevel: number;   // 0-100 for live visualizer
  error: string | null;
  metrics: VoiceMetrics | null;
}

// Browser SpeechRecognition interface augmentation
interface IWindow extends Window {
  webkitSpeechRecognition?: any;
  SpeechRecognition?: any;
}

export function useVoiceRecorder() {
  const [state, setState] = useState<VoiceRecorderState>({
    isRecording: false,
    isPaused: false,
    hasPermission: null,
    audioBlob: null,
    audioUrl: null,
    transcript: '',
    isTranscribing: false,
    recordingTime: 0,
    volumeLevel: 0,
    error: null,
    metrics: null,
  });

  const mediaStreamRef = useRef<MediaStream | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  const recognitionRef = useRef<any>(null);
  const timerIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const startTimeRef = useRef<number>(0);
  const volumeSamplesRef = useRef<number[]>([]);
  const isRecordingRef = useRef<boolean>(false);
  const accumulatedTranscriptRef = useRef<string>('');

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      isRecordingRef.current = false;
      if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
      if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach(t => t.stop());
      }
      if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
        audioContextRef.current.close().catch(() => {});
      }
      if (recognitionRef.current) {
        try { recognitionRef.current.abort(); } catch {}
      }
    };
  }, []);

  const [analyserNode, setAnalyserNode] = useState<AnalyserNode | null>(null);
  const loopRef = useRef<() => void>(() => {});

  // Calculate live volume from AudioContext
  const trackAudioVolume = useCallback(() => {
    if (!analyserRef.current) return;
    const dataArray = new Uint8Array(analyserRef.current.frequencyBinCount);
    analyserRef.current.getByteFrequencyData(dataArray);

    let sum = 0;
    for (let i = 0; i < dataArray.length; i++) {
      sum += dataArray[i];
    }
    const average = sum / dataArray.length;
    const normalized = Math.min(100, Math.round((average / 128) * 100));

    volumeSamplesRef.current.push(normalized);
    setState(prev => ({ ...prev, volumeLevel: normalized }));

    animationFrameRef.current = requestAnimationFrame(() => loopRef.current());
  }, []);

  useEffect(() => {
    loopRef.current = trackAudioVolume;
  }, [trackAudioVolume]);

  // Start Voice Recording
  const startRecording = useCallback(async () => {
    // Clear previous audio
    if (state.audioUrl) {
      URL.revokeObjectURL(state.audioUrl);
    }

    setState(prev => ({
      ...prev,
      isRecording: true,
      isPaused: false,
      audioBlob: null,
      audioUrl: null,
      transcript: '',
      recordingTime: 0,
      error: null,
      metrics: null,
    }));

    isRecordingRef.current = true;
    accumulatedTranscriptRef.current = '';
    volumeSamplesRef.current = [];
    audioChunksRef.current = [];

    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error('Your browser does not support microphone audio capture.');
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });

      mediaStreamRef.current = stream;

      // Web Audio API for frequency and volume visualization
      try {
        const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
        const audioCtx = new AudioContextClass();
        const analyser = audioCtx.createAnalyser();
        analyser.fftSize = 256;
        analyser.smoothingTimeConstant = 0.8;

        const source = audioCtx.createMediaStreamSource(stream);
        source.connect(analyser);

        audioContextRef.current = audioCtx;
        analyserRef.current = analyser;
        setAnalyserNode(analyser);
        trackAudioVolume();
      } catch (audioCtxErr) {
        console.warn('Web Audio API visualization could not be started:', audioCtxErr);
      }

      // MediaRecorder for capturing voice playback
      const mimeTypes = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'];
      let selectedMime = '';
      for (const mime of mimeTypes) {
        if (MediaRecorder.isTypeSupported(mime)) {
          selectedMime = mime;
          break;
        }
      }

      const recorder = new MediaRecorder(stream, selectedMime ? { mimeType: selectedMime } : undefined);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        const blobType = selectedMime || 'audio/webm';
        const blob = new Blob(audioChunksRef.current, { type: blobType });
        const url = URL.createObjectURL(blob);
        const duration = Math.max(1, Math.round((Date.now() - startTimeRef.current) / 1000));

        // Compute acoustic metrics
        const samples = volumeSamplesRef.current;
        const avgVol = samples.length > 0 ? Math.round(samples.reduce((a, b) => a + b, 0) / samples.length) : 35;
        const energy: VoiceMetrics['vocalEnergy'] =
          avgVol > 55 ? 'Expressive & Energetic' : avgVol > 30 ? 'Balanced & Steady' : 'Soft & Gentle';

        setState(prev => {
          const rawTranscript = prev.transcript.trim();
          // Fallback transcript if speech recognition was unavailable, silenced, or unsupported
          const effectiveTranscript = rawTranscript || `Voice check-in recorded (${duration}s) with a ${energy.toLowerCase()} acoustic tone.`;
          const words = effectiveTranscript.split(/\s+/).length;
          const wpm = duration > 0 ? Math.round((words / duration) * 60) : 120;

          return {
            ...prev,
            isRecording: false,
            isPaused: false,
            audioBlob: blob,
            audioUrl: url,
            transcript: effectiveTranscript,
            volumeLevel: 0,
            metrics: {
              durationSeconds: duration,
              wordCount: words,
              speechRateWpm: wpm || 120,
              averageVolume: avgVol,
              vocalEnergy: energy,
            },
          };
        });
      };

      recorder.start(250);
      startTimeRef.current = Date.now();

      // Timer Interval
      timerIntervalRef.current = setInterval(() => {
        const elapsed = Math.round((Date.now() - startTimeRef.current) / 1000);
        setState(prev => ({ ...prev, recordingTime: elapsed }));
      }, 1000);

      // Start Browser SpeechRecognition for instant spoken transcription
      const win = window as unknown as IWindow;
      const SpeechRecognition = win.SpeechRecognition || win.webkitSpeechRecognition;

      if (SpeechRecognition) {
        try {
          const recognition = new SpeechRecognition();
          recognition.continuous = true;
          recognition.interimResults = true;
          recognition.lang = 'en-US';

          recognition.onresult = (event: any) => {
            let interim = '';
            for (let i = event.resultIndex; i < event.results.length; i++) {
              const transcriptChunk = event.results[i][0].transcript;
              if (event.results[i].isFinal) {
                accumulatedTranscriptRef.current += transcriptChunk + ' ';
              } else {
                interim += transcriptChunk;
              }
            }
            const fullText = (accumulatedTranscriptRef.current + interim).trim();
            setState(prev => ({ ...prev, transcript: fullText, isTranscribing: true }));
          };

          recognition.onerror = (recErr: any) => {
            // Harmless pause notifications
            if (recErr?.error !== 'no-speech' && recErr?.error !== 'aborted') {
              console.warn('SpeechRecognition event notice:', recErr?.error);
            }
          };

          recognition.onend = () => {
            if (isRecordingRef.current) {
              // Browser SpeechRecognition automatically timed out due to brief silence:
              // Restart recognition seamlessly while recording is still active
              try {
                recognition.start();
              } catch {
                setState(prev => ({ ...prev, isTranscribing: false }));
              }
            } else {
              setState(prev => ({ ...prev, isTranscribing: false }));
            }
          };

          recognition.start();
          recognitionRef.current = recognition;
        } catch (recStartErr) {
          console.warn('Could not launch SpeechRecognition:', recStartErr);
        }
      }

      setState(prev => ({ ...prev, hasPermission: true }));
    } catch (err) {
      console.error('Microphone recording error:', err);
      const errName = err instanceof Error ? err.name : '';
      let message = 'Could not access microphone.';
      if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError') {
        message = 'Microphone permission was denied. Please allow microphone access in your browser address bar.';
      } else if (errName === 'NotFoundError' || errName === 'DevicesNotFoundError') {
        message = 'No microphone device found on your system. You can also test with a sample voice prompt below.';
      }
      setState(prev => ({
        ...prev,
        isRecording: false,
        hasPermission: false,
        error: message,
      }));
    }
  }, [state.audioUrl, trackAudioVolume]);

  // Stop Recording
  const stopRecording = useCallback(() => {
    isRecordingRef.current = false;
    if (timerIntervalRef.current) {
      clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = null;
    }
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }

    if (recognitionRef.current) {
      try { recognitionRef.current.stop(); } catch {}
      recognitionRef.current = null;
    }

    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }

    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach(track => track.stop());
      mediaStreamRef.current = null;
    }

    if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
      audioContextRef.current.close().catch(() => {});
      audioContextRef.current = null;
      analyserRef.current = null;
      setAnalyserNode(null);
    }
  }, []);

  // Set transcript directly (e.g. for user editing or sample voice prompts)
  const setTranscript = useCallback((text: string) => {
    setState(prev => ({
      ...prev,
      transcript: text,
      metrics: {
        durationSeconds: prev.metrics?.durationSeconds || Math.max(3, Math.round(text.split(/\s+/).length / 2.2)),
        wordCount: text.trim().split(/\s+/).length,
        speechRateWpm: 125,
        averageVolume: 42,
        vocalEnergy: 'Balanced & Steady',
      },
    }));
  }, []);

  // Reset all recording states
  const resetRecording = useCallback(() => {
    isRecordingRef.current = false;
    accumulatedTranscriptRef.current = '';
    stopRecording();
    if (state.audioUrl) {
      URL.revokeObjectURL(state.audioUrl);
    }
    setState({
      isRecording: false,
      isPaused: false,
      hasPermission: null,
      audioBlob: null,
      audioUrl: null,
      transcript: '',
      isTranscribing: false,
      recordingTime: 0,
      volumeLevel: 0,
      error: null,
      metrics: null,
    });
  }, [state.audioUrl, stopRecording]);

  return {
    state,
    startRecording,
    stopRecording,
    resetRecording,
    setTranscript,
    analyserNode,
  };
}
