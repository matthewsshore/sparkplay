'use client';
/**
 * The microphone button next to a text box: tap, talk, tap again, and the words appear in the
 * box for the kid to check and send. Speech is turned into text on the device (see
 * `src/voice`); no audio is sent or kept. Hidden where the browser can't record or this app
 * has no voice files. The recording and speech code loads on the first tap (`@/voice/listen`).
 */
import { useEffect, useRef, useState } from 'react';
import { MAX_RECORDING_SECONDS } from '@/voice/config';
import { NOTICES, voiceLabels, type VoiceNotice, type VoicePhase } from '@/voice/messages';
import { canRecord, voiceInstalled } from '@/voice/available';
import type { Recording } from '@/voice/listen';
import { sendActivity } from '@/activity/client';
import { Icon } from './icon';
import { hush } from './pixel-voice';

/** The voice code the page needs once the kid taps the microphone (loaded once, then cached). */
const listen = () => import('@/voice/listen');

export function VoiceButton(props: {
  /** The text box the words go into. */
  inputId: string;
  /** The game being talked about, for the activity log. */
  gameId?: string;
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
    if (canRecord())
      void voiceInstalled().then((ok) => {
        if (!live) return;
        setAvailable(ok);
        // Fetched once the page is idle, so a tap starts recording at once (still a gesture).
        const fetchIt = () => void listen().catch(() => {});
        if (!ok) return;
        // Safari has no requestIdleCallback.
        const idle = (window as Partial<Window>).requestIdleCallback?.bind(window);
        if (idle) idle(fetchIt);
        else setTimeout(fetchIt, 500);
      });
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
    // For the activity log: how long the kid talked, how long the words took, what was heard.
    const log = (data: Record<string, unknown>) =>
      sendActivity('voice', { ...data, field: props.inputId }, props.gameId);
    const started = Date.now();
    let talked = 0;
    try {
      const { cleanTranscript, isSilent, joinText, transcribe } = await listen();
      const samples = await rec.stop();
      talked = Math.round((samples.length / 16_000) * 10) / 10;
      if (isSilent(samples)) {
        setNotice('silent');
        log({ result: 'silent', seconds: talked });
        return;
      }
      const heard = await transcribe(samples, (download) =>
        setState({ phase: 'thinking', download }),
      );
      const text = cleanTranscript(heard);
      log({
        result: text ? 'heard' : 'no-words',
        heard,
        seconds: talked,
        waitMs: Date.now() - started,
      });
      if (!text) {
        setNotice('silent');
        return;
      }
      const input = document.getElementById(props.inputId) as
        HTMLInputElement | HTMLTextAreaElement | null;
      if (input) {
        // Spoken words keep to the box's own limit, like typed ones.
        input.value = joinText(
          input.value,
          text,
          input.maxLength > 0 ? input.maxLength : undefined,
        );
        input.dispatchEvent(new Event('input', { bubbles: true }));
        input.focus();
      }
    } catch (error) {
      console.warn('Sparkplay voice input failed:', error);
      setNotice('failed');
      log({ result: 'failed', error: String(error).slice(0, 200), seconds: talked });
    } finally {
      setState({ phase: 'idle' });
    }
  };

  const begin = async () => {
    setNotice(null);
    hush(); // Pixel stops talking so the microphone hears only the kid.
    let voice: Awaited<ReturnType<typeof listen>> | undefined;
    try {
      voice = await listen();
      recording.current = await voice.startRecording();
    } catch (error) {
      const problem = voice && error instanceof voice.MicError ? error.problem : 'failed';
      setNotice(problem);
      sendActivity('voice', { result: `mic-${problem}`, field: props.inputId }, props.gameId);
      return;
    }
    // The model downloads while the kid talks (only the first time; then it's cached).
    void voice.prepare().catch(() => {});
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
