import { useState, useRef, useCallback, useEffect } from 'react';

export interface VoiceMetrics {
  durationSeconds: number;
  wordCount: number;
  speechRateWpm: number;
  averageVolume: number; // 0-100 scale
  vocalEnergy: 'Soft & Gentle' | 'Balanced & Steady' | 'Expressive & Energetic';
}

export interface VoiceRecordingResult {
  transcript: string;
  audioBlob: Blob;
  audioUrl: string;
  metrics: VoiceMetrics;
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
  const latestTranscriptRef = useRef<string>('');
  const recordingRequestRef = useRef(0);
  const capturePromiseRef = useRef<Promise<VoiceRecordingResult | null> | null>(null);
  const resolveCaptureRef = useRef<((capture: VoiceRecordingResult | null) => void) | null>(null);
  const recognitionStopPromiseRef = useRef<Promise<void> | null>(null);
  const resolveRecognitionStopRef = useRef<(() => void) | null>(null);
  const recognitionStopTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      recordingRequestRef.current += 1;
      isRecordingRef.current = false;
      resolveCaptureRef.current?.(null);
      resolveRecognitionStopRef.current?.();
      if (recognitionStopTimerRef.current) clearTimeout(recognitionStopTimerRef.current);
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
    const requestId = ++recordingRequestRef.current;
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
    latestTranscriptRef.current = '';
    capturePromiseRef.current = null;
    resolveCaptureRef.current = null;
    recognitionStopPromiseRef.current = null;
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

      // The user may have stopped while the browser permission prompt was open.
      if (requestId !== recordingRequestRef.current || !isRecordingRef.current) {
        stream.getTracks().forEach(track => track.stop());
        return;
      }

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
      if (typeof MediaRecorder === 'undefined') {
        throw new Error('Audio recording is not supported in this browser. Try a browser with MediaRecorder support.');
      }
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

      recorder.onstop = async () => {
        // SpeechRecognition can emit its final result after MediaRecorder stops.
        // Wait briefly for its onend event so the finalized transcript is used.
        await recognitionStopPromiseRef.current;
        const blobType = selectedMime || 'audio/webm';
        const blob = new Blob(audioChunksRef.current, { type: blobType });
        const url = URL.createObjectURL(blob);
        const duration = Math.max(1, Math.round((Date.now() - startTimeRef.current) / 1000));

        // Compute acoustic metrics
        const samples = volumeSamplesRef.current;
        const avgVol = samples.length > 0 ? Math.round(samples.reduce((a, b) => a + b, 0) / samples.length) : 35;
        const energy: VoiceMetrics['vocalEnergy'] =
          avgVol > 55 ? 'Expressive & Energetic' : avgVol > 30 ? 'Balanced & Steady' : 'Soft & Gentle';
        const transcript = latestTranscriptRef.current.trim();
        const words = transcript ? transcript.split(/\s+/).length : 0;
        const metrics: VoiceMetrics = {
          durationSeconds: duration,
          wordCount: words,
          speechRateWpm: duration > 0 && words > 0 ? Math.round((words / duration) * 60) : 0,
          averageVolume: avgVol,
          vocalEnergy: energy,
        };
        const capture: VoiceRecordingResult = { transcript, audioBlob: blob, audioUrl: url, metrics };

        setState(prev => ({
          ...prev,
          isRecording: false,
          isPaused: false,
          isTranscribing: false,
          audioBlob: blob,
          audioUrl: url,
          transcript,
          volumeLevel: 0,
          metrics,
        }));
        resolveCaptureRef.current?.(capture);
        resolveCaptureRef.current = null;
        capturePromiseRef.current = null;
        recognitionStopPromiseRef.current = null;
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
            latestTranscriptRef.current = fullText;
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
              resolveRecognitionStopRef.current?.();
              resolveRecognitionStopRef.current = null;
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
      if (requestId !== recordingRequestRef.current) return;
      mediaStreamRef.current?.getTracks().forEach(track => track.stop());
      mediaStreamRef.current = null;
      mediaRecorderRef.current = null;
      if (timerIntervalRef.current) {
        clearInterval(timerIntervalRef.current);
        timerIntervalRef.current = null;
      }
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
        animationFrameRef.current = null;
      }
      if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
        audioContextRef.current.close().catch(() => {});
      }
      audioContextRef.current = null;
      analyserRef.current = null;
      setAnalyserNode(null);
      isRecordingRef.current = false;
      const errName = err instanceof Error ? err.name : '';
      let message = err instanceof Error && err.message.includes('Audio recording is not supported')
        ? err.message
        : 'Could not access microphone.';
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
  const stopRecording = useCallback((): Promise<VoiceRecordingResult | null> => {
    const recorder = mediaRecorderRef.current;
    if (!recorder || recorder.state === 'inactive') {
      if (isRecordingRef.current) {
        recordingRequestRef.current += 1;
        isRecordingRef.current = false;
        setState(prev => ({ ...prev, isRecording: false, isTranscribing: false, volumeLevel: 0 }));
      }
      return capturePromiseRef.current ?? Promise.resolve(null);
    }
    if (capturePromiseRef.current) return capturePromiseRef.current;

    const capturePromise = new Promise<VoiceRecordingResult | null>(resolve => {
      resolveCaptureRef.current = resolve;
    });
    capturePromiseRef.current = capturePromise;
    recordingRequestRef.current += 1;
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
      const recognition = recognitionRef.current;
      recognitionRef.current = null;
      recognitionStopPromiseRef.current = new Promise(resolve => {
        let settled = false;
        const finish = () => {
          if (settled) return;
          settled = true;
          if (recognitionStopTimerRef.current) clearTimeout(recognitionStopTimerRef.current);
          recognitionStopTimerRef.current = null;
          resolveRecognitionStopRef.current = null;
          resolve();
        };
        resolveRecognitionStopRef.current = finish;
        recognitionStopTimerRef.current = setTimeout(finish, 750);
      });
      try { recognition.stop(); } catch { resolveRecognitionStopRef.current?.(); }
    }

    recorder.stop();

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

    return capturePromise;
  }, []);

  // Set transcript directly (e.g. for user editing or sample voice prompts)
  const setTranscript = useCallback((text: string) => {
    latestTranscriptRef.current = text;
    accumulatedTranscriptRef.current = text;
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
  const resetRecording = useCallback(async () => {
    isRecordingRef.current = false;
    const completedRecording = await stopRecording();
    accumulatedTranscriptRef.current = '';
    latestTranscriptRef.current = '';
    if (state.audioUrl) {
      URL.revokeObjectURL(state.audioUrl);
    }
    if (completedRecording?.audioUrl && completedRecording.audioUrl !== state.audioUrl) {
      URL.revokeObjectURL(completedRecording.audioUrl);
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
