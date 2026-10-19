export type VoicePersona = 'serene' | 'empathetic' | 'uplifting';

export interface PersonaConfig {
  id: VoicePersona;
  name: string;
  tagline: string;
  avatarBg: string;
  pitch: number;
  rate: number;
}

export const VOICE_PERSONAS: Record<VoicePersona, PersonaConfig> = {
  serene: {
    id: 'serene',
    name: 'Serene Mentor',
    tagline: 'Gentle, grounding & meditative guidance',
    avatarBg: 'from-teal-500 to-emerald-600',
    pitch: 0.95,
    rate: 0.88,
  },
  empathetic: {
    id: 'empathetic',
    name: 'Empathetic Companion',
    tagline: 'Warm, attentive & comforting support',
    avatarBg: 'from-violet-500 to-indigo-600',
    pitch: 1.0,
    rate: 0.96,
  },
  uplifting: {
    id: 'uplifting',
    name: 'Uplifting Coach',
    tagline: 'Encouraging, inspiring & resilient energy',
    avatarBg: 'from-amber-400 to-rose-500',
    pitch: 1.05,
    rate: 1.05,
  },
};

class VoiceSynthesisService {
  private synth: SpeechSynthesis | null = null;
  private currentUtterance: SpeechSynthesisUtterance | null = null;
  private voices: SpeechSynthesisVoice[] = [];

  constructor() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      this.synth = window.speechSynthesis;
      this.initVoices();
      if (typeof window.speechSynthesis.onvoiceschanged !== 'undefined') {
        window.speechSynthesis.onvoiceschanged = () => this.initVoices();
      }
    }
  }

  private initVoices() {
    if (!this.synth) return;
    this.voices = this.synth.getVoices();
  }

  public isSupported(): boolean {
    return Boolean(this.synth);
  }

  public getVoices(): SpeechSynthesisVoice[] {
    if (this.voices.length === 0 && this.synth) {
      this.voices = this.synth.getVoices();
    }
    return this.voices;
  }

  private selectBestVoice(persona: VoicePersona): SpeechSynthesisVoice | null {
    const all = this.getVoices();
    if (all.length === 0) return null;

    // Filter English voices
    const enVoices = all.filter(v => v.lang.startsWith('en'));
    const pool = enVoices.length > 0 ? enVoices : all;

    if (persona === 'serene') {
      // Prefer calm, natural feminine/neutral voices if available
      const calm = pool.find(v => /samantha|natural|zira|karen|victoria|female/i.test(v.name));
      if (calm) return calm;
    } else if (persona === 'uplifting') {
      // Prefer clear, bright voices
      const bright = pool.find(v => /google|jenny|alex|daniel|male/i.test(v.name));
      if (bright) return bright;
    }

    // Default to Google or Microsoft default English voice
    const preferred = pool.find(v => v.default || /google us english|microsoft/i.test(v.name));
    return preferred || pool[0];
  }

  public speak({
    text,
    persona = 'empathetic',
    customRate,
    onStart,
    onEnd,
    onError,
  }: {
    text: string;
    persona?: VoicePersona;
    customRate?: number;
    onStart?: () => void;
    onEnd?: () => void;
    onError?: (err: any) => void;
  }): void {
    if (!this.synth) {
      onError?.(new Error('Speech Synthesis is not supported in this browser.'));
      return;
    }

    // Stop any existing speech
    this.stop();

    const config = VOICE_PERSONAS[persona];
    const utterance = new SpeechSynthesisUtterance(text);

    const voice = this.selectBestVoice(persona);
    if (voice) {
      utterance.voice = voice;
    }

    utterance.pitch = config.pitch;
    utterance.rate = customRate || config.rate;
    utterance.lang = 'en-US';

    utterance.onstart = () => {
      onStart?.();
    };

    utterance.onend = () => {
      this.currentUtterance = null;
      onEnd?.();
    };

    utterance.onerror = (e) => {
      this.currentUtterance = null;
      // 'interrupted' or 'canceled' are normal when stop() is called
      if (e.error !== 'interrupted' && e.error !== 'canceled') {
        onError?.(e);
      } else {
        onEnd?.();
      }
    };

    this.currentUtterance = utterance;
    this.synth.speak(utterance);
  }

  public pause(): void {
    if (this.synth?.speaking) {
      this.synth.pause();
    }
  }

  public resume(): void {
    if (this.synth?.paused) {
      this.synth.resume();
    }
  }

  public stop(): void {
    if (this.synth) {
      this.synth.cancel();
      this.currentUtterance = null;
    }
  }

  public isSpeaking(): boolean {
    return Boolean(this.synth?.speaking && !this.synth?.paused);
  }
}

export const voiceSynthesis = new VoiceSynthesisService();
