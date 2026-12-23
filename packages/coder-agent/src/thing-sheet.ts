/**
 * A world's things drawn together on one sheet (TASKS 13): one picture with up to nine of them in
 * a 3 x 3 grid, so they share one style, level of detail, palette and scale (drawn one by one,
 * each came out different: `benchmark/results/art-family-2026-11-24/`). The sheet is then cut
 * into one picture per thing, each made into a model like before.
 */
import { HOUSE_STYLE } from '@sparkplay/spec';
import { foodHint } from './food.js';
import type { WorldThing } from './world-look.js';

export const SHEET_COLUMNS = 3;
export const SHEET_ROWS = 3;
/** Things on one sheet. */
export const SHEET_SIZE = SHEET_COLUMNS * SHEET_ROWS;

/** The sheet's prompt: the things in reading order, each alone in its cell. */
export function sheetPrompt(
  things: readonly (WorldThing & { piece?: boolean })[],
  style: string = HOUSE_STYLE,
): string {
  const food = (t: WorldThing) => {
    const hint = foodHint(t);
    return hint && `. ${hint}`;
  };
  const list = things
    .map(
      (t, i) =>
        `${i + 1}. ${t.name}: ${t.description}${t.piece ? ` (made to fit this world)${food(t)}` : ''}`,
    )
    .join('\n');
  const empty =
    things.length < SHEET_SIZE
      ? ` Leave the last ${SHEET_SIZE - things.length} cells empty (plain background).`
      : '';
  return `A model sheet of the objects of the world in this picture: ${things.length} objects laid out in a ${SHEET_COLUMNS} by ${SHEET_ROWS} grid, one object per cell, in this order (left to right, then the next row):
${list}
All drawn together as one matching set: exactly the art style, materials, colors and light of the picture, the same level of detail for every object, shown at their sizes compared with each other (a small flower small, a house large). Each object whole, standing upright, seen from the front and a little above, centered in its cell with empty space all around it, nothing touching or crossing into another cell. Plain flat light grey background everywhere, no ground, no shadows on the background, no characters except those listed, no labels, no numbers, no text, no grid lines.${empty} ${style}`;
}

/** Cuts a sheet into its things' pictures (PNG), each trimmed to the thing and set on a square. */
export async function cutSheet(
  sheet: Buffer,
  count: number,
  size = 512,
): Promise<(Buffer | undefined)[]> {
  const sharp = (await import('sharp')).default;
  const { data, info } = await sharp(sheet)
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { width, height } = info;
  const at = (x: number, y: number) => {
    const i = (y * width + x) * 3;
    return [data[i]!, data[i + 1]!, data[i + 2]!] as const;
  };
  const background = at(2, 2);
  const differs = (x: number, y: number) => {
    const [r, g, b] = at(x, y);
    return (
      Math.abs(r - background[0]) + Math.abs(g - background[1]) + Math.abs(b - background[2]) > 48
    );
  };
  const cellWidth = Math.floor(width / SHEET_COLUMNS);
  const cellHeight = Math.floor(height / SHEET_ROWS);
  const pieces: (Buffer | undefined)[] = [];
  for (let i = 0; i < count && i < SHEET_SIZE; i++) {
    const left = (i % SHEET_COLUMNS) * cellWidth;
    const top = Math.floor(i / SHEET_COLUMNS) * cellHeight;
    // The thing's box inside its cell: everything unlike the background (a 2 px margin skipped).
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -1;
    let maxY = -1;
    let filled = 0;
    for (let y = top + 2; y < top + cellHeight - 2; y++)
      for (let x = left + 2; x < left + cellWidth - 2; x++)
        if (differs(x, y)) {
          filled++;
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
    // An empty cell (or a speck) has no thing.
    if (filled < cellWidth * cellHeight * 0.01) {
      pieces.push(undefined);
      continue;
    }
    const pad = 8;
    const box = {
      left: Math.max(left, minX - pad),
      top: Math.max(top, minY - pad),
      width: 0,
      height: 0,
    };
    box.width = Math.min(left + cellWidth, maxX + pad + 1) - box.left;
    box.height = Math.min(top + cellHeight, maxY + pad + 1) - box.top;
    const [r, g, b] = background;
    pieces.push(
      await sharp(sheet)
        .removeAlpha()
        .extract(box)
        .resize(size, size, { fit: 'contain', background: { r, g, b } })
        .png()
        .toBuffer(),
    );
  }
  return pieces;
}
