import { OPEN_HILLS } from './world-layout.js';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { FakeModelClient, type openaiImage } from '@sparkplay/model';
import { GameManifestSchema, type GameManifest } from '@sparkplay/spec';
import { repoRoot } from './manual.js';
import { attachModels, loadLibrary } from './models.js';
import {
  attachWorldLook,
  drawWorldArt,
  GROUND_PROMPT,
  SKY_PROMPT,
  readyWorldLook,
  colorsOf,
  LOOK_BACKDROP,
  LOOK_FLOOR,
  makeLand,
  makeWorldThings,
  DIORAMA_PROMPT,
  readWorldLook,
  piecePrompt,
  thingPrompt,
  withWorldLook,
  withLook,
  lookFromPicture,
} from './world-look.js';

const temp = () => mkdtempSync(join(tmpdir(), 'look-'));
const reference = (game: string): GameManifest =>
  GameManifestSchema.parse(
    JSON.parse(readFileSync(join(repoRoot, 'games/reference', game, 'src/manifest.json'), 'utf8')),
  );

/** The safety and lookalike check, passing everything (the made path's own tests try it). */
const passes = () => Promise.resolve({ ok: true, reason: '' });
describe("a world's look from the kid's picture", () => {
  it('takes the palette from the pixels: the top is the sky, the bottom the ground', () => {
    const size = 10;
    const data = new Uint8Array(size * size * 3);
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        const i = (y * size + x) * 3;
        // Blue sky on top, pink ground below.
        const [r, g, b] = y < 5 ? [80, 160, 250] : [250, 150, 190];
        data.set([r, g, b], i);
      }
    const colors = colorsOf(data, size);
    expect(colors.sky).toBe('#50a0fa');
    expect(colors.ground).toBe('#fa96be');
    expect(colors.accents).toHaveLength(2);
  });

  it('reads the look from the picture and the words, keeping at most 3 things', async () => {
    const model = new FakeModelClient(() =>
      JSON.stringify({
        sky: 'bright blue sky with puffy clouds',
        ground: 'pink candy path',
        mood: 'sweet',
        light: 'day',
        glowing: [],
        collect: 'Candy',
        things: [
          { name: 'Lollipop Tree', description: 'a tall swirly lollipop' },
          { name: 'candy rock', description: 'a round striped candy' },
          { name: 'chocolate river', description: 'a brown flowing river' },
          { name: 'gumdrop', description: 'a green gumdrop' },
        ],
      }),
    );
    const look = await readWorldLook(model, Buffer.from('PNG'), 'a candy island');
    expect(look).toMatchObject({ ground: 'pink candy path', collect: 'candy', light: 'day' });
    expect(look.things.map((t) => t.name)).toEqual([
      'lollipop tree',
      'candy rock',
      'chocolate river',
    ]);
    // With more kinds asked for (Ludo makes a world's 25-50 kinds), the prompt asks for them.
    const many = await readWorldLook(model, Buffer.from('PNG'), 'a candy island', { kinds: 30 });
    expect(many.things).toHaveLength(4);
    expect(model.requests[1]!.system).toContain('up to 30 different kinds');
    // The picture went with the question.
    const content = model.requests[0]!.messages[0]!.content as { type: string }[];
    expect(content[0]).toMatchObject({ type: 'image' });
    // A reading that isn't JSON falls back to the kid's words.
    const fallback = await readWorldLook(
      new FakeModelClient(() => 'hmm'),
      Buffer.from('PNG'),
      'a cloud castle',
    );
    expect(fallback).toMatchObject({ ground: 'a cloud castle', collect: 'star', things: [] });
  });

  it('makes only the things nobody has: earlier worlds and the model packs first', async () => {
    const library = { dir: temp() };
    const drawn: string[] = [];
    const draw: typeof openaiImage = (prompt) => {
      drawn.push(prompt);
      return Promise.resolve({
        data: Buffer.from('PIC').toString('base64'),
        mimeType: 'image/png',
        usage: { inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0 },
      });
    };
    let made = 0;
    const makeModel = ({ id, outDir }: { id: string; outDir: string }) => {
      made++;
      const file = join(outDir, `${id}.glb`);
      writeFileSync(file, 'GLB');
      return Promise.resolve({ file, rigged: false });
    };
    const things = [
      { name: 'lollipop tree', description: 'a tall swirly lollipop' },
      { name: 'gold coin', description: 'a shiny coin' },
    ];
    const first = await makeWorldThings({
      things,
      picture: Buffer.from('PNG'),
      outDir: temp(),
      library,
      draw,
      check: passes,
      makeModel,
      packs: loadLibrary(),
    });
    // The packs already have coins; the lollipop tree is drawn alone and made, then shared.
    expect(first.map((t) => t.from)).toEqual(['made', 'packs']);
    expect(drawn).toEqual([thingPrompt(things[0]!)]);
    expect(existsSync(first[0]!.file!)).toBe(true);
    // A later world asking for a lollipop tree reuses it.
    const second = await makeWorldThings({
      things: [{ name: 'Lollipop trees', description: 'pink' }],
      picture: Buffer.from('PNG'),
      outDir: temp(),
      library,
      draw,
      check: passes,
      makeModel,
      packs: loadLibrary(),
    });
    expect(second).toEqual([{ name: 'Lollipop trees', file: first[0]!.file, from: 'library' }]);
    expect(made).toBe(1);
  });

  it("makes one art family: the world's kinds and the game's pieces in its style, not the packs'", async () => {
    const library = { dir: temp() };
    const drawn: string[] = [];
    const draw: typeof openaiImage = (prompt) => {
      drawn.push(prompt);
      return Promise.resolve({
        data: Buffer.from('PNG').toString('base64'),
        mimeType: 'image/png',
        usage: { inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0 },
      });
    };
    const makeModel = ({ id, outDir }: { id: string; outDir: string }) => {
      if (id === 'thing-3') return Promise.reject(new Error('Ludo said no'));
      const file = join(outDir, `${id}.glb`);
      writeFileSync(file, 'GLB');
      return Promise.resolve({ file, rigged: false });
    };
    const things = ['lollipop tree', 'gold coin', 'gumdrop bush', 'candy cane', 'jelly rock'].map(
      (name) => ({ name, description: `a ${name}` }),
    );
    const made = await makeWorldThings({
      things,
      pieces: [
        { name: 'bee', description: 'a danger' },
        { name: 'candy cane', description: 'already a kind' },
        { name: 'bee', description: 'twice' },
      ],
      picture: Buffer.from('PNG'),
      outDir: temp(),
      library,
      draw,
      check: passes,
      makeModel,
      packs: loadLibrary(),
      limit: 4,
      family: true,
      atOnce: 2,
    });
    // Four kinds (the cap), the coin made too (one family), then the bee once; a failed one
    // falls back to the packs without stopping the rest.
    expect(made.map((t) => [t.name, t.from])).toEqual([
      ['lollipop tree', 'made'],
      ['gold coin', 'made'],
      ['gumdrop bush', 'packs'],
      ['candy cane', 'made'],
      ['bee', 'made'],
    ]);
    expect(drawn.at(-1)).toBe(piecePrompt({ name: 'bee', description: 'a danger' }));
  });

  it('draws the family together on sheets of nine, cut into one picture each', async () => {
    const sharp = (await import('sharp')).default;
    const sheets: string[] = [];
    // Every sheet: a colored square in each of its first cells.
    const draw: typeof openaiImage = async (prompt) => {
      sheets.push(prompt);
      const count = (prompt.match(/^\d+\. /gm) ?? []).length;
      const square = await sharp({
        create: { width: 40, height: 40, channels: 3, background: { r: 200, g: 40, b: 40 } },
      })
        .png()
        .toBuffer();
      const png = await sharp({
        create: { width: 300, height: 300, channels: 3, background: '#d8d8d8' },
      })
        .composite(
          Array.from({ length: count }, (_, i) => ({
            input: square,
            left: (i % 3) * 100 + 30,
            top: Math.floor(i / 3) * 100 + 30,
          })),
        )
        .png()
        .toBuffer();
      return {
        data: png.toString('base64'),
        mimeType: 'image/png',
        usage: { inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0 },
      };
    };
    const pictures: number[] = [];
    const budgets: number[] = [];
    const out = temp();
    const things = Array.from({ length: 11 }, (_, i) => ({
      name: `cactus ${String.fromCharCode(97 + i)}`,
      description: 'a cactus',
      size: i === 0 ? ('large' as const) : ('small' as const),
    }));
    const made = await makeWorldThings({
      things,
      pieces: [{ name: 'scorpion', description: 'a danger in the game' }],
      picture: Buffer.from('PNG'),
      outDir: out,
      library: { dir: temp() },
      draw,
      check: passes,
      makeModel: ({ picture, id, outDir, triangles }) => {
        pictures.push(picture.length);
        budgets.push(triangles!);
        const file = join(outDir, `${id}.glb`);
        writeFileSync(file, 'GLB');
        return Promise.resolve({ file, rigged: false });
      },
      packs: loadLibrary(),
      limit: 11,
      family: true,
      sheet: true,
    });
    // Twelve things: two sheets (nine, then three), kept beside the models.
    expect(sheets).toHaveLength(2);
    expect(sheets[1]).toContain('3. scorpion: a danger in the game (made to fit this world)');
    expect(existsSync(join(out, 'sheet-2.png'))).toBe(true);
    expect(made.every((t) => t.from === 'made')).toBe(true);
    expect(pictures).toHaveLength(12);
    // Each at its budget: the landmark, the little cacti, then the game's piece.
    expect(budgets[0]).toBe(5000);
    expect(budgets[1]).toBe(1000);
    expect(budgets[11]).toBe(3000);
  });

  it('dresses a side-on game: the picture behind the level, adding to the hand-made dressing', () => {
    const base = reference('meadow-3d');
    const manifest: GameManifest = {
      ...base,
      assets: {
        ...base.assets,
        palm: { kind: 'terrain' },
        'castle-wall': { kind: 'terrain' },
        ground: { kind: 'terrain' },
      },
      display: { ...base.display, backdrop: 'forest' as const },
    };
    const dressed = withWorldLook(manifest);
    expect(dressed.assets[LOOK_BACKDROP]).toEqual({ kind: 'background' });
    expect(dressed.scenes[0]!.background![0]).toEqual({ slot: LOOK_BACKDROP, parallax: 0.15 });
    // The backdrop kit (rows of trees in front of the picture) stays (benchmark/LOOKS-DROP.md).
    expect(dressed.display?.backdrop).toBe('forest');
    expect(GameManifestSchema.safeParse(dressed).success).toBe(true);
    const dir = temp();
    const art = { backdrop: join(dir, 'b.jpg'), ground: join(dir, 'g.jpg') };
    writeFileSync(art.backdrop, 'B');
    writeFileSync(art.ground, 'G');
    // The models the library gives the game (the real packs).
    const plainGround = new Set<string>();
    const models = attachModels(dressed, join(dir, 'game'), undefined, [], undefined, plainGround);
    const pack = {
      ...models,
      ...attachWorldLook(dressed, join(dir, 'game'), art, models, plainGround),
    };
    expect(pack[LOOK_BACKDROP]).toBe('look/backdrop.jpg');
    // Plain ground (the grass block "dirt" and "ground" got) wears the world's ground.
    expect(pack.dirt).toBe('look/ground.jpg');
    expect(pack.ground).toBe('look/ground.jpg');
    // Things the library has a model named for keep it: the platform plank, a palm, a castle wall.
    expect(pack.branch).toBe('models/kenney-platformer-3d/platform.glb');
    expect(pack.palm).toBe('models/kenney-nature/tree-palm.glb');
    expect(pack['castle-wall']).toBe('models/kenney-castle/wall.glb');
    expect(readFileSync(join(dir, 'game/public/look/ground.jpg'), 'utf8')).toBe('G');
    // A slot with no model at all is covered too; a made model is kept.
    expect(
      attachWorldLook(dressed, join(dir, 'game2'), art, { hero: 'models/made/made-hero.glb' }),
    ).toMatchObject({ dirt: 'look/ground.jpg', palm: 'look/ground.jpg' });
  });

  it('keeps an indoor theme (floor, walls, furniture) under a ready look', () => {
    const base = reference('meadow-3d');
    const station = {
      ...base,
      display: { ...base.display, theme: 'space-station' as const },
    };
    expect(withWorldLook(station).display?.theme).toBe('space-station');
  });

  it('dresses a walk-around game: the floor first, the backdrop as the sky around it', () => {
    const base = reference('meadow-3d');
    const walk = {
      ...base,
      entities: Object.fromEntries(
        Object.entries(base.entities).map(([id, e]) =>
          id === base.player
            ? [
                id,
                {
                  ...e,
                  behaviors: e.behaviors.map((b) =>
                    b.type === 'platformer' ? { type: 'top-down' as const } : b,
                  ),
                },
              ]
            : [id, e],
        ),
      ),
    } as GameManifest;
    const dressed = withWorldLook(walk);
    expect(dressed.scenes[0]!.background!.slice(0, 2)).toEqual([
      { slot: LOOK_FLOOR },
      { slot: LOOK_BACKDROP },
    ]);
    // Terrain stands on the floor (a river, a bush): it keeps its model or shape rather than
    // being covered with the floor's own picture.
    const dir = temp();
    const art = { backdrop: join(dir, 'b.jpg'), ground: join(dir, 'g.jpg') };
    writeFileSync(art.backdrop, 'B');
    writeFileSync(art.ground, 'G');
    expect(attachWorldLook(dressed, join(dir, 'game'), art, {})).toEqual({
      [LOOK_BACKDROP]: 'look/backdrop.jpg',
      [LOOK_FLOOR]: 'look/ground.jpg',
    });
    // With a sky panorama, that is what surrounds the walk-around game.
    writeFileSync(join(dir, 's.jpg'), 'S');
    expect(
      attachWorldLook(dressed, join(dir, 'game2'), { ...art, sky: join(dir, 's.jpg') }, {}),
    ).toMatchObject({ [LOOK_BACKDROP]: 'look/sky.jpg' });
    expect(readFileSync(join(dir, 'game2/public/look/sky.jpg'), 'utf8')).toBe('S');
    // 2D games are left alone.
    const flat = { ...base, display: { ...base.display, view: '2d' as const } };
    expect(withWorldLook(flat)).toBe(flat);
  });

  it('draws the ground as the ground it names (the picture alone can mislead)', async () => {
    const sharp = (await import('sharp')).default;
    const tiny = await sharp({
      create: { width: 8, height: 8, channels: 3, background: '#ffffff' },
    })
      .png()
      .toBuffer();
    const prompts: string[] = [];
    const sizes: string[] = [];
    const draw: typeof openaiImage = (prompt, options) => {
      prompts.push(prompt);
      sizes.push(options?.size ?? '1024x1024');
      return Promise.resolve({
        data: tiny.toString('base64'),
        mimeType: 'image/png',
        usage: { inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0 },
      });
    };
    const art = await drawWorldArt({ picture: tiny, outDir: temp(), draw, ground: 'fresh snow' });
    expect(prompts).toContain(`${GROUND_PROMPT} The ground is fresh snow.`);
    expect(existsSync(art.backdrop) && existsSync(art.ground)).toBe(true);
    // The sky panorama is drawn wide, for walk-around games to be surrounded by.
    expect(prompts).toContain(SKY_PROMPT);
    expect(sizes).toContain('1536x1024');
    expect(existsSync(art.sky!)).toBe(true);
  });

  it("a ready world's look is picked from the plan's setting words", () => {
    const dir = temp();
    for (const id of ['forest', 'snow']) {
      const d = join(dir, id);
      mkdirSync(d);
      writeFileSync(join(d, 'backdrop.jpg'), 'B');
      writeFileSync(join(d, 'ground.jpg'), 'G');
    }
    writeFileSync(
      join(dir, 'index.json'),
      JSON.stringify([
        { id: 'forest', words: ['forest'] },
        { id: 'snow', words: ['snowy', 'land', 'snow'] },
      ]),
    );
    const setting = (value: string) => ({ flavor: { setting: { value } } });
    expect(readyWorldLook(setting('a snowy land'), dir)).toEqual({
      backdrop: join(dir, 'snow', 'backdrop.jpg'),
      ground: join(dir, 'snow', 'ground.jpg'),
    });
    expect(readyWorldLook(setting('a sunny forest'), dir)?.backdrop).toBe(
      join(dir, 'forest', 'backdrop.jpg'),
    );
    expect(readyWorldLook(setting('a candy island'), dir)).toBeUndefined();
    expect(readyWorldLook(undefined, dir)).toBeUndefined();
    // The ready looks made with pnpm world-looks are in the repo.
    expect(readyWorldLook(setting('a sunny forest'))).toBeDefined();
  });

  it('matches a ready look only on words that name its place', () => {
    const setting = (value: string) => ({ flavor: { setting: { value } } });
    const place = (value: string) => readyWorldLook(setting(value))?.backdrop.split(/[\\/]/).at(-2);
    // The ready looks in the repo, with the settings that picked the wrong one in real builds.
    expect(place('a coral reef under the sea')).toBe('reef');
    expect(place('deep underwater')).toBe('reef');
    expect(place('candy land')).toBeUndefined();
    expect(place('a green field')).toBeUndefined();
    expect(place('high in the clouds')).toBe('sky');
    expect(place('a big space station')).toBe('space-station');
    expect(place('outer space with planets')).toBe('space');
    expect(place('a castle in the forest')).toBe('castle');
    expect(place('a snowy land')).toBe('snow');
    // Drawn in daylight: a setting asking for night or sunset is drawn for what it asks.
    expect(place('a dark forest at night under a glowing moon')).toBeUndefined();
    expect(place('a beach at sunset')).toBeUndefined();
    // Space is dark already.
    expect(place('space at night')).toBe('space');
  });

  it("makes the world's land: the picture drawn as a diorama, then made into a model", async () => {
    const outDir = temp();
    const asked: { prompt: string; from?: string }[] = [];
    const draw: typeof openaiImage = (prompt, options) => {
      asked.push({ prompt, ...(options?.from && { from: options.from[0]!.data }) });
      return Promise.resolve({
        data: Buffer.from('DIORAMA').toString('base64'),
        mimeType: 'image/png',
        usage: { inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0 },
      });
    };
    const file = await makeLand({
      picture: Buffer.from('PICKED'),
      outDir,
      draw,
      makeModel: ({ picture, id, outDir: dir }) => {
        const f = join(dir, `${id}.glb`);
        writeFileSync(f, picture);
        return Promise.resolve(f);
      },
    });
    expect(asked).toEqual([
      { prompt: DIORAMA_PROMPT, from: Buffer.from('PICKED').toString('base64') },
    ]);
    expect(readFileSync(file, 'utf8')).toBe('DIORAMA');
    expect(existsSync(join(outDir, 'land.png'))).toBe(true);
  });

  it("reads the picture's kind of light and what glows, and lights the game with them", async () => {
    const model = new FakeModelClient(() =>
      JSON.stringify({ light: 'night', glowing: ['Street Lamp', 'crystal'], things: [] }),
    );
    const read = await readWorldLook(model, Buffer.from('PNG'), 'a town at night');
    expect(read).toMatchObject({ light: 'night', glowing: ['street lamp', 'crystal'] });
    // An unknown kind of light is day.
    const odd = await readWorldLook(
      new FakeModelClient(() => JSON.stringify({ light: 'disco' })),
      Buffer.from('PNG'),
      'x',
    );
    expect(odd.light).toBe('day');
    const look = lookFromPicture(read, { sky: '#101830', ground: '#2f4a3a', accents: [] });
    expect(look).toEqual({
      light: 'night',
      colors: { grass: '#2f4a3a' },
      glowing: ['street lamp', 'crystal'],
      layout: OPEN_HILLS,
    });
    const manifest = {
      ...reference('meadow-3d'),
      assets: { ...reference('meadow-3d').assets, 'lamp-post': { kind: 'terrain' as const } },
    };
    const lit = withLook(manifest, look);
    expect(lit.display?.look).toEqual({
      light: 'night',
      colors: { grass: '#2f4a3a' },
      glowing: ['lamp-post'],
    });
    expect(GameManifestSchema.safeParse(lit).success).toBe(true);
    // 2D games are left alone.
    const flat = { ...manifest, display: { ...manifest.display, view: '2d' as const } };
    expect(withLook(flat, look)).toBe(flat);
  });
});
