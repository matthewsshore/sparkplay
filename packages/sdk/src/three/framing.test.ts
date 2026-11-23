import { describe, expect, it } from 'vitest';
import type { GameManifest } from '@sparkplay/spec';
import {
  canFrame,
  contentTop,
  frame,
  framedPointer,
  frameScale,
  HEADROOM,
  MIN_SCALE,
} from './framing.js';

const manifest = (behaviors: { type: string }[], extra: GameManifest['entities'] = {}) =>
  ({
    player: 'hero',
    entities: {
      hero: { asset: 'hero', behaviors },
      coin: { asset: 'coin', behaviors: [] },
      ...extra,
    },
  }) as unknown as GameManifest;

describe('side-view framing', () => {
  it('frames jumping and running games, not flying ones or ones where things appear', () => {
    expect(canFrame(manifest([{ type: 'platformer' }]))).toBe(true);
    expect(canFrame(manifest([{ type: 'auto-runner' }]))).toBe(true);
    expect(canFrame(manifest([{ type: 'flying' }]))).toBe(false);
    expect(canFrame(manifest([{ type: 'top-down' }]))).toBe(false);
    expect(
      canFrame(
        manifest([{ type: 'platformer' }], { rain: { behaviors: [{ type: 'spawner' }] } } as never),
      ),
    ).toBe(false);
  });

  it('shows from a little above the highest thing down to the ground', () => {
    const m = manifest([{ type: 'platformer' }]);
    const top = contentTop(m, [
      { entity: 'hero', y: 100, height: 60 }, // The hero doesn't count.
      { entity: 'coin', y: 700, height: 40 },
    ]);
    expect(top).toBe(680);
    // A 1280-tall level with everything in its lower half: shown closer, but not past MIN_SCALE.
    const scale = frameScale({ viewHeight: 1280, sceneHeight: 1280, band: 220, top });
    expect(scale).toBeCloseTo((1280 - (680 - HEADROOM)) / (1280 - 220));
    expect(frameScale({ viewHeight: 1280, sceneHeight: 1280, band: 220, top: 1100 })).toBe(
      MIN_SCALE,
    );
    // Things near the top, or nothing at all: the whole view, as in 2D.
    expect(frameScale({ viewHeight: 1280, sceneHeight: 1280, band: 220, top: 50 })).toBe(1);
    expect(frameScale({ viewHeight: 1280, sceneHeight: 1280, band: 220, top: null })).toBe(1);
  });

  it('follows the hero inside the view, keeps the ground band its size, and points where the finger is', () => {
    const camera = { x: 300, y: 220 };
    const view = { width: 720, height: 1280 };
    const scene = { height: 1280, band: 220 };
    // The hero low: the picture's bottom is the scene's bottom plus the band at its screen size.
    const low = frame(camera, view, 0.6, { x: 660, y: 1400 }, scene);
    expect(low.centerY + (1280 * 0.6) / 2).toBeCloseTo(1280 + 220 * 0.6);
    // The hero at the left edge of the world's view stays in the picture.
    const left = frame(camera, view, 0.6, { x: 310, y: 1000 }, scene);
    expect(left.centerX).toBe(300 + (720 * 0.6) / 2);
    expect(310).toBeGreaterThanOrEqual(left.centerX - (720 * 0.6) / 2);
    // The hero high: followed up, never past the top of the world's view.
    expect(frame(camera, view, 0.6, { x: 660, y: 0 }, scene).centerY).toBe(220 + (1280 * 0.6) / 2);
    // The middle of the screen is the middle of the picture; the world adds its camera.
    const middle = framedPointer({ x: 360, y: 640 }, low, camera, view);
    expect({ x: middle.x + camera.x, y: middle.y + camera.y }).toEqual({
      x: low.centerX,
      y: low.centerY,
    });
    // A finger at the screen's right edge lands 0.6 of the half-width right of the middle.
    const edge = framedPointer({ x: 720, y: 640 }, low, camera, view);
    expect(edge.x + camera.x - low.centerX).toBeCloseTo(360 * 0.6);
    // Unframed (scale 1, at the world camera's view): pointers pass through unchanged.
    const whole = frame({ x: 300, y: 220 }, view, 1, null, scene);
    expect(framedPointer({ x: 100, y: 200 }, whole, { x: 300, y: 220 }, view)).toEqual({
      x: 100,
      y: 200,
    });
  });
});
