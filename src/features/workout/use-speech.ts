import { useCallback, useEffect, useRef, useState } from 'react';

/** The slice of the browser's speech recognition this app uses (not in TypeScript's DOM types). */
type Recognition = {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
};
type RecognitionCtor = new () => Recognition;

function recognitionCtor(): RecognitionCtor | null {
  const w = window as unknown as {
    SpeechRecognition?: RecognitionCtor;
    webkitSpeechRecognition?: RecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export type Speech = {
  supported: boolean;
  listening: boolean;
  error: string | null;
  /** Starts listening once; `onText` gets the sentence when the browser has it. */
  start: (onText: (text: string) => void) => void;
  stop: () => void;
};

const MESSAGES: Record<string, string> = {
  'not-allowed': 'Microphone is blocked for Bearbell. Allow it in the browser settings.',
  'service-not-allowed': 'Voice input is turned off on this phone.',
  'no-speech': "Didn't hear anything. Try again.",
  'audio-capture': 'No microphone found.',
  network: 'Voice needs an internet connection. You can type instead.',
};

/**
 * Chrome turns speech into text (it needs the network); the text then goes the same way as
 * typed text. Where the browser has no speech recognition, `supported` is false and the mic is hidden.
 */
export function useSpeech(): Speech {
  const [listening, setListening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const active = useRef<Recognition | null>(null);
  const supported = recognitionCtor() !== null;

  useEffect(() => () => active.current?.abort(), []);

  const start = useCallback((onText: (text: string) => void) => {
    const Ctor = recognitionCtor();
    if (!Ctor) return;
    const rec = new Ctor();
    rec.lang = 'en-US';
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.continuous = false;
    rec.onresult = (e) => {
      const text = e.results[0]?.[0]?.transcript?.trim();
      if (text) onText(text);
    };
    rec.onerror = (e) => setError(MESSAGES[e.error] ?? "Couldn't use the microphone.");
    rec.onend = () => {
      setListening(false);
      active.current = null;
    };
    setError(null);
    active.current = rec;
    try {
      rec.start();
      setListening(true);
    } catch {
      setError("Couldn't start the microphone.");
    }
  }, []);

  const stop = useCallback(() => active.current?.stop(), []);

  return { supported, listening, error, start, stop };
}
