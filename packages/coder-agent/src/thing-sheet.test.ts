import { describe, expect, it } from 'vitest';
import sharp from 'sharp';
import { cutSheet, SHEET_SIZE, sheetPrompt } from './thing-sheet.js';

/** A 300 x 300 grey sheet with colored squares in some of its 3 x 3 cells. */
async function sheet(cells: Record<number, { r: number; g: number; b: number; size: number }>) {
  const squares = await Promise.all(
    Object.entries(cells).map(async ([i, c]) => ({
      input: await sharp({
        create: {
          width: c.size,
          height: c.size,
          channels: 3,
          background: { r: c.r, g: c.g, b: c.b },
        },
      })
        .png()
        .toBuffer(),
      left: (Number(i) % 3) * 100 + 50 - c.size / 2,
      top: Math.floor(Number(i) / 3) * 100 + 50 - c.size / 2,
    })),
  );
  return sharp({ create: { width: 300, height: 300, channels: 3, background: '#d8d8d8' } })
    .composite(squares)
    .png()
    .toBuffer();
}

describe('a sheet of things', () => {
  it('asks for the things in order, drawn together, the rest of the grid left empty', () => {
    const prompt = sheetPrompt([
      { name: 'cactus', description: 'a tall green cactus' },
      { name: 'scorpion', description: 'a danger in the game', piece: true },
    ]);
    expect(prompt).toContain('1. cactus: a tall green cactus\n2. scorpion: a danger');
    expect(prompt).toContain('(made to fit this world)');
    expect(prompt).toContain(`Leave the last ${SHEET_SIZE - 2} cells empty`);
    expect(prompt).toContain('no text');
  });

  it('cuts each cell to its thing, and finds empty cells', async () => {
    const pieces = await cutSheet(
      await sheet({
        0: { r: 200, g: 30, b: 30, size: 40 },
        4: { r: 30, g: 30, b: 200, size: 60 },
      }),
      5,
      64,
    );
    expect(pieces.map((p) => p !== undefined)).toEqual([true, false, false, false, true]);
    // Trimmed to the thing (a little margin) and set on a square: mostly its color.
    const { data, info } = await sharp(pieces[4]).raw().toBuffer({ resolveWithObject: true });
    expect(info.width).toBe(64);
    const middle = (32 * 64 + 32) * info.channels;
    expect([data[middle], data[middle + 1], data[middle + 2]]).toEqual([30, 30, 200]);
  });
});
