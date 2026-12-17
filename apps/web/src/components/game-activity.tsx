'use client';
/**
 * Listens to the game in its sandboxed frame and records how play goes: each run's start and
 * end (score, level, seconds, win or loss), how smoothly it ran on the device (frames a second),
 * and any error inside the game, with the seed so it can be replayed; and the play signals (whether
 * the game loaded, how fast, early quits and stalls; `activity/play-signals.ts`). Only messages
 * from this page's own game frame count.
 */
import { useEffect } from 'react';
import { sendActivity } from '@/activity/client';
import { quitSignal, signalData } from '@/activity/play-signals';

/** At most this many events per game screen, so a broken game can't flood the log. */
const MAX_EVENTS = 60;

export function GameActivity(props: {
  frameId: string;
  gameId: string;
  /** Which build is playing: the sneak peek or the launched game. */
  context: 'sneak-peek' | 'game';
  bundleKey: string;
}) {
  const { frameId, gameId, context, bundleKey } = props;
  useEffect(() => {
    let sent = 0;
    const where = { context, version: bundleKey.split('/').at(-1) };
    const openedAt = performance.now();
    let loadedAt: number | null = null;
    let failed = false;
    let left = false;
    // Leaving the game screen (or the page): an early quit, or giving up on a game still loading.
    const onLeave = () => {
      if (left) return;
      left = true;
      const quit = quitSignal({ openedAt, loadedAt, failed, now: performance.now() });
      if (quit) sendActivity('play-signal', { ...quit, ...where }, gameId);
    };
    const onMessage = (event: MessageEvent) => {
      const frame = document.getElementById(frameId) as HTMLIFrameElement | null;
      if (!frame || event.source !== frame.contentWindow) return;
      const msg = event.data as { type?: string; [key: string]: unknown } | null;
      if (!msg || typeof msg.type !== 'string' || sent >= MAX_EVENTS) return;
      if (msg.type === 'sparkplay:signal') {
        const data = signalData(msg);
        if (!data) return;
        if (data.signal === 'first-frame') loadedAt = performance.now();
        if (data.signal === 'load-failed') failed = true;
        sent++;
        sendActivity('play-signal', { ...data, ...where }, gameId);
      } else if (msg.type === 'sparkplay:play') {
        const { result, reason, score, seconds, level, levels } = msg;
        sent++;
        sendActivity(
          msg.event === 'end' ? 'play-end' : 'play-start',
          { result, reason, score, seconds, level, levels, ...where },
          gameId,
        );
      } else if (msg.type === 'sparkplay:frames') {
        const { fps, median, slowest, seconds, screen, ratio, gpu } = msg;
        sent++;
        sendActivity(
          'play-frames',
          { fps, median, slowest, seconds, screen, ratio, gpu, ...where },
          gameId,
        );
      } else if (msg.type === 'sparkplay:error') {
        const report = (msg.report ?? {}) as Record<string, unknown>;
        sent++;
        sendActivity(
          'game-error',
          {
            message: report.message,
            source: report.source,
            script: report.script,
            sceneId: report.sceneId,
            step: report.step,
            seed: report.seed,
            stack: typeof report.stack === 'string' ? report.stack.slice(0, 400) : undefined,
            ...where,
          },
          gameId,
        );
      }
    };
    window.addEventListener('message', onMessage);
    window.addEventListener('pagehide', onLeave);
    return () => {
      window.removeEventListener('message', onMessage);
      window.removeEventListener('pagehide', onLeave);
      onLeave();
    };
  }, [frameId, gameId, context, bundleKey]);
  return null;
}
