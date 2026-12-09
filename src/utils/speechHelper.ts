import type { Language } from '../types/mandisetu';

export interface BrowserSpeechRecognitionEvent {
  results: ArrayLike<ArrayLike<{ transcript: string }>>;
}

export interface BrowserSpeechRecognition {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((ev: BrowserSpeechRecognitionEvent) => void) | null;
  onerror: ((ev?: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

const BCP47_MAP: Record<Language, string> = {
  mr: 'mr-IN',
  hi: 'hi-IN',
  en: 'en-IN',
};

export function isSpeechRecognitionSupported(): boolean {
  if (typeof window === 'undefined') return false;
  return 'SpeechRecognition' in window || 'webkitSpeechRecognition' in window;
}

export function isSpeechSynthesisSupported(): boolean {
  if (typeof window === 'undefined') return false;
  return 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';
}

export function startVoiceRecognition(params: {
  language: Language;
  onResult: (transcript: string) => void;
  onError?: (errorCode?: string) => void;
  onEnd?: () => void;
}): BrowserSpeechRecognition | null {
  if (!isSpeechRecognitionSupported()) return null;

  const w = window as unknown as Record<string, new () => BrowserSpeechRecognition>;
  const SpeechCtor = w.SpeechRecognition || w.webkitSpeechRecognition;
  const rec = new SpeechCtor();
  rec.lang = BCP47_MAP[params.language] || 'mr-IN';
  rec.interimResults = false;
  rec.maxAlternatives = 1;
  rec.onresult = (event) => {
    const spoken = event.results?.[0]?.[0]?.transcript || '';
    if (spoken.trim()) {
      params.onResult(spoken.trim());
    }
  };
  rec.onerror = (ev) => {
    params.onError?.(ev?.error);
  };
  rec.onend = () => {
    params.onEnd?.();
  };
  rec.start();
  return rec;
}

export function stopSpeaking(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

export function speakText(params: {
  text: string;
  language: Language;
  onStart?: () => void;
  onEnd?: () => void;
  onError?: () => void;
}): boolean {
  if (!isSpeechSynthesisSupported()) {
    params.onError?.();
    return false;
  }

  const synth = window.speechSynthesis;
  synth.cancel();

  const utter = new SpeechSynthesisUtterance(params.text);
  const targetLang = BCP47_MAP[params.language] || 'en-IN';
  utter.lang = targetLang;
  utter.rate = 0.92; // Clear, unhurried pace for rural & Marathi/Hindi users
  utter.pitch = 1;

  const voices = synth.getVoices();
  if (voices.length > 0) {
    const prefix = params.language === 'mr' ? 'mr' : params.language === 'hi' ? 'hi' : 'en';
    const exactVoice =
      voices.find((v) => v.lang.toLowerCase() === targetLang.toLowerCase()) ||
      voices.find((v) => v.lang.toLowerCase().startsWith(prefix)) ||
      (params.language === 'mr'
        ? voices.find((v) => v.lang.toLowerCase().startsWith('hi'))
        : undefined);
    if (exactVoice) {
      utter.voice = exactVoice;
    }
  }

  utter.onstart = () => params.onStart?.();
  utter.onend = () => params.onEnd?.();
  utter.onerror = () => params.onError?.();

  synth.speak(utter);
  return true;
}
