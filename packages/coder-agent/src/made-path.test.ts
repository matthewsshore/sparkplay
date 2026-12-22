import { existsSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { openaiImage } from '@sparkplay/model';
import { ART_STYLES, HOUSE_LOOK, lookId, pieceStyle } from '@sparkplay/spec';
import { describe, expect, it } from 'vitest';
import { repoRoot } from './manual.js';
import {
  fakeMakers,
  fromWorldLibrary,
  makeMoving,
  makePiecesInTime,
  pieceMoves,
  PIECE_ROLES,
  readLibraryIndex,
  shareChecked,
  type PathJob,
  type PathMakers,
  type PathOutcome,
  type PieceIdea,
} from './made-path.js';
import { generatedModels, loadLibrary, wordsOf } from './models.js';
import {
  IN_LOOK_AGAIN,
  makeLand,
  makeWorldThings,
  packsHave,
  worldLibraryModels,
} from './world-look.js';

const temp = () => mkdtempSync(join(tmpdir(), 'made-path-'));
const jobsOf = (ideas: readonly PieceIdea[]): PathJob[] =>
  ideas.map((idea, i) => ({ idea, id: `piece-${i + 1}`, triangles: 3000 }));

describe('the made path', () => {
  it('makes any piece: drawn, checked, made (rigged when it moves), and shared', async () => {
    const library = { dir: temp() };
    const makers = fakeMakers();
    const ideas: PieceIdea[] = [
      { name: 'brave toaster', description: 'a toaster hero', role: 'hero' },
      { name: 'burnt toast', description: 'an angry slice', role: 'enemy' },
      { name: 'butter pat', description: 'to collect', role: 'collectible' },
      { name: 'robot hamster', description: 'follows you', role: 'pet' },
    ];
    const made = await makePiecesInTime(jobsOf(ideas), {
      library,
      outDir: temp(),
      makers,
      atOnce: 1,
    });
    expect(made.map((m) => [m.name, m.from, m.rigged ?? false])).toEqual([
      ['brave toaster', 'made', true],
      ['burnt toast', 'made', true],
      ['butter pat', 'made', false],
      ['robot hamster', 'made', true],
    ]);
    // Each step ran once per piece, in order, and the 3D maker was asked to rig the movers.
    expect(makers.calls.draw).toEqual(ideas.map((i) => i.name));
    expect(makers.calls.check).toEqual(ideas.map((i) => i.name));
    expect(makers.calls.make.map((m) => m.rig)).toEqual([true, true, false, true]);
    // Every made piece is in the shared library, saying whether it's rigged.
    expect(readLibraryIndex(library).map((e) => [e.name, e.rigged ?? false])).toEqual([
      ['brave toaster', true],
      ['burnt toast', true],
      ['butter pat', false],
      ['robot hamster', true],
    ]);
    for (const m of made) expect(m.file && existsSync(m.file)).toBe(true);
  });

  it("keeps a creature that can't be rigged, and says how to move it in code", async () => {
    const library = { dir: temp() };
    const makers = fakeMakers({
      bodies: {
        'volcano snail': { human: false, motion: 'slither' },
        'thunder bee': { human: false, motion: 'bob' },
      },
      // Looked human enough to try, but the maker couldn't.
      failRig: (n) => n === 'pickle ghost' || n === 'burnt toast',
    });
    const ideas: PieceIdea[] = [
      { name: 'volcano snail', description: 'the hero', role: 'hero' },
      { name: 'thunder bee', description: 'a danger', role: 'enemy' },
      { name: 'pickle ghost', description: 'a pet', role: 'pet' },
      { name: 'burnt toast', description: 'a danger', role: 'enemy' },
      { name: 'moon knight', description: 'a friend', role: 'friend' },
      { name: 'butter pat', description: 'to collect', role: 'collectible' },
    ];
    const made = await makePiecesInTime(jobsOf(ideas), {
      library,
      outDir: temp(),
      makers,
      atOnce: 1,
    });
    expect(made.map((m) => [m.name, m.from, m.rigged ?? false, m.motion])).toEqual([
      ['volcano snail', 'made', false, 'slither'],
      ['thunder bee', 'made', false, 'bob'],
      ['pickle ghost', 'made', false, 'hop'],
      ['burnt toast', 'made', false, 'hop'],
      ['moon knight', 'made', true, undefined],
      ['butter pat', 'made', false, undefined],
    ]);
    // A rig is only asked for a human shape, and a thing's body isn't looked at.
    expect(makers.calls.make.map((m) => m.rig)).toEqual([false, false, true, true, true, false]);
    expect(makers.calls.body).not.toContain('butter pat');
    // The next kid's snail comes from the library and still moves.
    expect(fromWorldLibrary(library, { name: 'volcano snail', role: 'pet' })).toMatchObject({
      motion: 'slither',
    });
    const offered = worldLibraryModels(library);
    expect(offered.map((m) => m.motion)).toEqual(made.map((m) => m.motion));
    expect(offered[0]!.kinds).toContain('hero');
    const again = await makeWorldThings({
      things: [],
      pieces: [ideas[0]!],
      outDir: temp(),
      library,
      draw: () => Promise.reject(new Error('should not draw')),
      check: makers.check,
      makeModel: makers.makeModel,
      packs: loadLibrary(),
    });
    expect(again).toMatchObject([{ from: 'library', motion: 'slither' }]);
  });

  it("doesn't pay for a rig when nobody can say what the body is", async () => {
    const makers = {
      ...fakeMakers(),
      bodyPlan: () => Promise.reject(new Error('no answer')),
    };
    const [made] = await makePiecesInTime(
      jobsOf([{ name: 'angry cloud', description: 'a danger', role: 'enemy' }]),
      { library: { dir: temp() }, outDir: temp(), makers },
    );
    expect(made).toMatchObject({ from: 'made', motion: 'bob' });
    expect(makers.calls.make).toEqual([{ name: 'angry cloud', rig: false }]);
  });

  it("gives the next kid what an earlier kid's game made, for free", async () => {
    const library = { dir: temp() };
    const first = fakeMakers();
    await makePiecesInTime(
      jobsOf([
        { name: 'burnt toast', description: 'a danger', role: 'enemy' },
        { name: 'butter pat', description: 'to collect', role: 'collectible' },
      ]),
      { library, outDir: temp(), makers: first, atOnce: 1 },
    );
    // Found by its words (plurals too), rigged when it moves.
    expect(fromWorldLibrary(library, { name: 'Burnt toasts', role: 'enemy' })).toBeDefined();
    expect(fromWorldLibrary(library, { name: 'butter pat' })).toBeDefined();
    // A still model doesn't serve a piece that moves: that one is made again, with a rig.
    expect(fromWorldLibrary(library, { name: 'butter pat', role: 'pet' })).toBeUndefined();
    // And the build gets every library model wherever a slot names all its words.
    expect(worldLibraryModels(library).map((m) => m.words)).toEqual([
      ['burnt', 'toast'],
      ['butter', 'pat'],
    ]);
    // Through makeWorldThings, the next game's piece comes from the library: nothing is drawn.
    const next = fakeMakers();
    const made = await makeWorldThings({
      things: [],
      pieces: [{ name: 'burnt toast', description: 'a danger', role: 'enemy' }],
      outDir: temp(),
      library,
      draw: () => Promise.reject(new Error('should not draw')),
      check: next.check,
      makeModel: next.makeModel,
      packs: loadLibrary(),
    });
    expect(made.map((m) => m.from)).toEqual(['library']);
    expect(next.calls.make).toEqual([]);
  });

  it('never makes or shares a piece that fails the safety and lookalike check', async () => {
    const library = { dir: temp() };
    const makers = fakeMakers({ refuse: ['plumber'] });
    const [refused, fine] = await makePiecesInTime(
      jobsOf([
        { name: 'jumping plumber', description: 'a hero', role: 'hero' },
        { name: 'paint drop', description: 'to collect', role: 'collectible' },
      ]),
      { library, outDir: temp(), makers },
    );
    expect(refused).toEqual({
      name: 'jumping plumber',
      from: 'packs',
      failed: { step: 'check', reason: 'looks like a famous character (plumber)' },
    });
    // Drawn once more before giving up; never made, never in the library.
    expect(makers.calls.draw.filter((n) => n === 'jumping plumber')).toHaveLength(2);
    expect(makers.calls.make.map((m) => m.name)).toEqual(['paint drop']);
    expect(fine!.from).toBe('made');
    expect(readLibraryIndex(library).map((e) => e.name)).toEqual(['paint drop']);
  });

  it('treats a check that cannot answer as a no', async () => {
    const library = { dir: temp() };
    const makers = fakeMakers({ fail: { check: () => true } });
    const [outcome] = await makePiecesInTime(
      jobsOf([{ name: 'gear flower', description: 'scenery' }]),
      { library, outDir: temp(), makers },
    );
    expect(outcome!.failed?.step).toBe('check');
    expect(makers.calls.make).toEqual([]);
    expect(readLibraryIndex(library)).toEqual([]);
  });

  it('falls back cleanly when drawing or making fails, without stopping the rest', async () => {
    const library = { dir: temp() };
    const makers = fakeMakers({
      fail: { draw: (n) => n === 'lava blob', make: (n) => n === 'lava cookie' },
    });
    const made = await makePiecesInTime(
      jobsOf([
        { name: 'lava blob', description: 'a danger', role: 'enemy' },
        { name: 'lava cookie', description: 'to collect', role: 'collectible' },
        { name: 'volcano snail', description: 'the hero', role: 'hero' },
      ]),
      { library, outDir: temp(), makers, atOnce: 1 },
    );
    expect(made.map((m) => [m.name, m.from, m.failed?.step])).toEqual([
      ['lava blob', 'packs', 'draw'],
      ['lava cookie', 'packs', 'make'],
      ['volcano snail', 'made', undefined],
    ]);
    expect(readLibraryIndex(library).map((e) => e.name)).toEqual(['volcano snail']);
  });

  it('never makes a build wait past its deadline; a late piece still joins the library', async () => {
    const library = { dir: temp() };
    // The jelly tower takes far longer than the deadline; the sugar cube is quick.
    const makers = fakeMakers({ delayMs: (n) => (n === 'jelly tower' ? 1500 : 0) });
    const late: PathOutcome[] = [];
    let lateDone!: () => void;
    const lateArrived = new Promise<void>((resolve) => (lateDone = resolve));
    const start = Date.now();
    const made = await makePiecesInTime(
      jobsOf([
        { name: 'jelly tower', description: 'scenery', role: 'scenery' },
        { name: 'sugar cube', description: 'to collect', role: 'collectible' },
      ]),
      {
        library,
        outDir: temp(),
        makers,
        deadlineMs: 100,
        onLate: (outcome) => {
          late.push(outcome);
          lateDone();
        },
      },
    );
    expect(Date.now() - start).toBeLessThan(1200);
    expect(made.map((m) => [m.name, m.from, m.failed?.step])).toEqual([
      ['jelly tower', 'packs', 'deadline'],
      ['sugar cube', 'made', undefined],
    ]);
    // It keeps going: once made, it's shared, and the game hears about it.
    await lateArrived;
    expect(late.map((m) => [m.name, m.from])).toEqual([['jelly tower', 'made']]);
    expect(fromWorldLibrary(library, { name: 'jelly tower' })).toBeDefined();
  });

  it("doesn't start a piece once the deadline has passed", async () => {
    const makers = fakeMakers({ delayMs: () => 150 });
    const made = await makePiecesInTime(
      jobsOf([
        { name: 'crouton', description: 'to collect' },
        { name: 'ketchup puddle', description: 'a danger', role: 'hazard' },
      ]),
      { library: { dir: temp() }, outDir: temp(), makers, deadlineMs: 50, atOnce: 1 },
    );
    expect(made.map((m) => m.failed?.step)).toEqual(['deadline', 'deadline']);
    // The first was started (and finishes in the background); the second never was.
    expect(makers.calls.draw).toEqual(['crouton']);
  });

  it('rigs what moves, by role or by being told', () => {
    expect(PIECE_ROLES.filter((role) => pieceMoves({ role }))).toEqual([
      'hero',
      'friend',
      'pet',
      'helper',
      'enemy',
    ]);
    expect(pieceMoves({ role: 'hazard', moves: true })).toBe(true);
    expect(pieceMoves({})).toBe(false);
  });

  it("runs a world's pieces through the check and rigs its movers (makeWorldThings)", async () => {
    const library = { dir: temp() };
    const makers = fakeMakers({ refuse: ['mouse'] });
    const draw: typeof openaiImage = () =>
      Promise.resolve({
        data: Buffer.from('PNG').toString('base64'),
        mimeType: 'image/png',
        usage: { inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0 },
      });
    const rigs: boolean[] = [];
    const made = await makeWorldThings({
      things: [{ name: 'gear flower', description: 'a flower of gears' }],
      pieces: [
        { name: 'rusty beetle', description: 'a danger', role: 'enemy' },
        { name: 'famous mouse', description: 'a friend', role: 'friend' },
      ],
      picture: Buffer.from('PNG'),
      outDir: temp(),
      library,
      draw,
      check: makers.check,
      makeModel: (input) => {
        rigs.push(input.rig);
        return makers.makeModel(input);
      },
      packs: loadLibrary(),
    });
    expect(made.map((m) => [m.name, m.from, m.rigged ?? false])).toEqual([
      ['gear flower', 'made', false],
      ['rusty beetle', 'made', true],
      ['famous mouse', 'packs', false],
    ]);
    expect(rigs).toEqual([false, true]);
    expect(readLibraryIndex(library).map((e) => e.name)).toEqual(['gear flower', 'rusty beetle']);
  });
});

describe("the kid's look", () => {
  const SOLID = ART_STYLES.filter((s) => s.view === '3d');
  const shark: PieceIdea = { name: 'zippy shark', description: 'a danger', role: 'enemy' };
  const drawing = (prompts: string[]): typeof openaiImage => {
    return (prompt) => {
      prompts.push(prompt);
      return Promise.resolve({
        data: Buffer.from('PNG').toString('base64'),
        mimeType: 'image/png',
        usage: { inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0 },
      });
    };
  };

  it("is asked for in every piece's drawing, and never borrowed from a game with another", async () => {
    const library = { dir: temp() };
    const files: string[] = [];
    for (const style of SOLID) {
      const prompts: string[] = [];
      const makers = fakeMakers();
      const make = () =>
        makeWorldThings({
          things: [{ name: 'gear flower', description: 'a flower of gears' }],
          pieces: [
            shark,
            { name: 'moon pickle', description: 'to collect', role: 'collectible' },
            { name: 'sock dragon', description: 'follows you', role: 'pet' },
          ],
          picture: Buffer.from('PNG'),
          outDir: temp(),
          library,
          style: pieceStyle(style.label),
          look: lookId(style.label),
          draw: drawing(prompts),
          check: makers.check,
          makeModel: makers.makeModel,
          packs: loadLibrary(),
        });
      const made = await make();
      expect(made.map((m) => m.from)).toEqual(['made', 'made', 'made', 'made']);
      expect(prompts).toHaveLength(4);
      for (const prompt of prompts) {
        expect(prompt).toContain(style.piece);
        for (const other of ART_STYLES)
          if (other !== style) expect(prompt).not.toContain(other.piece);
      }
      files.push(...made.map((m) => m.file!));
      // The same look again: all from the library, nothing drawn.
      expect((await make()).map((m) => m.from)).toEqual(Array(4).fill('library'));
      expect(prompts).toHaveLength(4);
      // The build is only offered the models in the game's look.
      expect(worldLibraryModels(library, style.id).map((m) => m.file)).toEqual(files.slice(-4));
    }
    expect(new Set(files).size).toBe(SOLID.length * 4);
    expect(worldLibraryModels(library)).toEqual([]);
    expect(fromWorldLibrary(library, shark, 'toy')).toBeDefined();
    expect(fromWorldLibrary(library, shark, HOUSE_LOOK)).toBeUndefined();
  });

  it('is checked before making: a drawing in another look is drawn again, asking harder', async () => {
    const prompts: string[] = [];
    const library = { dir: temp() };
    const makers = fakeMakers({ offLook: () => prompts.length < 3 });
    const [made] = await makeWorldThings({
      things: [],
      pieces: [shark],
      outDir: temp(),
      library,
      style: pieceStyle('blocky'),
      look: 'blocky',
      draw: drawing(prompts),
      check: makers.check,
      makeModel: makers.makeModel,
      packs: loadLibrary(),
    });
    expect(made!.from).toBe('made');
    expect(prompts.map((p) => p.endsWith(IN_LOOK_AGAIN))).toEqual([false, true, true]);
    expect(makers.calls.make).toHaveLength(1);
    expect(readLibraryIndex(library)).toMatchObject([{ name: 'zippy shark', look: 'blocky' }]);
  });

  it('never makes a piece that stays in another look: the packs step in, saying why', async () => {
    const library = { dir: temp() };
    const makers = fakeMakers({ offLook: () => true });
    const [outcome] = await makePiecesInTime(jobsOf([shark]), {
      library,
      outDir: temp(),
      makers,
      look: 'toy',
    });
    expect(outcome).toMatchObject({ from: 'packs', failed: { step: 'look' } });
    expect(makers.calls.draw).toHaveLength(3);
    expect(makers.calls.make).toEqual([]);
    expect(readLibraryIndex(library)).toEqual([]);
  });

  it('is kept by the land: its drawing asks for it and is checked before it is made', async () => {
    for (const style of SOLID) {
      const prompts: string[] = [];
      let made = 0;
      const land = (inLookFrom: number) =>
        makeLand({
          picture: Buffer.from('PICKED'),
          outDir: temp(),
          style: pieceStyle(style.id),
          draw: drawing(prompts),
          check: () =>
            Promise.resolve(
              prompts.length >= inLookFrom
                ? { ok: true, reason: '' }
                : { ok: false, offLook: true, reason: 'drawn in another look' },
            ),
          makeModel: () => {
            made++;
            return Promise.resolve('land.glb');
          },
        });
      expect(await land(2)).toBe('land.glb');
      expect(prompts).toHaveLength(2);
      for (const prompt of prompts) expect(prompt).toContain(style.piece);
      expect(prompts[1]).toContain(IN_LOOK_AGAIN);
      await expect(land(Infinity)).rejects.toThrow('another look');
      expect(made).toBe(1);
    }
  });
});

describe("sharing the kid's made hero (shareChecked)", () => {
  const hero: PieceIdea = { name: 'rocket cat', description: 'the hero', role: 'hero' };
  const madeHero = (makers: Partial<PathMakers> = {}) =>
    makeMoving(
      hero,
      { picture: Buffer.from(''), id: 'hero', outDir: temp() },
      { ...fakeMakers(), ...makers },
    );

  it('shares it, rigged, once its picture passes the piece check', async () => {
    const library = { dir: temp() };
    const makers = fakeMakers();
    const result = await shareChecked({
      library,
      idea: hero,
      picture: Buffer.from('png'),
      made: await madeHero(),
      check: makers.check,
      look: 'toy',
    });
    expect(result.shared && existsSync(result.shared)).toBe(true);
    expect(makers.calls.check).toEqual(['rocket cat']);
    expect(readLibraryIndex(library)).toMatchObject([{ name: 'rocket cat', rigged: true }]);
    // The next kid's rocket cat (a pet, or their own hero) in the same look comes from the library.
    expect(fromWorldLibrary(library, { name: 'rocket cats', role: 'pet' }, 'toy')).toBeDefined();
    expect(worldLibraryModels(library, 'toy')[0]!.kinds).toContain('hero');
  });

  it('shares one that moves in code with its motion', async () => {
    const library = { dir: temp() };
    const snail = { human: false, motion: 'slither' as const };
    const made = await madeHero({ bodyPlan: () => Promise.resolve(snail) });
    expect(made).toMatchObject({ motion: 'slither' });
    await shareChecked({
      library,
      idea: hero,
      picture: Buffer.from('png'),
      made,
      check: fakeMakers().check,
    });
    expect(fromWorldLibrary(library, hero)).toMatchObject({ motion: 'slither' });
    expect(readLibraryIndex(library)[0]).not.toHaveProperty('rigged');
  });

  it("keeps it out when the check refuses it or can't answer", async () => {
    const library = { dir: temp() };
    const refused = await shareChecked({
      library,
      idea: { ...hero, name: 'famous mouse' },
      picture: Buffer.from('png'),
      made: await madeHero(),
      check: fakeMakers({ refuse: ['mouse'] }).check,
    });
    expect(refused).toEqual({ refused: 'looks like a famous character (mouse)' });
    const unsure = await shareChecked({
      library,
      idea: hero,
      picture: Buffer.from('png'),
      made: await madeHero(),
      check: fakeMakers({ fail: { check: () => true } }).check,
    });
    expect(unsure).toEqual({ refused: 'the check did not answer' });
    expect(readLibraryIndex(library)).toEqual([]);
  });
});

/** The benchmark of ideas with nothing in the library (`benchmark/made/ideas.json`). */
interface MadeIdea {
  id: string;
  idea: string;
  pieces: PieceIdea[];
}
const IDEAS = JSON.parse(
  readFileSync(join(repoRoot, 'benchmark', 'made', 'ideas.json'), 'utf8'),
) as MadeIdea[];

describe('the made benchmark (ideas with nothing in the library)', () => {
  it('names pieces the packs and the generated models have nothing for', () => {
    // Nothing answers to the whole name (a "tea cat" may share its last word with the packs'
    // cat, which is only the fallback when making fails, never the piece itself).
    const packs = loadLibrary();
    const generated = generatedModels().map((m) => m.words.at(-1));
    expect(IDEAS.length).toBeGreaterThanOrEqual(20);
    const covered = IDEAS.flatMap((idea) =>
      idea.pieces
        .filter((p) => packsHave(packs, p) || generated.includes(wordsOf(p.name).at(-1)))
        .map((p) => `${idea.id}: ${p.name}`),
    );
    expect(covered).toEqual([]);
    // Every kind of piece is there: heroes, movers, dangers, things to collect, places.
    const roles = new Set(IDEAS.flatMap((i) => i.pieces.map((p) => p.role)));
    for (const role of ['hero', 'enemy', 'hazard', 'collectible', 'scenery', 'pet'] as const)
      expect(roles).toContain(role);
    for (const idea of IDEAS) for (const p of idea.pieces) expect(PIECE_ROLES).toContain(p.role);
  });

  it('makes every piece of every idea with the fake makers: none a placeholder', async () => {
    const library = { dir: temp() };
    const makers = fakeMakers();
    for (const idea of IDEAS) {
      const made = await makePiecesInTime(jobsOf(idea.pieces), {
        library,
        outDir: temp(),
        makers,
      });
      expect(made.filter((m) => m.from !== 'made').map((m) => `${idea.id}: ${m.name}`)).toEqual([]);
      // The movers are rigged.
      expect(made.map((m) => m.rigged ?? false)).toEqual(idea.pieces.map((p) => pieceMoves(p)));
    }
  });
});
