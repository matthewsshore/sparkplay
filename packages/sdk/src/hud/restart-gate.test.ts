import { describe, expect, it } from 'vitest';
import { RESTART_DELAY_STEPS, RestartGate } from './restart-gate.js';

describe('RestartGate', () => {
  it('never restarts while playing', () => {
    const gate = new RestartGate();
    for (let i = 0; i < 100; i++) expect(gate.update(true, i % 2 === 0)).toBe(false);
  });

  it('restarts on a new press after the end screen has shown for a moment', () => {
    const gate = new RestartGate();
    gate.update(true, false);
    for (let i = 0; i < RESTART_DELAY_STEPS; i++) {
      expect(gate.update(false, i % 2 === 0)).toBe(false); // Too soon: mashing is ignored.
    }
    expect(gate.update(false, false)).toBe(false);
    expect(gate.update(false, true)).toBe(true);
  });

  it('needs a new press, not a held one', () => {
    const gate = new RestartGate();
    for (let i = 0; i < RESTART_DELAY_STEPS + 20; i++) expect(gate.update(false, true)).toBe(false);
    gate.update(false, false);
    expect(gate.update(false, true)).toBe(true);
  });
});
