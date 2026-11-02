/** Cat vs. Broccoli, played headless: surviving 60 s wins; standing still loses. */
import { describe, expect, it } from 'vitest';
import { loadManifest, World } from '@sparkplay/sdk/headless';
import manifestJson from './manifest.json';
import { scripts } from './scripts';

const manifest = loadManifest(manifestJson);
const newGame = (seed = 1) => new World(manifest, { seed, scripts });

/** Runs away from the nearest broccoli by holding a finger on the far side. */
function flee(w: World): void {
  const cat = w.player!;
  const near = w
    .getState()
    .entities.filter((e) => e.entity === 'broccoli')
    .sort((a, b) => Math.hypot(a.x - cat.x, a.y - cat.y) - Math.hypot(b.x - cat.x, b.y - cat.y))[0];
  if (!near || Math.hypot(near.x - cat.x, near.y - cat.y) > 400) {
    w.setInput([]);
    return;
  }
  const away = { x: cat.x + (cat.x - near.x) * 2, y: cat.y + (cat.y - near.y) * 2 };
  // Corners trap you: lean toward the middle of the kitchen.
  away.x = Math.min(660, Math.max(60, (away.x + 360) / 2));
  away.y = Math.min(1220, Math.max(240, (away.y + 760) / 2));
  w.setInput(['primary'], away);
}

describe('Cat vs. Broccoli', () => {
  it('sends waves of chasing broccoli', () => {
    const w = newGame();
    w.setCheat('invincible', true);
    for (let i = 0; i < 60 * 8; i++) w.step();
    expect(
      w.getState().entities.filter((e) => e.entity === 'broccoli').length,
    ).toBeGreaterThanOrEqual(3);
  });

  it('is won by surviving 60 seconds', () => {
    const w = newGame();
    w.setCheat('invincible', true);
    for (let i = 0; i < 60 * 61 && w.status === 'playing'; i++) w.step();
    expect(w.getState()).toMatchObject({ status: 'won' });
  });

  it('is lost by standing still, and running away lasts longer', () => {
    const idle = newGame();
    for (let i = 0; i < 60 * 61 && idle.status === 'playing'; i++) idle.step();
    expect(idle.getState()).toMatchObject({ status: 'lost', loseReason: 'out-of-lives' });
    const runner = newGame();
    for (let i = 0; i < 60 * 61 && runner.status === 'playing'; i++) {
      flee(runner);
      runner.step();
    }
    expect(runner.getState().time).toBeGreaterThan(idle.getState().time);
  });

  it('the broccoli say "Eat me!"', () => {
    const w = newGame();
    w.setCheat('invincible', true);
    let heard = false;
    for (let i = 0; i < 60 * 20 && !heard; i++) {
      w.step();
      heard = w.getState().message === 'Eat me! Eat me!';
    }
    expect(heard).toBe(true);
  });
});
