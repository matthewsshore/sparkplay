import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import type { DrawInput, Drawing } from './made';

process.env.SPARKPLAY_MADE_DIR = mkdtempSync(join(tmpdir(), 'made-'));
// A build waits at most a second for what's being made (10 minutes in the app).
process.env.SPARKPLAY_MADE_WAIT_S = '1';
// The shared library of things earlier worlds made: a chocolate river.
const LIBRARY = mkdtempSync(join(tmpdir(), 'library-'));
process.env.SPARKPLAY_LIBRARY_DIR = LIBRARY;
writeFileSync(join(LIBRARY, 'chocolate-river-1.glb'), 'GLB');
writeFileSync(
  join(LIBRARY, 'index.json'),
  JSON.stringify([
    { id: 'chocolate-river-1', name: 'chocolate river', words: ['chocolate', 'river'] },
  ]),
);
let made: typeof import('./made');
beforeAll(async () => {
  made = await import('./made');
});

const GAME = '00000000-0000-4000-8000-000000000001';

/** A fake drawing: pictures are tiny files; the model is a file named after the picture. */
function fakeDrawing(options: { model?: boolean } = {}): Drawing & { asked: DrawInput[] } {
  const asked: DrawInput[] = [];
  return {
    asked,
    draw(input) {
      asked.push(input);
      return Promise.resolve(
        Array.from({ length: input.count }, (_, i) => {
          const id = `${input.kind}-${input.round}-${i + 1}`;
          writeFileSync(join(input.outDir, `${id}.png`), id);
          return { id, url: `${input.urlPrefix}/${id}.png` };
        }),
      );
    },
    ...(options.model && {
      makeModel: ({ picture, outDir }: { picture: string; outDir: string }) => {
        const file = join(outDir, 'hero.glb');
        writeFileSync(file, picture);
        return Promise.resolve({ file, motion: 'hop' as const });
      },
    }),
  };
}

describe('"Make my own"', () => {
  it('a hero: describes, draws, changes, picks, makes the character, and hands it to the build', async () => {
    const drawing = fakeDrawing({ model: true });
    made.startMaking(GAME, 'hero');
    expect(made.readMade(GAME, 'hero')).toMatchObject({ status: 'describing' });
    expect(made.picking(made.readMade(GAME, 'hero'))).toBe(true);

    made.describe(GAME, 'hero', 'a mermaid with purple hair', drawing);
    expect(made.readMade(GAME, 'hero')!.status).toBe('drawing');
    await made.madeJob(GAME, 'hero');
    expect(made.readMade(GAME, 'hero')).toMatchObject({
      status: 'pictures',
      rounds: [{ pictures: [{ id: 'hero-1-1', url: `/made/${GAME}/hero-1-1.png` }, {}, {}] }],
    });

    expect(made.changeMade(GAME, 'hero', 'a gold crown', drawing)).toBeUndefined();
    await made.madeJob(GAME, 'hero');
    expect(drawing.asked.map((a) => `${a.description}|${a.change ?? ''}`)).toEqual([
      'a mermaid with purple hair|',
      'a mermaid with purple hair|a gold crown',
    ]);

    expect(made.chooseMade(GAME, 'hero', 'nope', drawing)).toMatch(/isn't here/);
    expect(made.chooseMade(GAME, 'hero', 'hero-2-3', drawing)).toBeUndefined();
    expect(made.readMade(GAME, 'hero')).toMatchObject({ status: 'making', chosen: 'hero-2-3' });
    expect(made.picking(made.readMade(GAME, 'hero'))).toBe(false);

    // The build waits for the character, then gets it as the player (and the shared library).
    expect((await made.madeModelsFor(GAME)).filter((m) => !m.id.startsWith('library-'))).toEqual([
      {
        id: 'made-hero',
        file: join(made.MADE_DIR, GAME, 'hero.glb'),
        kinds: ['hero'],
        words: ['a', 'mermaid', 'with', 'purple', 'hair'],
        player: true,
        // It has no rig, so the build is told how to move it.
        motion: 'hop',
      },
    ]);
  });

  it("a world: drawn with the kid's hero in it, its look read when picked, then drawn and made", async () => {
    const drawing = fakeDrawing({ model: true });
    const hero = made.heroForWorld(GAME, 'a little fox');
    // The hero made in the test above wins over the plan's words, picture and all.
    expect(hero).toEqual({
      description: 'a mermaid with purple hair',
      picture: join(made.MADE_DIR, GAME, 'hero-2-3.png'),
    });
    made.startMaking(GAME, 'world');
    made.describe(GAME, 'world', 'a candy castle on a cloud', drawing, hero);
    await made.madeJob(GAME, 'world');
    expect(drawing.asked.at(-1)).toMatchObject({
      kind: 'world',
      description: 'a candy castle on a cloud',
      hero,
    });
    // Picking reads the look at once (for the plan), then draws the art and makes the things.
    const read: string[] = [];
    let askedPieces: { name: string; description: string }[] = [];
    const looked: Drawing = {
      ...drawing,
      readLook: ({ picture, words }) => {
        read.push(`${picture.split('/').pop()}|${words}`);
        return Promise.resolve({
          collect: 'gumdrop',
          things: [{ name: 'lollipop tree', description: 'swirly' }],
        });
      },
      makeLook: ({ things, pieces, outDir }) => {
        askedPieces = pieces ?? [];
        mkdirSync(outDir, { recursive: true });
        const file = (name: string) => {
          const f = join(outDir, name);
          writeFileSync(f, name);
          return f;
        };
        return Promise.resolve({
          art: {
            backdrop: file('backdrop.jpg'),
            ground: file('ground.jpg'),
            land: file('land.glb'),
          },
          things: [
            ...things.map((t) => ({ name: t.name, file: file('tree.glb') })),
            ...(pieces ?? []).map((p) => ({
              name: p.name,
              file: file(`${p.name}.glb`),
              piece: true,
            })),
          ],
        });
      },
    };
    expect((await made.chooseWorld(GAME, 'nope', looked)).error).toMatch(/isn't here/);
    const bee = { name: 'bee', description: 'a danger in the game' };
    const chosen = await made.chooseWorld(GAME, 'world-1-2', looked, [bee]);
    expect(chosen).toEqual({ look: { collect: 'gumdrop', things: ['lollipop tree'] } });
    expect(read).toEqual(['world-1-2.png|a candy castle on a cloud']);
    // Making the look runs in the background (here it's instant).
    expect(made.readMade(GAME, 'world')).toMatchObject({ chosen: 'world-1-2' });
    // The build waits for the look, and gets the hero, the made thing and the art.
    const forBuild = await made.madeFor(GAME);
    // Then the shared library's things, matched only where a slot names them whole.
    // The world's own thing to collect and the kid's danger were made in its style too.
    expect(askedPieces).toEqual([{ name: 'gumdrop', description: 'something to collect' }, bee]);
    expect(forBuild.models.map((m) => m.id)).toEqual([
      'made-hero',
      'made-thing-1',
      'made-thing-2',
      'made-thing-3',
      'library-chocolate-river-1',
    ]);
    expect(forBuild.models[1]).toMatchObject({ words: ['lollipop', 'tree'] });
    expect(forBuild.models[3]).toMatchObject({ words: ['bee'] });
    expect(forBuild.models[4]).toMatchObject({ words: ['chocolate', 'river'], whole: true });
    expect(forBuild.models[1]!.kinds).toContain('terrain');
    // The picked picture goes with the look, for the picture-match judge.
    expect(forBuild.look).toEqual({
      backdrop: join(made.MADE_DIR, GAME, 'world-look', 'backdrop.jpg'),
      ground: join(made.MADE_DIR, GAME, 'world-look', 'ground.jpg'),
      land: join(made.MADE_DIR, GAME, 'world-look', 'land.glb'),
      // The world's made things (not the game's pieces) are spread over the ground around its
      // land (an expansive world); with one art family, over the land too.
      scenery: made.ONE_FAMILY
        ? [{ name: 'lollipop tree' }]
        : [{ name: 'lollipop tree', outsideOnly: true }],
      picture: join(made.MADE_DIR, GAME, 'world-1-2.png'),
    });
    // Starting the world again leaves the hero alone.
    made.cancelMade(GAME, 'world');
    expect(made.readMade(GAME, 'world')).toBeUndefined();
    expect(made.readMade(GAME, 'hero')).toBeDefined();
    expect(existsSync(join(made.MADE_DIR, GAME, 'hero.glb'))).toBe(true);
  });

  it('a world without the readers (dev) is picked as it is, and the build gets no look', async () => {
    const drawing = fakeDrawing();
    made.startMaking(GAME, 'world');
    made.describe(GAME, 'world', 'a jelly sea', drawing);
    await made.madeJob(GAME, 'world');
    expect(await made.chooseWorld(GAME, 'world-1-1', drawing)).toEqual({});
    expect(made.readMade(GAME, 'world')).toMatchObject({ status: 'ready', chosen: 'world-1-1' });
    expect((await made.madeFor(GAME)).look).toBeUndefined();
  });

  it('without a 3D maker the hero is ready at once and the build uses a library model', async () => {
    const drawing = fakeDrawing();
    made.startMaking(GAME, 'hero');
    made.describe(GAME, 'hero', 'a robot dog', drawing);
    await made.madeJob(GAME, 'hero');
    made.chooseMade(GAME, 'hero', 'hero-1-1', drawing);
    expect(made.readMade(GAME, 'hero')).toMatchObject({ status: 'ready', chosen: 'hero-1-1' });
    expect((await made.madeModelsFor(GAME)).map((m) => m.id)).toEqual([
      'library-chocolate-river-1',
    ]);
    expect(made.heroForWorld(GAME, undefined)).toMatchObject({ description: 'a robot dog' });
  });

  it("a flat game's hero is the picked picture, cut out as the player's sprite", async () => {
    const card = new URL('../../public/cards/kenney-cube-pets--animal-fox.png', import.meta.url)
      .pathname;
    // A flat game makes no 3D hero: the picture is ready at once.
    const drawing = made.madeDrawing({}, 'flat');
    expect(drawing.makeModel).toBeUndefined();
    made.startMaking(GAME, 'hero');
    made.describe(GAME, 'hero', 'a fox with a red scarf', {
      draw: (input) => {
        copyFileSync(card, join(input.outDir, 'hero-1-1.png'));
        return Promise.resolve([{ id: 'hero-1-1', url: `${input.urlPrefix}/hero-1-1.png` }]);
      },
    });
    await made.madeJob(GAME, 'hero');
    made.chooseMade(GAME, 'hero', 'hero-1-1', drawing);
    const sprite = join(made.MADE_DIR, GAME, 'hero-sprite-hero-1-1.png');
    expect((await made.madeModelsFor(GAME)).filter((m) => m.sprite)).toEqual([
      {
        id: 'made-hero-sprite',
        file: sprite,
        kinds: ['hero'],
        words: ['a', 'fox', 'with', 'a', 'red', 'scarf'],
        player: true,
        sprite: true,
      },
    ]);
    expect(existsSync(sprite)).toBe(true);
    made.cancelMade(GAME, 'hero');
  });

  it('stops after five rounds, and going back removes it', async () => {
    const drawing = fakeDrawing();
    made.startMaking(GAME, 'hero');
    made.describe(GAME, 'hero', 'a cloud cat', drawing);
    await made.madeJob(GAME, 'hero');
    for (let i = 0; i < 4; i++) {
      made.changeMade(GAME, 'hero', `change ${i}`, drawing);
      await made.madeJob(GAME, 'hero');
    }
    expect(made.changeMade(GAME, 'hero', 'one more', drawing)).toMatch(/all the changes/);
    made.cancelMade(GAME, 'hero');
    expect(made.readMade(GAME, 'hero')).toBeUndefined();
  });

  it('a drawing that fails says so and can be tried again', async () => {
    made.startMaking(GAME, 'world');
    made.describe(GAME, 'world', 'a dragon cave', {
      draw: () => Promise.reject(new Error('No picture passed the safety checks. Try again!')),
    });
    await made.madeJob(GAME, 'world');
    expect(made.readMade(GAME, 'world')).toMatchObject({
      status: 'failed',
      error: 'No picture passed the safety checks. Try again!',
    });
    expect(made.picking(made.readMade(GAME, 'world'))).toBe(true);
  });
});

describe('the 3D maker setting', () => {
  it('is Ludo by default once making is on, and never on by itself', () => {
    const keys = { SPARKPLAY_PICTURES: 'openai', LUDO_API_KEY: 'key', TRIPO_API_KEY: 'key' };
    expect(made.chosenMaker({ ...keys, SPARKPLAY_CHARACTERS: 'on' })).toBe('ludo');
    // Keys and real pictures alone never spend credits.
    expect(made.chosenMaker(keys)).toBeUndefined();
    expect(made.madeDrawing(keys, 'toy').makePieces).toBeUndefined();
    expect(made.chosenMaker({ ...keys, SPARKPLAY_CHARACTERS: 'off' })).toBeUndefined();
  });

  it('picks Ludo or Tripo, and makes nothing without one', () => {
    expect(made.chosenMaker({ SPARKPLAY_CHARACTERS: 'ludo' })).toBe('ludo');
    expect(made.chosenMaker({ SPARKPLAY_CHARACTERS: 'tripo' })).toBe('tripo');
    expect(made.chosenMaker({})).toBeUndefined();
    expect(made.chosenMaker({ SPARKPLAY_CHARACTERS: 'other' })).toBeUndefined();
    expect(made.madeDrawing({ SPARKPLAY_CHARACTERS: 'ludo' }).makeModel).toBeTypeOf('function');
    expect(made.madeDrawing({}).makeModel).toBeUndefined();
  });

  it('makes nothing 3D for a flat game ("Flat, like a drawing"): only pictures and sprites', () => {
    const real = { SPARKPLAY_PICTURES: 'openai', SPARKPLAY_CHARACTERS: 'ludo' };
    const solid = made.madeDrawing(real, 'cartoon');
    expect(solid.makeModel).toBeTypeOf('function');
    expect(solid.makeLook).toBeTypeOf('function');
    expect(solid.makePieces).toBeTypeOf('function');
    for (const flat of [
      made.madeDrawing(real, 'flat'),
      made.madeDrawing(real, 'Flat, like a drawing'),
      // A flat plan with the kid's own words for the look.
      made.madeDrawing(real, 'crayons', undefined, '2d'),
    ]) {
      expect(flat.draw).toBeTypeOf('function');
      // What to collect and the world's things are still read from a picked world.
      expect(flat.readLook).toBeTypeOf('function');
      expect(flat.makeModel).toBeUndefined();
      expect(flat.makeLook).toBeUndefined();
      expect(flat.makePieces).toBeTypeOf('function');
      expect(flat.flat).toBe(true);
    }
    // Its pieces are only pictures, but a deploy never starts drawing them by itself: they need
    // the same switch as 3D pieces, and real pictures.
    expect(made.madeDrawing({ SPARKPLAY_PICTURES: 'openai' }, 'flat').makePieces).toBeUndefined();
    expect(made.madeDrawing({ SPARKPLAY_CHARACTERS: 'ludo' }, 'flat').makePieces).toBeUndefined();
    expect(solid.flat).toBeUndefined();
    // A picked 3D style wins over an old flat view.
    expect(made.madeDrawing(real, 'blocky', undefined, '2d').makeModel).toBeTypeOf('function');
  });
});

describe("the game's pieces nobody has a model for", () => {
  it('are made in the background (a shark the kid typed), and the build gets them', async () => {
    const GAME_ID = 'pieces-game';
    const asked: string[][] = [];
    const drawing: Drawing = {
      draw: () => Promise.resolve([]),
      makePieces: ({ pieces, outDir }) => {
        asked.push(pieces.map((p) => p.name));
        mkdirSync(outDir, { recursive: true });
        return Promise.resolve(
          pieces.map((p) => {
            // The packs have coins; the rest is made.
            if (p.name === 'gold coin') return { name: p.name, piece: true };
            const file = join(outDir, `${p.name}.glb`);
            writeFileSync(file, 'GLB');
            return { name: p.name, file, piece: true, motion: 'slither' as const };
          }),
        );
      },
    };
    const plan = {
      flavor: {
        hazards: { value: [{ name: 'Shark' }] },
        collectibles: { value: [{ name: 'gold coin' }] },
      },
      notes: [{ value: 'Pet that follows the hero: a little fox' }],
    };
    made.startPieces(GAME_ID, plan, drawing);
    const forBuild = await made.madeFor(GAME_ID);
    expect(asked).toEqual([['shark', 'gold coin', 'little fox']]);
    const pieces = forBuild.models.filter((m) => m.id.startsWith('made-piece'));
    expect(pieces.map((m) => m.words)).toEqual([['shark'], ['little', 'fox']]);
    expect(pieces.map((m) => m.motion)).toEqual(['slither', 'slither']);
    // Any kind of slot can take a piece (the pet is drawn wherever the plan put it).
    expect(pieces[0]!.kinds).toContain('enemy');
    expect(pieces[1]!.kinds).toContain('hero');
    // Starting again (a build after the plan) makes only what's new.
    made.startPieces(
      GAME_ID,
      { ...plan, flavor: { ...plan.flavor, powerUps: { value: [{ name: 'speed star' }] } } },
      drawing,
    );
    await made.madeFor(GAME_ID);
    expect(asked[1]).toEqual(['speed star']);
    // Without a 3D maker nothing is made.
    made.startPieces('no-maker', plan, { draw: () => Promise.resolve([]) });
    expect(made.readPieces('no-maker')).toBeUndefined();
  });

  it("are made again when the kid picks another look, and a build gets only its look's", async () => {
    const GAME_ID = 'new-look';
    const asked: string[] = [];
    const drawingIn = (look: string): Drawing => ({
      look,
      draw: () => Promise.resolve([]),
      makePieces: ({ pieces, outDir }) => {
        mkdirSync(outDir, { recursive: true });
        return Promise.resolve(
          pieces.map((p) => {
            asked.push(`${look} ${p.name}`);
            const file = join(outDir, `${look}.glb`);
            writeFileSync(file, 'GLB');
            return { name: p.name, file, piece: true };
          }),
        );
      },
    });
    const plan = { flavor: { hazards: { value: [{ name: 'shark' }] } } };
    const pieces = async (look: string) =>
      (await made.madeFor(GAME_ID, look)).models
        .filter((m) => m.id.startsWith('made-piece'))
        .map((m) => m.file.split('/').pop());
    made.startPieces(GAME_ID, plan, drawingIn('toy'));
    expect(await pieces('toy')).toEqual(['toy.glb']);
    made.startPieces(GAME_ID, plan, drawingIn('blocky'));
    expect(await pieces('blocky')).toEqual(['blocky.glb']);
    // Back to the first look: already made.
    made.startPieces(GAME_ID, plan, drawingIn('toy'));
    expect(await pieces('toy')).toEqual(['toy.glb']);
    expect(asked).toEqual(['toy shark', 'blocky shark']);
    expect(made.madeDrawing({}, 'Toys and clay').look).toBe('toy');
  });

  it('are sprites in a flat game, and made again as models when it turns 3D', async () => {
    const GAME_ID = 'flat-pieces';
    const drawing = (flat: boolean): Drawing => ({
      look: 'crayons',
      ...(flat && { flat }),
      draw: () => Promise.resolve([]),
      makePieces: ({ pieces, outDir }) => {
        mkdirSync(outDir, { recursive: true });
        return Promise.resolve(
          pieces.map((p) => {
            const file = join(outDir, `${p.name}.${flat ? 'png' : 'glb'}`);
            writeFileSync(file, 'x');
            return { name: p.name, file, piece: true };
          }),
        );
      },
    });
    const plan = { flavor: { enemies: { value: [{ name: 'thunder bee' }] } } };
    const pieces = async () =>
      (await made.madeFor(GAME_ID, 'crayons')).models
        .filter((m) => m.id.startsWith('made-piece'))
        .map((m) => [m.file.split('/').pop(), m.sprite ?? false]);
    made.startPieces(GAME_ID, plan, drawing(true));
    expect(await pieces()).toEqual([['thunder bee.png', true]]);
    made.startPieces(GAME_ID, plan, drawing(false));
    expect(await pieces()).toContainEqual(['thunder bee.glb', false]);
  });

  it("never makes a build wait forever: it goes on without what's still being made", async () => {
    const GAME_ID = 'stuck-pieces';
    const drawing: Drawing = {
      draw: () => Promise.resolve([]),
      // A 3D maker that never answers.
      makePieces: () => new Promise(() => {}),
    };
    made.startPieces(
      GAME_ID,
      { flavor: { enemies: { value: [{ name: 'thunder bee' }] } } },
      drawing,
    );
    const start = Date.now();
    const forBuild = await made.madeFor(GAME_ID);
    expect(Date.now() - start).toBeLessThan(3000);
    expect(forBuild.models.filter((m) => m.id.startsWith('made-piece'))).toEqual([]);
  });

  it('a piece made after its build started is there for the next build', async () => {
    const GAME_ID = 'late-piece';
    let finish!: () => void;
    const drawing: Drawing = {
      draw: () => Promise.resolve([]),
      makePieces: ({ pieces, outDir, onLate }) => {
        mkdirSync(outDir, { recursive: true });
        finish = () => {
          const file = join(outDir, 'thunder-bee.glb');
          writeFileSync(file, 'GLB');
          onLate?.({ name: 'thunder bee', file, piece: true, rigged: true });
        };
        // The path's deadline passed: the build goes on with the fallback for now.
        return Promise.resolve(
          pieces.map((p) => ({
            name: p.name,
            piece: true,
            failed: { step: 'deadline', reason: 'still being made' },
          })),
        );
      },
    };
    made.startPieces(
      GAME_ID,
      { flavor: { enemies: { value: [{ name: 'thunder bee' }] } } },
      drawing,
    );
    const first = await made.madeFor(GAME_ID);
    expect(first.models.filter((m) => m.id.startsWith('made-piece'))).toEqual([]);
    expect(made.readPieces(GAME_ID)?.things[0]?.failed?.step).toBe('deadline');
    finish();
    const next = await made.madeFor(GAME_ID);
    expect(next.models.filter((m) => m.id.startsWith('made-piece')).map((m) => m.words)).toEqual([
      ['thunder', 'bee'],
    ]);
    expect(made.readPieces(GAME_ID)?.things[0]?.rigged).toBe(true);
  });
});

describe("a plan's pieces for the world's style", () => {
  it('takes its dangers', () => {
    expect(
      made.piecesOf({
        flavor: {
          hazards: { value: [{ name: 'Lava' }] },
          enemies: { value: [{ name: 'bee' }] },
        },
      }),
    ).toEqual([
      { name: 'lava', description: 'a danger in the game', role: 'hazard' },
      { name: 'bee', description: 'a danger in the game', role: 'enemy' },
    ]);
    // And everything else the plan names, once each, without "a" in front.
    expect(
      made
        .piecesOf({
          flavor: {
            enemies: { value: [{ name: 'bee' }] },
            collectibles: { value: [{ name: 'Bee' }, { name: 'a gem' }] },
            powerUps: { value: [{ name: 'speed star' }] },
          },
          notes: [{ value: 'Pet that follows the hero: an owl' }],
        })
        .map((p) => p.name),
    ).toEqual(['bee', 'gem', 'speed star', 'owl']);
    // A danger the kid typed may only be in the Game Director's design (the full run's grumpy
    // snowmen): its pieces come from there too, with the design's words to draw from.
    const fromDesign = made.piecesOf(
      { flavor: {}, notes: [] },
      {
        things: [
          { id: 'grumpy-snowman', role: 'enemy', description: 'a grumpy snowman that waddles' },
          { id: 'snow-ground', role: 'terrain', description: 'snow' },
        ],
      },
    );
    expect(fromDesign).toEqual([
      { name: 'grumpy snowman', description: 'a grumpy snowman that waddles', role: 'enemy' },
    ]);
    expect(made.piecesOf({ flavor: {} })).toEqual([]);
  });

  it('shares a made hero in the library once its picture passes the piece check', async () => {
    const shared = '00000000-0000-4000-8000-0000000000a1';
    const refused = '00000000-0000-4000-8000-0000000000a2';
    const checked: string[] = [];
    const withCheck = (ok: boolean): Drawing => ({
      ...fakeDrawing({ model: true }),
      look: 'toy',
      checkPiece: (_picture, idea) => {
        checked.push(idea.name);
        return Promise.resolve({ ok, reason: ok ? '' : 'looks like a famous character' });
      },
    });
    for (const [game, ok, words] of [
      [shared, true, 'a rocket cat with a cape'],
      [refused, false, 'a famous plumber'],
    ] as const) {
      const drawing = withCheck(ok);
      made.startMaking(game, 'hero');
      made.describe(game, 'hero', words, drawing);
      await made.madeJob(game, 'hero');
      made.chooseMade(game, 'hero', 'hero-1-1', drawing);
      await made.madeJob(game, 'hero');
    }
    expect(checked).toEqual(['rocket cat with a cape', 'famous plumber']);
    // The one that passed is in the shared library with how it moves; the other isn't.
    const index = JSON.parse(readFileSync(join(LIBRARY, 'index.json'), 'utf8')) as {
      name: string;
      motion?: string;
    }[];
    expect(index.filter((e) => e.name !== 'chocolate river')).toEqual([
      expect.objectContaining({ name: 'rocket cat with a cape', motion: 'hop', look: 'toy' }),
    ]);
    expect(made.readMade(shared, 'hero')).toMatchObject({ status: 'ready' });
    expect(existsSync(made.readMade(shared, 'hero')!.shared!)).toBe(true);
    // A hero that wasn't shared is still this game's player.
    expect(made.readMade(refused, 'hero')).toMatchObject({ status: 'ready' });
    expect(made.readMade(refused, 'hero')!.shared).toBeUndefined();
    expect((await made.madeModelsFor(refused)).find((m) => m.player)).toBeDefined();
  });
});
