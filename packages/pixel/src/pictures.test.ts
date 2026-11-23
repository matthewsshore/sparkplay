import { describe, expect, it } from 'vitest';
import {
  applyChange,
  canAskForChange,
  choosePicture,
  chosenPicture,
  MAX_PICTURE_ROUNDS,
  picturePrompt,
  worldWithChanges,
  type PictureRounds,
} from './pictures.js';
import { worldFromAnswers, type WorldAnswers } from './world-cards.js';

const answers: WorldAnswers = {
  world: { pick: ['reef'] },
  you: { pick: ['mermaid'] },
  pet: { pick: ['seahorse'] },
  home: { pick: ['coral'] },
};
const round = (n: number) => ({
  pictures: [1, 2, 3].map((i) => ({ id: `r${n}-${i}`, url: `/p/r${n}-${i}.png` })),
});

describe('picture rounds', () => {
  it('let a kid ask for changes up to five rounds, until they choose one', () => {
    let rounds: PictureRounds = { rounds: [round(1)] };
    expect(canAskForChange(rounds)).toBe(true);
    rounds = { rounds: Array.from({ length: MAX_PICTURE_ROUNDS }, (_, i) => round(i + 1)) };
    expect(canAskForChange(rounds)).toBe(false);
    const chosen = choosePicture({ rounds: [round(1)] }, 'r1-2');
    expect(chosenPicture(chosen)?.url).toBe('/p/r1-2.png');
    expect(canAskForChange(chosen)).toBe(false);
  });

  it('only chooses a picture from the latest round', () => {
    const rounds: PictureRounds = { rounds: [round(1), round(2)] };
    expect(choosePicture(rounds, 'r1-1').chosen).toBeUndefined();
    expect(choosePicture(rounds, 'r2-1').chosen).toBe('r2-1');
  });

  it("asks an image model for a game screenshot of the kid's world, safely", () => {
    const world = worldFromAnswers(answers);
    const prompt = picturePrompt({ world, look: 'stylized', round: 1, count: 3 });
    expect(prompt).toContain('screenshot of a cozy 3D video game');
    expect(prompt).toContain('mermaid');
    expect(prompt).toContain('seahorse');
    expect(prompt).toContain('underwater');
    expect(prompt).toContain('coral house');
    expect(prompt).toMatch(/no text.*no real people.*no famous characters/);
    const changed = picturePrompt({
      world,
      look: 'toy',
      change: 'make it purple',
      round: 2,
      count: 3,
    });
    expect(changed).toContain('Change from the last picture: make it purple');
    expect(changed).toContain('low-poly toy-like');
  });

  it('applies a change that names a card to the world (the dev pictures show it)', () => {
    expect(applyChange(answers, 'a dragon instead')).toMatchObject({ pet: { pick: ['dragon'] } });
    expect(applyChange(answers, 'make it a castle')).toMatchObject({ world: { pick: ['castle'] } });
    expect(applyChange(answers, 'make it night').secret).toEqual({ pick: ['cave'] });
    expect(applyChange(answers, 'more sparkly')).toEqual(answers);
  });

  it('builds the world after every change so far', () => {
    const { world } = worldWithChanges(answers, ['a dragon instead', 'make it night'], 'Mia');
    expect(world.pets.starters[0]).toBe('dragon');
    expect(world.lands[1]!.id).toBe('cave');
    expect(world.title).toContain('Mia');
  });
});
