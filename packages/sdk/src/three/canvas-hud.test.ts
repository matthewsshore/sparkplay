import { describe, expect, it } from 'vitest';
import type { HudModel } from '../hud/hud-model.js';
import { drawHud, type HudContext } from './canvas-hud.js';

/** A canvas context that records the text drawn and counts filled shapes. */
function recorder() {
  const texts: string[] = [];
  let fills = 0;
  const noop = () => undefined;
  const ctx = {
    clearRect: noop,
    fillRect: noop,
    strokeText: noop,
    fillText: (t: string) => texts.push(t),
    beginPath: noop,
    arc: noop,
    moveTo: noop,
    lineTo: noop,
    closePath: noop,
    fill: () => {
      fills++;
    },
    stroke: noop,
    roundRect: noop,
    measureText: (t: string) => ({ width: t.length * 10 }) as TextMetrics,
    save: noop,
    restore: noop,
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    font: '',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    globalAlpha: 1,
    lineJoin: 'miter',
  } as HudContext;
  return { ctx, texts, fills: () => fills };
}

const base: HudModel = {
  score: 7,
  lives: { left: 2, max: 3 },
  goal: { kind: 'collect', entity: 'coin', done: 3, target: 10 },
  timer: { seconds: 42, kind: 'survive' },
  level: { number: 1, count: 3 },
  powerUps: [],
  message: 'Run, run!',
  peek: { seconds: 60 },
  end: null,
};
const options = {
  width: 720,
  height: 1280,
  at: 'top' as const,
  buttons: [],
  entityColor: () => '#ffd43b',
};

describe('drawHud (3D games)', () => {
  it('draws the score, goal, countdown, level, message and sneak-peek badge', () => {
    const { ctx, texts } = recorder();
    drawHud(ctx, base, options);
    expect(texts).toEqual(
      expect.arrayContaining([
        'SCORE',
        '7',
        '3 / 10',
        '42',
        '1 / 3',
        'Run, run!',
        'SNEAK PEEK  60',
      ]),
    );
  });

  it('shows the end screen instead of the message and badge', () => {
    const { ctx, texts } = recorder();
    drawHud(
      ctx,
      { ...base, end: { won: true, title: 'You did it!', subtitle: 'Great job!', score: 7 } },
      options,
    );
    expect(texts).toEqual(
      expect.arrayContaining(['You did it!', 'Great job!', 'Score: 7', 'Play again']),
    );
    expect(texts).not.toContain('Run, run!');
    expect(texts.some((t) => t.startsWith('SNEAK PEEK'))).toBe(false);
  });

  it('draws on-screen buttons', () => {
    const without = recorder();
    drawHud(without.ctx, { ...base, lives: null, goal: null, timer: null }, options);
    const withButtons = recorder();
    drawHud(
      withButtons.ctx,
      { ...base, lives: null, goal: null, timer: null },
      {
        ...options,
        buttons: [
          { action: 'left', x: 100, y: 1100, radius: 72 },
          { action: 'primary', x: 600, y: 1100, radius: 72 },
        ],
      },
    );
    expect(withButtons.fills()).toBeGreaterThan(without.fills());
  });
});
