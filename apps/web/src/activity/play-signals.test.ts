import { describe, expect, it } from 'vitest';
import { parseActivity } from './activity';
import { playSignalsReport, quitSignal, signalData, signalsByVersion } from './play-signals';

describe('play signals in the web app', () => {
  it('keeps only the known fields of a signal from the game', () => {
    expect(
      signalData({ type: 'sparkplay:signal', signal: 'first-frame', ms: 1200.7, name: 'Maya' }),
    ).toEqual({
      signal: 'first-frame',
      ms: 1201,
    });
    expect(signalData({ signal: 'load-failed', error: 'Maya broke it', ms: 30 })).toEqual({
      signal: 'load-failed',
      error: 'unknown',
      ms: 30,
    });
    expect(signalData({ signal: 'load-failed', error: 'script:TypeError' })).toMatchObject({
      error: 'script:TypeError',
    });
    expect(signalData({ signal: 'stalled', seconds: 61.2, level: 2, pressing: 'yes' })).toEqual({
      signal: 'stalled',
      seconds: 61,
      level: 2,
      pressing: false,
    });
    expect(signalData({ signal: 'first-input' })).toBeNull();
    expect(signalData({ signal: 'early-quit', seconds: 3 })).toBeNull(); // the host decides that
    expect(signalData({ signal: 'hello' })).toBeNull();
  });

  it('leaving soon after the first frame is an early quit; leaving a slow load is giving up', () => {
    expect(quitSignal({ openedAt: 0, loadedAt: 2000, failed: false, now: 14_000 })).toEqual({
      signal: 'early-quit',
      seconds: 12,
    });
    expect(quitSignal({ openedAt: 0, loadedAt: 2000, failed: false, now: 30_000 })).toBeNull();
    expect(quitSignal({ openedAt: 0, loadedAt: null, failed: false, now: 9000 })).toEqual({
      signal: 'left-loading',
      seconds: 9,
    });
    // A quick tap through (or React mounting twice in dev) isn't giving up.
    expect(quitSignal({ openedAt: 0, loadedAt: null, failed: false, now: 50 })).toBeNull();
    // A load failure was already reported.
    expect(quitSignal({ openedAt: 0, loadedAt: null, failed: true, now: 9000 })).toBeNull();
  });

  it('stores signals as activity events', () => {
    expect(
      parseActivity({
        kind: 'play-signal',
        data: { signal: 'first-frame', ms: 900, version: 'b1' },
      }),
    ).toEqual({ kind: 'play-signal', data: { signal: 'first-frame', ms: 900, version: 'b1' } });
  });

  it('sums the signals up per game version', () => {
    const ev = (data: Record<string, unknown>, kind = 'play-signal', gameId = 'g1') => ({
      kind,
      gameId,
      data: { version: 'v1', context: 'game', ...data },
    });
    const events = [
      ev({ signal: 'first-frame', ms: 1000 }),
      ev({ signal: 'first-frame', ms: 3000 }),
      ev({ signal: 'first-frame', ms: 2000 }),
      ev({ signal: 'first-input', ms: 4000 }),
      ev({ signal: 'load-failed', error: 'start:Error' }),
      ev({ signal: 'load-failed', error: 'start:Error' }),
      ev({ signal: 'left-loading', seconds: 8 }),
      ev({ signal: 'early-quit', seconds: 4 }),
      ev({ signal: 'stalled', seconds: 60, level: 1, pressing: false }),
      ev({ fps: 50, median: 58 }, 'play-frames'),
      ev({ fps: 20 }, 'play-frames'),
      ev({ signal: 'first-frame', ms: 500, version: 'v2' }),
      ev({ signal: 'first-frame', ms: 500 }, 'play-signal', 'g2'),
      ev({ signal: 'voice' }, 'voice'),
    ];
    const [v1, v2, g2] = signalsByVersion(events);
    expect(v1).toEqual({
      gameId: 'g1',
      version: 'v1',
      context: 'game',
      opened: 6,
      loadFailed: 2,
      errors: { 'start:Error': 2 },
      leftLoading: 1,
      firstFrameMs: 2000,
      firstInputMs: 4000,
      fps: 39,
      earlyQuits: 1,
      stalled: 1,
      stuck: 0,
    });
    expect(v2).toMatchObject({ version: 'v2', opened: 1, loadFailed: 0 });
    expect(g2).toMatchObject({ gameId: 'g2', opened: 1 });

    const report = playSignalsReport(events, (id) => (id === 'g1' ? 'Fox | Run' : 'Space'));
    expect(report.summary).toBe(
      '- Play signals: 8 games opened, 2 failed to load, 1 left while loading, 1 of 5 quit within 20 s, 1 runs stalled',
    );
    // Worst version first; no stray table pipes from titles.
    const rows = report.section.filter((l) => l.startsWith('| Fox') || l.startsWith('| Space'));
    expect(rows[0]).toBe(
      '| Fox / Run | v1 | 6 | 2 (start:Error x2) | 1 | 2.0 s | 4.0 s | 39 | 1 (33%) | 1 (0) |',
    );
    expect(rows).toHaveLength(3);
  });

  it('says so when there are no signals yet', () => {
    expect(playSignalsReport([], () => '')).toEqual({
      summary: '- Play signals: no reports yet',
      section: [],
    });
  });
});
