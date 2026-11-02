import { describe, expect, it, vi } from 'vitest';
import { ErrorReporter, MAX_ERRORS, REPORT_LOG_ENTRIES, type GameInfo } from './error-report.js';
import { loadManifest } from './runtime/manifest.js';
import { arenaManifest } from './runtime/test-manifests.js';
import { World } from './runtime/world.js';

const info = (log = 3): GameInfo => ({
  game: 'Arena',
  sceneId: 'one',
  step: 42,
  seed: 7,
  inputLog: Array.from({ length: log }, (_, i) => ({ step: i + 1, actions: [] })),
});

describe('ErrorReporter', () => {
  it('logs, posts to the parent frame and calls onError with a replayable report', () => {
    const console = { error: vi.fn() };
    const parent = { postMessage: vi.fn() };
    const onError = vi.fn();
    const reporter = new ErrorReporter({ console, parent, onError });
    const report = reporter.report(new Error('boom'), 'script', info(), 'sneeze');
    expect(report).toMatchObject({
      message: 'boom',
      source: 'script',
      script: 'sneeze',
      step: 42,
      seed: 7,
      game: 'Arena',
    });
    expect(report!.inputLog).toHaveLength(3);
    expect(console.error).toHaveBeenCalledWith(
      expect.stringMatching(/error in script "sneeze" at step 42 \(seed 7\): boom/),
    );
    expect(parent.postMessage).toHaveBeenCalledWith({ type: 'sparkplay:error', report }, '*');
    expect(onError).toHaveBeenCalledWith(report);
  });

  it('keeps only the latest input log entries, and accepts non-Error values', () => {
    const reporter = new ErrorReporter({ console: { error: () => {} } });
    const report = reporter.report('just text', 'window', info(REPORT_LOG_ENTRIES + 10));
    expect(report!.message).toBe('just text');
    expect(report!.inputLog).toHaveLength(REPORT_LOG_ENTRIES);
  });

  it('stops after too many errors', () => {
    const reporter = new ErrorReporter({ console: { error: () => {} } });
    for (let i = 0; i < MAX_ERRORS; i++) reporter.report(new Error('x'), 'loop', info());
    expect(reporter.tooMany).toBe(true);
    expect(reporter.report(new Error('y'), 'loop', info())).toBeUndefined();
    reporter.reset();
    expect(reporter.tooMany).toBe(false);
    expect(reporter.report(new Error('z'), 'loop', info())).toBeDefined();
  });
});

describe('script errors in the world', () => {
  it('are reported and skipped when onScriptError is set; the game carries on', () => {
    const m = arenaManifest();
    m.hooks = [{ on: 'update', script: 'broken' }];
    const errors: string[] = [];
    let ticks = 0;
    const world = new World(loadManifest(m), {
      seed: 1,
      scripts: {
        broken: (ctx) => {
          ticks++;
          if (ctx.step % 2 === 0) throw new Error(`bad step ${ctx.step}`);
          ctx.timers.after(0.05, () => {
            throw new Error('bad timer');
          });
        },
      },
      onScriptError: (error, script) => errors.push(`${script}: ${(error as Error).message}`),
    });
    for (let i = 0; i < 10; i++) world.step();
    expect(ticks).toBe(10);
    expect(world.getState().step).toBe(10);
    expect(errors).toContain('broken: bad step 2');
    expect(errors).toContain('(timer): bad timer');
  });

  it('are thrown without onScriptError (so tests see them)', () => {
    const m = arenaManifest();
    m.hooks = [{ on: 'update', script: 'broken' }];
    const world = new World(loadManifest(m), {
      seed: 1,
      scripts: {
        broken: () => {
          throw new Error('boom');
        },
      },
    });
    expect(() => world.step()).toThrow('boom');
  });
});
