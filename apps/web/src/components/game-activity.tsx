'use client';
/**
 * Listens to the game in its sandboxed frame and records how play goes: each run's start and
 * end (score, level, seconds, win or loss), how smoothly it ran on the device (frames a second),
 * and any error inside the game, with the seed so it can be replayed. Only messages from this page's own game frame count.
 */
import { useEffect } from 'react';
import { sendActivity } from '@/activity/client';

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
    const onMessage = (event: MessageEvent) => {
      const frame = document.getElementById(frameId) as HTMLIFrameElement | null;
      if (!frame || event.source !== frame.contentWindow) return;
      const msg = event.data as { type?: string; [key: string]: unknown } | null;
      if (!msg || typeof msg.type !== 'string' || sent >= MAX_EVENTS) return;
      const where = { context, version: bundleKey.split('/').at(-1) };
      if (msg.type === 'sparkplay:play') {
        const { result, reason, score, seconds, level, levels } = msg;
        sent++;
        sendActivity(
          msg.event === 'end' ? 'play-end' : 'play-start',
          { result, reason, score, seconds, level, levels, ...where },
          gameId,
        );
      } else if (msg.type === 'sparkplay:frames') {
        const { fps, slowest, seconds, screen, ratio, gpu } = msg;
        sent++;
        sendActivity(
          'play-frames',
          { fps, slowest, seconds, screen, ratio, gpu, ...where },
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
    return () => window.removeEventListener('message', onMessage);
  }, [frameId, gameId, context, bundleKey]);
  return null;
}
