'use client';
/**
 * The microphone button next to a text box: tap, talk, tap again, and the words appear in the
 * box for the kid to check and send. Speech is turned into text on the device (see
 * `src/voice`); no audio is sent or kept. Hidden where the browser can't record or this app
 * has no voice files.
 */
import { useEffect, useRef, useState } from 'react';
import { MAX_RECORDING_SECONDS } from '@/voice/config';
import { NOTICES, voiceLabels, type VoiceNotice, type VoicePhase } from '@/voice/messages';
import { prepare, transcribe, voiceInstalled } from '@/voice/recognizer';
import { canRecord, MicError, startRecording, type Recording } from '@/voice/recorder';
import { cleanTranscript, isSilent, joinText } from '@/voice/transcript';
import { Icon } from './icon';
import { hush } from './pixel-voice';

export function VoiceButton(props: {
  /** The text box the words go into. */
  inputId: string;
  /** Show the button before the browser check (tests and previews). */
  initiallyAvailable?: boolean;
}) {
  const [available, setAvailable] = useState(props.initiallyAvailable ?? false);
  const [state, setState] = useState<VoicePhase>({ phase: 'idle' });
  const [notice, setNotice] = useState<VoiceNotice | null>(null);
  const recording = useRef<Recording | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    let live = true;
    if (canRecord()) void voiceInstalled().then((ok) => live && setAvailable(ok));
    return () => {
      live = false;
      recording.current?.cancel();
      if (timer.current) clearInterval(timer.current);
    };
  }, []);

  if (!available) return null;

  const finish = async () => {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
    const rec = recording.current;
    recording.current = null;
    if (!rec) return;
    setState({ phase: 'thinking', download: null });
    try {
      const samples = await rec.stop();
      if (isSilent(samples)) {
        setNotice('silent');
        return;
      }
      const text = cleanTranscript(
        await transcribe(samples, (download) => setState({ phase: 'thinking', download })),
      );
      if (!text) {
        setNotice('silent');
        return;
      }
      const input = document.getElementById(props.inputId) as HTMLInputElement | null;
      if (input) {
        input.value = joinText(input.value, text);
        input.dispatchEvent(new Event('input', { bubbles: true }));
        input.focus();
      }
    } catch (error) {
      console.warn('Sparkplay voice input failed:', error);
      setNotice('failed');
    } finally {
      setState({ phase: 'idle' });
    }
  };

  const begin = async () => {
    setNotice(null);
    hush(); // Pixel stops talking so the microphone hears only the kid.
    try {
      recording.current = await startRecording();
    } catch (error) {
      setNotice(error instanceof MicError ? error.problem : 'failed');
      return;
    }
    // The model downloads while the kid talks (only the first time; then it's cached).
    void prepare().catch(() => {});
    let seconds = 0;
    setState({ phase: 'listening', seconds });
    timer.current = setInterval(() => {
      seconds += 1;
      setState({ phase: 'listening', seconds });
      if (seconds >= MAX_RECORDING_SECONDS) void finish();
    }, 1000);
  };

  const labels = voiceLabels(state);
  const status = notice ? NOTICES[notice] : labels.status;
  const listening = state.phase === 'listening';
  return (
    <>
      <button
        type="button"
        onClick={() => void (listening ? finish() : state.phase === 'idle' ? begin() : undefined)}
        disabled={state.phase === 'thinking'}
        aria-label={labels.button}
        aria-pressed={listening}
        data-testid="voice-button"
        className={`flex size-12 shrink-0 items-center justify-center rounded-full border-2 ${
          listening
            ? 'animate-pulse border-coral bg-coral text-deep'
            : 'border-sky text-sky-soft hover:bg-chip'
        } disabled:opacity-60`}
      >
        <Icon name={listening ? 'stop' : 'mic'} className="size-6" />
      </button>
      {status && (
        <p
          role="status"
          data-testid="voice-status"
          className="absolute inset-x-4 bottom-full mb-2 rounded-xl bg-surface-raised px-3.5 py-2 text-sm text-ink shadow-lg"
        >
          {status}
        </p>
      )}
    </>
  );
}
