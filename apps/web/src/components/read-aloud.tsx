'use client';
/**
 * "Listen": reads a Pixel message aloud with the browser's own speech (no provider, nothing
 * sent anywhere), for kids who can't read yet. Hidden where speech isn't available. Browsers
 * only speak after a tap, so this is a button, not automatic.
 */
import { useEffect, useState, useSyncExternalStore } from 'react';
import { Icon } from './icon';

const noSubscribe = () => () => {};

export function ReadAloud({ text }: { text: string }) {
  // False on the server and the first render, then the browser's answer (no hydration mismatch).
  const supported = useSyncExternalStore(
    noSubscribe,
    () => 'speechSynthesis' in window,
    () => false,
  );
  const [speaking, setSpeaking] = useState(false);

  useEffect(
    () => () => {
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    },
    [],
  );

  if (!supported) return null;

  const toggle = () => {
    const synth = window.speechSynthesis;
    synth.cancel();
    if (speaking) {
      setSpeaking(false);
      return;
    }
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 0.95;
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    setSpeaking(true);
    synth.speak(utterance);
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={speaking}
      className="mt-1.5 inline-flex min-h-8 items-center gap-1 rounded-lg px-1.5 text-xs font-semibold text-sky-soft hover:bg-chip"
    >
      <Icon name={speaking ? 'close' : 'speaker'} className="size-4" />
      {speaking ? 'Stop' : 'Listen'}
    </button>
  );
}
