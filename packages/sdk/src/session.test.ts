import { describe, expect, it } from 'vitest';
import { minimalManifest } from './runtime/test-manifests.js';
import { GameSession } from './session.js';

describe('GameSession', () => {
  it('starts a fresh world on restart', () => {
    const session = new GameSession(minimalManifest(), {}, 5);
    const first = session.world;
    for (let i = 0; i < 30; i++) first.step();
    session.restart(9);
    expect(session.world).not.toBe(first);
    expect(session.world.getState()).toMatchObject({ seed: 9, step: 0, sceneIndex: 0, score: 0 });
    expect(session.generation).toBe(1);
  });
});
