/**
 * Play signals: whether each game version works for the kids who play it. The SDK sends them
 * from inside the game (`packages/sdk/src/play-signals.ts`: load failures, first frame, first
 * input, stalls); the host page adds quitting early (it sees the kid leave the game screen) and
 * the frame rate comes from the `play-frames` reports. They are stored as `play-signal`
 * activity events with the game and version only (nothing personal: numbers and an error type),
 * summed up per version in the kid-test report and `/admin/versions`, and used to roll back a
 * version that keeps failing to load (`rollback.ts`).
 */

/** Leaving a game within this many seconds of its first frame is an early quit. */
export const EARLY_QUIT_SECONDS = 20;
/** Leaving a game still loading after this long counts (shorter is a kid tapping through). */
export const GAVE_UP_LOADING_SECONDS = 5;

export const PLAY_SIGNALS = [
  'load-failed',
  'first-frame',
  'first-input',
  'stalled',
  'early-quit',
  'left-loading',
] as const;
export type PlaySignalName = (typeof PLAY_SIGNALS)[number];

const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : undefined);
const ERROR_TYPE = /^[a-z]{1,12}:[A-Za-z]{1,40}$/;

/**
 * A signal message from the game, cut down to its known fields (anything else, or anything
 * malformed, is dropped), or null.
 */
export function signalData(msg: Record<string, unknown>): Record<string, unknown> | null {
  const signal = msg.signal;
  const ms = num(msg.ms);
  switch (signal) {
    case 'first-frame':
    case 'first-input':
      return ms === undefined ? null : { signal, ms: Math.round(ms) };
    case 'load-failed':
      return {
        signal,
        error: typeof msg.error === 'string' && ERROR_TYPE.test(msg.error) ? msg.error : 'unknown',
        ...(ms !== undefined && { ms: Math.round(ms) }),
      };
    case 'stalled': {
      const seconds = num(msg.seconds);
      const level = num(msg.level);
      if (seconds === undefined || level === undefined) return null;
      return { signal, seconds: Math.round(seconds), level, pressing: msg.pressing === true };
    }
    default:
      return null;
  }
}

/**
 * When the kid leaves a game screen (milliseconds on the page's clock): an early quit if the
 * game had drawn within the last 20 seconds, giving up if it never drew, else nothing.
 */
export function quitSignal(times: {
  openedAt: number;
  loadedAt: number | null;
  failed: boolean;
  now: number;
}): Record<string, unknown> | null {
  const { openedAt, loadedAt, failed, now } = times;
  if (loadedAt !== null) {
    const seconds = (now - loadedAt) / 1000;
    return seconds < EARLY_QUIT_SECONDS
      ? { signal: 'early-quit', seconds: Math.round(seconds * 10) / 10 }
      : null;
  }
  const waited = (now - openedAt) / 1000;
  return !failed && waited >= GAVE_UP_LOADING_SECONDS
    ? { signal: 'left-loading', seconds: Math.round(waited * 10) / 10 }
    : null;
}

interface SignalEvent {
  kind: string;
  gameId: string | null;
  data: Record<string, unknown>;
}

function median(xs: number[]): number | undefined {
  if (xs.length === 0) return undefined;
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length / 2;
  return s.length % 2 ? s[Math.floor(m)] : (s[m - 1]! + s[m]!) / 2;
}
const secs = (ms: number | undefined) => (ms === undefined ? '-' : `${(ms / 1000).toFixed(1)} s`);
const pct = (n: number, of: number) => (of ? `${Math.round((n / of) * 100)}%` : '-');

/** Signals for one version of one game. */
export interface VersionSignals {
  gameId: string;
  version: string;
  context: string;
  /** Times the game screen was opened: drew, failed, or the kid gave up waiting. */
  opened: number;
  loadFailed: number;
  /** Load failures by error type. */
  errors: Record<string, number>;
  leftLoading: number;
  firstFrameMs?: number;
  firstInputMs?: number;
  fps?: number;
  earlyQuits: number;
  stalled: number;
  /** Stalls where the kid kept pressing (stuck) rather than waiting (idle). */
  stuck: number;
}

/** The signals summed up per game version, in the order versions were first seen. */
export function signalsByVersion(events: SignalEvent[]): VersionSignals[] {
  const groups = new Map<
    string,
    { gameId: string; version: string; context: string; events: SignalEvent[] }
  >();
  for (const e of events) {
    if (!e.gameId || (e.kind !== 'play-signal' && e.kind !== 'play-frames')) continue;
    const version = typeof e.data.version === 'string' ? e.data.version : 'unknown';
    const key = `${e.gameId}/${version}`;
    const group = groups.get(key) ?? {
      gameId: e.gameId,
      version,
      context: typeof e.data.context === 'string' ? e.data.context : 'game',
      events: [],
    };
    group.events.push(e);
    groups.set(key, group);
  }
  return [...groups.values()].map(({ gameId, version, context, events: es }) => {
    const signals = es.filter((e) => e.kind === 'play-signal');
    const of = (name: PlaySignalName) => signals.filter((e) => e.data.signal === name);
    const failed = of('load-failed');
    const errors: Record<string, number> = {};
    for (const f of failed) {
      const type = typeof f.data.error === 'string' ? f.data.error : 'unknown';
      errors[type] = (errors[type] ?? 0) + 1;
    }
    const msOf = (name: PlaySignalName) => median(of(name).flatMap((e) => num(e.data.ms) ?? []));
    const fps = median(
      es
        .filter((e) => e.kind === 'play-frames')
        .flatMap((e) => num(e.data.median) ?? num(e.data.fps) ?? []),
    );
    const stalls = of('stalled');
    const firstFrameMs = msOf('first-frame');
    const firstInputMs = msOf('first-input');
    return {
      gameId,
      version,
      context,
      opened: of('first-frame').length + failed.length + of('left-loading').length,
      loadFailed: failed.length,
      errors,
      leftLoading: of('left-loading').length,
      ...(firstFrameMs !== undefined && { firstFrameMs }),
      ...(firstInputMs !== undefined && { firstInputMs }),
      ...(fps !== undefined && { fps }),
      earlyQuits: of('early-quit').length,
      stalled: stalls.length,
      stuck: stalls.filter((s) => s.data.pressing === true).length,
    };
  });
}

/**
 * One summary line, then (when there are signals) a `## Play signals` section: a row per game
 * version. `titleOf` names a game (already free of kids' names).
 */
export function playSignalsReport(
  events: SignalEvent[],
  titleOf: (gameId: string) => string,
): { summary: string; section: string[] } {
  const versions = signalsByVersion(events).filter((v) => v.opened > 0 || v.stalled > 0);
  if (versions.length === 0) return { summary: '- Play signals: no reports yet', section: [] };
  const total = (f: (v: VersionSignals) => number) => versions.reduce((n, v) => n + f(v), 0);
  const opened = total((v) => v.opened);
  const drew = total((v) => v.opened - v.loadFailed - v.leftLoading);
  const summary = `- Play signals: ${opened} games opened, ${total((v) => v.loadFailed)} failed to load, ${total((v) => v.leftLoading)} left while loading, ${total((v) => v.earlyQuits)} of ${drew} quit within ${EARLY_QUIT_SECONDS} s, ${total((v) => v.stalled)} runs stalled`;
  return {
    summary,
    section: [
      '## Play signals',
      '',
      `Each game version as kids opened it: whether it loaded (and the error type when not), seconds to the first frame and to the kid's first press, median frames a second, quits within ${EARLY_QUIT_SECONDS} s of the first frame, and runs with no progress for 60 s (stuck: the kid kept pressing). Worst first.`,
      '',
      '| Game | Version | Opened | Failed to load | Left loading | First frame | First press | FPS | Quit early | Stalled (stuck) |',
      '| ---- | ------- | -----: | -------------- | -----------: | ----------: | ----------: | --: | ---------: | --------------: |',
      ...versions
        .map((v) => ({
          v,
          bad: (v.loadFailed + v.leftLoading + v.earlyQuits + v.stalled) / Math.max(1, v.opened),
        }))
        .sort((a, b) => b.bad - a.bad)
        .slice(0, 40)
        .map(({ v }) => {
          const errors = Object.entries(v.errors)
            .map(([type, n]) => `${type} x${n}`)
            .join(', ');
          return `| ${titleOf(v.gameId).replace(/\|/g, '/')} | ${v.context === 'sneak-peek' ? 'peek ' : ''}${v.version.slice(0, 8)} | ${v.opened} | ${v.loadFailed ? `${v.loadFailed} (${errors})` : '0'} | ${v.leftLoading} | ${secs(v.firstFrameMs)} | ${secs(v.firstInputMs)} | ${v.fps === undefined ? '-' : Math.round(v.fps)} | ${v.earlyQuits} (${pct(v.earlyQuits, v.opened - v.loadFailed - v.leftLoading)}) | ${v.stalled}${v.stalled ? ` (${v.stuck})` : ''} |`;
        }),
      '',
    ],
  };
}
