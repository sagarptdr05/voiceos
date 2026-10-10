// Web Speech API wrapper. Only reports "supported" when the browser actually exposes SpeechRecognition.
import { useCallback, useEffect, useRef, useState } from 'react';

export type VoiceState = 'unsupported' | 'idle' | 'requesting' | 'listening' | 'processing' | 'error';

// Minimal typings — the Web Speech API is not in the standard TS DOM lib.
interface SRAlternative {
  transcript: string;
  confidence: number;
}
interface SRResult {
  isFinal: boolean;
  0: SRAlternative;
  length: number;
}
interface SREvent {
  resultIndex: number;
  results: { length: number; [i: number]: SRResult };
}
interface SRErrorEvent {
  error: string;
  message?: string;
}
interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onresult: ((e: SREvent) => void) | null;
  onerror: ((e: SRErrorEvent) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}
type SRCtor = new () => SpeechRecognitionLike;

function getCtor(): SRCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as { SpeechRecognition?: SRCtor; webkitSpeechRecognition?: SRCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export const VOICE_SUPPORTED = getCtor() !== null;

const ERROR_MESSAGES: Record<string, string> = {
  'not-allowed': 'Microphone access was denied. Allow microphone permission in your browser settings, or type your command instead.',
  'service-not-allowed': 'Speech recognition is blocked in this browser context. Use the text input instead.',
  'no-speech': "I didn't hear anything. Try again and speak after the tone, or type your command.",
  'audio-capture': 'No microphone was found. Connect a microphone or type your command.',
  network: 'Speech recognition needs a network connection in this browser (the browser vendor processes audio). Type your command instead.',
  aborted: 'Listening was cancelled.',
  'language-not-supported': 'The selected voice language is not supported by this browser. Change it in Settings.',
};

export interface SpeechOptions {
  lang: string;
  onFinal: (transcript: string) => void;
}

export function useSpeechRecognition({ lang, onFinal }: SpeechOptions) {
  const [state, setState] = useState<VoiceState>(VOICE_SUPPORTED ? 'idle' : 'unsupported');
  const [interim, setInterim] = useState('');
  const [error, setError] = useState<string | null>(null);
  const rec = useRef<SpeechRecognitionLike | null>(null);
  const finalText = useRef('');
  const hadError = useRef(false);
  const onFinalRef = useRef(onFinal);
  onFinalRef.current = onFinal;

  const stop = useCallback(() => {
    try {
      rec.current?.stop();
    } catch {
      /* already stopped */
    }
  }, []);

  const cancel = useCallback(() => {
    try {
      hadError.current = true;
      rec.current?.abort();
    } catch {
      /* ignore */
    }
    setInterim('');
    setState(VOICE_SUPPORTED ? 'idle' : 'unsupported');
  }, []);

  const start = useCallback(() => {
    const Ctor = getCtor();
    if (!Ctor) {
      setState('unsupported');
      setError('Voice input is not supported in this browser. Chrome, Edge and Safari support it; you can always type commands.');
      return;
    }
    if (rec.current) {
      try {
        rec.current.abort();
      } catch {
        /* ignore */
      }
    }
    const r = new Ctor();
    r.lang = lang;
    r.continuous = false;
    r.interimResults = true;
    r.maxAlternatives = 1;
    finalText.current = '';
    hadError.current = false;
    setError(null);
    setInterim('');
    setState('requesting');

    r.onstart = () => setState('listening');
    r.onresult = (e) => {
      let interimT = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i];
        if (res.isFinal) finalText.current += res[0].transcript;
        else interimT += res[0].transcript;
      }
      setInterim((finalText.current + ' ' + interimT).trim());
    };
    r.onerror = (e) => {
      hadError.current = true;
      if (e.error === 'aborted') {
        setState('idle');
        return;
      }
      setError(ERROR_MESSAGES[e.error] ?? `Speech recognition error: ${e.error}. Type your command instead.`);
      setState('error');
    };
    r.onend = () => {
      rec.current = null;
      if (hadError.current) return;
      const text = finalText.current.trim();
      if (!text) {
        setError(ERROR_MESSAGES['no-speech']);
        setState('error');
        setInterim('');
        return;
      }
      setState('processing');
      setInterim(text);
      onFinalRef.current(text);
      setTimeout(() => {
        setState('idle');
        setInterim('');
      }, 600);
    };

    rec.current = r;
    try {
      r.start();
    } catch (err) {
      hadError.current = true;
      setError(err instanceof Error ? err.message : 'Could not start speech recognition.');
      setState('error');
    }
  }, [lang]);

  useEffect(() => () => rec.current?.abort(), []);

  const clearError = useCallback(() => {
    setError(null);
    setState((s) => (s === 'error' ? 'idle' : s));
  }, []);

  return { supported: VOICE_SUPPORTED, state, interim, error, start, stop, cancel, clearError };
}

export function speak(text: string, lang: string) {
  try {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text.slice(0, 220));
    u.lang = lang;
    u.rate = 1.05;
    window.speechSynthesis.speak(u);
  } catch {
    /* speech synthesis is optional */
  }
}
