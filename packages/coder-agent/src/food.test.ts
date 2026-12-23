import { describe, expect, it } from 'vitest';
import { foodHint } from './food.js';
import { sheetPrompt } from './thing-sheet.js';
import { piecePrompt, thingPrompt } from './world-look.js';

const hint = (name: string, description = 'a danger in the game') =>
  foodHint({ name, description });

describe('drawing food so it looks like food', () => {
  it('asks for a sauce or a drink with what it comes in, never as a plain puddle', () => {
    for (const [name, food, holder] of [
      ['ketchup puddle', 'ketchup', 'squeeze bottle'],
      ['Puddles of ketchup', 'ketchup', 'squeeze bottle'],
      ['strawberry jam', 'jam', 'glass jar'],
      ['spilled milk', 'milk', 'cup'],
      ['hot soup', 'soup', 'bowl'],
    ] as const) {
      expect(hint(name), name).toContain(`that it is ${food}`);
      expect(hint(name), name).toContain(holder);
      expect(hint(name), name).toContain('Never a plain puddle');
    }
    expect(hint('ketchup')).toContain('dollop of ketchup with a swirled peak');
    // The kid's plan can say what a spill is in its description.
    expect(hint('red puddle', 'a slippery puddle of ketchup')).toContain('that it is ketchup');
  });

  it('asks other food to look like itself', () => {
    for (const [name, food] of [
      ['burnt toast', 'toast'],
      ['lava cookie', 'cookie'],
      ['butter pat', 'butter'],
      ['golden strawberries', 'strawberry'],
      ['slice of pizza', 'pizza'],
    ] as const)
      expect(hint(name), name).toContain(`that it is ${food}`);
  });

  it("says nothing for what isn't food, even with a food in its name", () => {
    for (const name of [
      'honey bee',
      'jam monster',
      'apple tree',
      'pickle driver',
      'mud puddle',
      'lava pool',
      'king of cheese',
      'bottle of ketchup',
      'grumpy snowman',
      '',
    ])
      expect(hint(name), name).toBe('');
  });

  it("is in the piece's drawing prompt, alone or on a sheet, and nowhere else", () => {
    const puddle = { name: 'ketchup puddle', description: 'a danger' };
    const bee = { name: 'thunder bee', description: 'a danger' };
    for (const withPicture of [true, false])
      expect(piecePrompt(puddle, withPicture)).toContain(foodHint(puddle));
    expect(piecePrompt(bee)).not.toMatch(/food| {2}/);
    expect(sheetPrompt([{ ...puddle, piece: true }, bee])).toContain(foodHint(puddle));
    // A thing copied from the kid's picture is drawn as the picture shows it.
    expect(thingPrompt(puddle)).not.toContain('It is food');
  });
});
