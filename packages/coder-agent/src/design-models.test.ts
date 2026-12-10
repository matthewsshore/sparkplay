import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { GameDesignSchema, type GameDesign } from '@sparkplay/spec';
import type { openaiImage } from '@sparkplay/model';
import { designPieces, makeDesignModels } from './design-models.js';
import { repoRoot } from './manual.js';

const temp = () => mkdtempSync(join(tmpdir(), 'design-models-'));
const starDragon = (): GameDesign =>
  GameDesignSchema.parse(
    JSON.parse(
      readFileSync(join(repoRoot, 'packages/spec/examples/designs/star-dragon.json'), 'utf8'),
    ),
  );
/** The example with things no model pack has, so each one is drawn and made. */
const unusual = (): GameDesign => {
  const design = starDragon();
  return {
    ...design,
    hero: { ...design.hero, id: 'glimmer-newt', description: 'A glowing teal newt with a cape' },
    things: design.things.map((t) => ({ ...t, id: `zorb-${t.id}` })),
  };
};

describe("a design's hero and pieces", () => {
  it('lists the hero first, then the pieces, never the scenery', () => {
    const pieces = designPieces(starDragon());
    expect(pieces.map((p) => p.name)).toEqual(['dragon', 'star', 'storm cloud', 'bird']);
    expect(pieces[0]!.description).toMatch(/purple dragon.*the game's hero/);
  });
});

describe('making the models a design needs', () => {
  const draw: typeof openaiImage = () =>
    Promise.resolve({
      data: Buffer.from('PIC').toString('base64'),
      mimeType: 'image/png',
      usage: { inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0 },
    });

  it('rigs only the hero, and gives the build the hero as the player and the pieces as kinds', async () => {
    const rigged: Record<string, boolean> = {};
    const models = await makeDesignModels({
      design: unusual(),
      outDir: temp(),
      library: { dir: temp() },
      draw,
      makeModel: ({ id, outDir, rig }) => {
        rigged[id] = rig;
        const file = join(outDir, `${id}.glb`);
        writeFileSync(file, 'GLB');
        return Promise.resolve(file);
      },
    });
    expect(rigged).toEqual({
      'piece-1': true,
      'piece-2': false,
      'piece-3': false,
      'piece-4': false,
    });
    expect(models[0]).toMatchObject({ id: 'made-hero', kinds: ['hero'], player: true });
    expect(models[0]!.words).toContain('newt');
    expect(models.slice(1).map((m) => m.words)).toEqual([
      ['zorb', 'star'],
      ['zorb', 'storm', 'cloud'],
      ['zorb', 'bird'],
    ]);
  });

  it('makes the hero even when a pack has a loose stand-in (a green alien tagged frog)', async () => {
    const design = starDragon();
    const made: string[] = [];
    const models = await makeDesignModels({
      design: { ...design, hero: { ...design.hero, id: 'frog', description: 'A green frog' } },
      outDir: temp(),
      library: { dir: temp() },
      draw,
      makeModel: ({ id, outDir }) => {
        made.push(id);
        const file = join(outDir, `${id}.glb`);
        writeFileSync(file, 'GLB');
        return Promise.resolve(file);
      },
    });
    expect(made).toContain('piece-1');
    expect(models[0]).toMatchObject({ id: 'made-hero', player: true });
  });

  it("leaves out what the maker couldn't make (the build uses a pack model for it)", async () => {
    const models = await makeDesignModels({
      design: unusual(),
      outDir: temp(),
      library: { dir: temp() },
      draw,
      makeModel: ({ id, outDir }) => {
        if (id === 'piece-1') return Promise.reject(new Error('Ludo was busy'));
        const file = join(outDir, `${id}.glb`);
        writeFileSync(file, 'GLB');
        return Promise.resolve(file);
      },
    });
    expect(models.map((m) => m.id)).not.toContain('made-hero');
    expect(models).toHaveLength(3);
  });
});
