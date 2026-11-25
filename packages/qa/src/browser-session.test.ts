import { describe, expect, it } from 'vitest';
import { PHONE, PHONE_SIDEWAYS, phoneFor } from './browser-session.js';
import type { GameManifest } from '@sparkplay/spec';

const display = (d: GameManifest['display']) => ({ manifest: { display: d } as GameManifest });

describe('the phone QA plays on', () => {
  it('is held sideways for a landscape game, upright otherwise', () => {
    // A 3D walk-around game is landscape: held upright, it would wait behind the turn card.
    expect(phoneFor(display({ view: '3d', width: 1280, height: 720 }))).toEqual(PHONE_SIDEWAYS);
    expect(PHONE_SIDEWAYS.width).toBeGreaterThan(PHONE_SIDEWAYS.height);
    expect(phoneFor(display({ width: 720, height: 1280 }))).toEqual(PHONE);
    expect(phoneFor(display(undefined))).toEqual(PHONE);
    expect(phoneFor({})).toEqual(PHONE);
  });
});
