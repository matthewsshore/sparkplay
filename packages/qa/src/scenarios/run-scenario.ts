/// <reference path="../spark-window.d.ts" />
/**
 * Runs one scenario inside the game page through `window.__spark`. Self-contained (Playwright
 * sends the source to the page): no imports or outside helpers.
 */
import type { InputLogEntry } from '@sparkplay/sdk/headless';
import type { Scenario } from './schema.js';

export interface ScenarioResult {
  name: string;
  pass: boolean;
  /** Index of the failed step, and why. */
  failedStep?: number;
  message?: string;
  seed: number;
  steps: number;
  inputLog: InputLogEntry[];
}

export function runScenario(scenario: Scenario): ScenarioResult {
  const spark = window.__spark;
  const seed = scenario.seed ?? 1;
  spark.setTimeScale(0);
  spark.restart(seed);
  spark.sendInput({});
  const saved: Record<string, unknown> = {};

  const read = (quantity: string): unknown => {
    const s = spark.getState();
    const [kind, name] = quantity.split('.') as [string, string | undefined];
    switch (kind) {
      case 'player':
        return s.player ? s.player[name as 'x' | 'y'] : null;
      case 'count':
        return s.entities.filter((e) => e.entity === name).length;
      case 'collected':
        return s.collected[name!] ?? 0;
      case 'defeated':
        return s.defeated[name!] ?? 0;
      case 'powerUps':
        return (s.powerUps as Record<string, number | undefined>)[name!] ?? 0;
      case 'status':
        // In a sneak peek, winning the level ends the peek: it reads as a win.
        return s.status === 'peek-over' && s.peekEndReason === 'level-done' ? 'won' : s.status;
      default:
        return (s as unknown as Record<string, unknown>)[kind];
    }
  };
  const compare = (actual: unknown, op: string, expected: unknown): boolean => {
    switch (op) {
      case '==':
        return actual === expected;
      case '!=':
        return actual !== expected;
      case '>':
        return (actual as number) > (expected as number);
      case '>=':
        return (actual as number) >= (expected as number);
      case '<':
        return (actual as number) < (expected as number);
      default:
        return (actual as number) <= (expected as number);
    }
  };
  const resolve = (v: unknown) =>
    typeof v === 'string' && v.startsWith('$') ? saved[v.slice(1)] : v;
  const done = (pass: boolean, failedStep?: number, message?: string): ScenarioResult => ({
    name: scenario.name,
    pass,
    ...(failedStep !== undefined && { failedStep }),
    ...(message !== undefined && { message }),
    seed,
    steps: spark.getState().step,
    inputLog: spark.getInputLog(),
  });

  /**
   * The next step at or after `from` that checks how the game ended (status won, lost...), or
   * -1. Checks that the game is still "playing" don't count: an ended game can't pass them.
   */
  const nextEndCheck = (from: number) =>
    scenario.steps.findIndex(
      (s, k) => k >= from && 'expect' in s && s.expect === 'status' && s.value !== 'playing',
    );

  for (let i = 0; i < scenario.steps.length; i++) {
    // The game already ended (won sooner than the scenario counted, say: the hero started on a
    // star, a free one the scenario didn't count). Nothing else can happen in it, so skip the
    // steps in between (including counts the scenario predicted) and go straight to its check of
    // how the game ended: it passes if the game ended that way, and fails if not.
    if (read('status') !== 'playing') {
      const check = nextEndCheck(i);
      if (check > i) i = check;
    }
    const step = scenario.steps[i]!;
    try {
      if ('save' in step) {
        saved[step.as] = read(step.save);
        continue;
      }
      if ('expect' in step && !('do' in step)) {
        const actual = read(step.expect);
        const expected = resolve(step.value);
        if (!compare(actual, step.op, expected)) {
          return done(
            false,
            i,
            `Expected ${step.expect} ${step.op} ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}.`,
          );
        }
        continue;
      }
      switch (step.do) {
        case 'cheat':
          spark.setCheat('invincible', step.invincible);
          spark.step(1);
          break;
        case 'teleport': {
          let to: { x: number; y: number };
          if ('entity' in step.to) {
            const p = spark.getState().player;
            const name = step.to.entity;
            const copies = spark.getState().entities.filter((e) => e.entity === name);
            if (copies.length === 0) return done(false, i, `No "${name}" to teleport to.`);
            const near = p
              ? copies.sort(
                  (a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y),
                )[0]!
              : copies[0]!;
            to = { x: near.x + (step.to.dx ?? 0), y: near.y + (step.to.dy ?? 0) };
          } else {
            to = step.to;
          }
          spark.teleport(to.x, to.y);
          spark.step(1);
          break;
        }
        case 'input':
          spark.sendInput({ actions: step.actions, pointer: step.pointer ?? null });
          break;
        case 'tap':
          spark.tap(step.x, step.y);
          spark.step(1);
          break;
        case 'wait':
          spark.step(Math.round(step.seconds * 60));
          break;
        case 'waitUntil': {
          const limit = Math.round(step.seconds * 60);
          let ok = false;
          for (let n = 0; n < limit && !ok; n++) {
            spark.step(1);
            ok = compare(read(step.expect), step.op, resolve(step.value));
          }
          if (!ok) {
            return done(
              false,
              i,
              `${step.expect} never became ${step.op} ${JSON.stringify(resolve(step.value))} within ${step.seconds} s (it is ${JSON.stringify(read(step.expect))}).`,
            );
          }
          break;
        }
      }
    } catch (error) {
      return done(false, i, `Step threw: ${(error as Error).message}`);
    }
  }
  spark.sendInput({});
  return done(true);
}
