import { FakeModelClient } from '@sparkplay/model';
import { describe, expect, it } from 'vitest';
import { guessMotion, parseBodyPlan, readBodyPlan } from './body-plan.js';

describe("a creature's body plan", () => {
  it('is read from its picture, and the name is never sent', async () => {
    let asked = '';
    const model = new FakeModelClient((request) => {
      asked = JSON.stringify(request);
      return '{"human": false, "motion": "slither"}';
    });
    expect(await readBodyPlan(model, Buffer.from('png'), "Emma's snail")).toEqual({
      human: false,
      motion: 'slither',
    });
    expect(asked).toContain(Buffer.from('png').toString('base64'));
    expect(asked).not.toContain('Emma');
  });

  it("isn't human unless the answer plainly says so", () => {
    expect(parseBodyPlan('{"human": true, "motion": "hop"}', 'knight').human).toBe(true);
    for (const unclear of ['', 'human', '{"human": "yes"}', '{"human": tr'])
      expect(parseBodyPlan(unclear, 'thunder bee')).toEqual({ human: false, motion: 'bob' });
    expect(parseBodyPlan('{"human": false, "motion": "moonwalk"}', 'toaster').motion).toBe('hop');
  });

  it('rolls anything on wheels, a creature in a car too', async () => {
    let system = '';
    const model = new FakeModelClient((request) => {
      system = JSON.stringify(request.system);
      return '{"human": false, "motion": "roll"}';
    });
    expect(await readBodyPlan(model, Buffer.from('png'), 'pickle driver')).toEqual({
      human: false,
      motion: 'roll',
    });
    expect(system).toMatch(
      /roll.{0,20}if it has wheels or is riding in or on something with wheels/,
    );
    expect(['pickle race car', 'grumpy trucks', 'ghost train', 'carrot'].map(guessMotion)).toEqual([
      'roll',
      'roll',
      'roll',
      'hop',
    ]);
  });

  it('falls back to a guess from the name: anything unknown hops', () => {
    expect(['cloud sheep', 'lava snails', 'brave toaster', ''].map(guessMotion)).toEqual([
      'bob',
      'slither',
      'hop',
      'hop',
    ]);
  });
});
