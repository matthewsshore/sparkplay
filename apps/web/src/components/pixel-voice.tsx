'use client';
/**
 * Pixel's voice: Pixel reads each new message aloud (the browser's own speech, on the device,
 * nothing sent anywhere), so kids who can't read yet can follow along. A "Pixel talks" button
 * turns it off (remembered on this device). Browsers only speak after the kid has tapped or
 * typed something on the page, so the very first message may wait for "Listen".
 */
import { useEffect, useSyncExternalStore } from 'react';
import { Icon } from './icon';

const KEY = 'sparkplay:pixel-talks';
const EVENT = 'sparkplay:pixel-talks';

function talksOn(): boolean {
  try {
    return window.localStorage.getItem(KEY) !== 'off';
  } catch {
    return true;
  }
}

function subscribe(onChange: () => void) {
  window.addEventListener(EVENT, onChange);
  window.addEventListener('storage', onChange);
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener('storage', onChange);
  };
}

/** Whether Pixel talks (false on the server and in browsers without speech). */
export function usePixelTalks(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => 'speechSynthesis' in window && talksOn(),
    () => false,
  );
}

/** A friendly voice when the device has one (falls back to the default voice). */
function pickVoice(): SpeechSynthesisVoice | undefined {
  const voices = window.speechSynthesis.getVoices().filter((v) => v.lang.startsWith('en'));
  for (const name of ['Samantha', 'Google US English', 'Karen', 'Moira', 'Microsoft Aria']) {
    const v = voices.find((x) => x.name.includes(name));
    if (v) return v;
  }
  return voices.find((v) => v.default) ?? voices[0];
}

/** Says `text` in Pixel's voice, stopping anything Pixel was saying. */
export function speak(text: string, onEnd?: () => void): void {
  if (!('speechSynthesis' in window)) return;
  const synth = window.speechSynthesis;
  synth.cancel();
  // Emoji are read out by name ("sparkles"): leave them out.
  const words = text.replace(/\p{Extended_Pictographic}|️/gu, '').trim();
  if (!words) return;
  const utterance = new SpeechSynthesisUtterance(words);
  utterance.rate = 0.95;
  utterance.pitch = 1.1;
  const voice = pickVoice();
  if (voice) utterance.voice = voice;
  if (onEnd) {
    utterance.onend = onEnd;
    utterance.onerror = onEnd;
  }
  synth.speak(utterance);
}

/** Stops Pixel talking (e.g. when the kid starts to talk). */
export function hush(): void {
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
}

/** Reads `text` aloud once when it appears (a new Pixel message), if Pixel talks. */
export function AutoSpeak({ text }: { text: string }) {
  const on = usePixelTalks();
  useEffect(() => {
    if (!on || !text) return;
    // Browsers refuse speech before the kid has interacted with the page; skip quietly then.
    const activation = (navigator as { userActivation?: { hasBeenActive: boolean } })
      .userActivation;
    if (activation && !activation.hasBeenActive) return;
    // Voices load lazily on some browsers: wait a moment for the friendly one.
    const timer = setTimeout(() => speak(text), 250);
    return () => clearTimeout(timer);
  }, [on, text]);
  useEffect(() => () => hush(), []);
  return null;
}

/** The "Pixel talks" switch for the chat header. */
export function TalkToggle() {
  const on = usePixelTalks();
  const supported = useSyncExternalStore(
    () => () => {},
    () => 'speechSynthesis' in window,
    () => false,
  );
  if (!supported) return null;
  const toggle = () => {
    try {
      window.localStorage.setItem(KEY, on ? 'off' : 'on');
    } catch {
      // Private mode: the switch just doesn't stick.
    }
    if (on) hush();
    window.dispatchEvent(new Event(EVENT));
  };
  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={on}
      data-testid="talk-toggle"
      className="ml-auto flex min-h-11 items-center gap-1.5 rounded-xl px-3 text-sm font-semibold text-sky-soft hover:bg-surface"
    >
      <Icon name={on ? 'speaker' : 'close'} className="size-5" />
      {on ? 'Pixel talks' : 'Pixel is quiet'}
    </button>
  );
}
