/**
 * The made path's moving pieces move in the game (ROADMAP D5): a danger and a pet nobody has a
 * model for go through the made path with the fake makers (the fake 3D maker gives a committed
 * generated model, rigged with idle, walk, run and jump, for a piece that moves), the build puts
 * them in their slots, and in the browser each plays its walk animation, not only the made hero.
 * Creatures that can't be rigged keep their model and hop, bob or slither in code instead.
 */
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { openGame } from '@sparkplay/qa';
import { loadManifest, type SparkTestApi } from '@sparkplay/sdk/headless';
import type { GameManifest } from '@sparkplay/spec';
import {
  fakeMakers,
  makePiecesInTime,
  readLibraryIndex,
  type PathOutcome,
  type PieceIdea,
} from './made-path.js';
import { repoRoot } from './manual.js';
import { MODEL_KINDS, wordsOf, type MadeModel } from './models.js';
import { writeGame } from './writer.js';

/** A committed generated model, rigged and animated (idle, walk, run, jump). */
const RIGGED = join(repoRoot, 'assets', 'generated', 'models', 'snake.glb');
/** One with no rig or animations: what's kept of a creature Ludo can't rig. */
const STILL = join(repoRoot, 'assets', 'generated', 'models', 'octopus.glb');
/** The page's window in a test build (with `__spark`). */
interface SparkWindow {
  __spark: SparkTestApi;
}
const temp = () => mkdtempSync(join(tmpdir(), 'made-moves-'));
const written: string[] = [];
afterAll(() => {
  for (const dir of written) rmSync(dir, { recursive: true, force: true });
});

/**
 * Hill Hike 3D with a pet that follows the hero (a moth) and a danger that patrols (a lizard):
 * names no model pack or generated model has, so only the made pieces can draw them.
 */
function gameWithPetAndDanger(): GameManifest {
  const source = join(repoRoot, 'games', 'reference', 'hill-3d', 'src', 'manifest.json');
  const m = JSON.parse(readFileSync(source, 'utf8')) as GameManifest;
  const { pup, ...assets } = m.assets;
  const { pup: pet, ...entities } = m.entities;
  const scene = m.scenes[0]!;
  return loadManifest({
    ...m,
    assets: {
      ...assets,
      moth: pup!,
      lizard: { kind: 'enemy', placeholder: { shape: 'circle', color: '#5c940d' } },
    },
    entities: {
      ...entities,
      moth: { ...pet!, asset: 'moth' },
      lizard: {
        asset: 'lizard',
        size: { width: 48, height: 48 },
        behaviors: [{ type: 'patrol', axis: 'x', distance: 240, speed: 110 }],
      },
    },
    scenes: [
      {
        ...scene,
        intro: [],
        spawns: [
          ...scene.spawns.map((s) =>
            'entity' in s && s.entity === 'pup' ? { ...s, entity: 'moth' } : s,
          ),
          { place: 'at', entity: 'lizard', x: 240, y: 1100 },
        ],
      },
    ],
  });
}

/** The pieces as the web app hands them to a build (`madeFor`). */
const madeFrom = (outcomes: readonly PathOutcome[], ideas: readonly PieceIdea[]): MadeModel[] =>
  outcomes.map((o, i) => ({
    id: `made-piece-${i + 1}`,
    file: o.file!,
    kinds: [...MODEL_KINDS],
    words: wordsOf(o.name),
    ...(ideas[i]!.role === 'hero' && { player: true }),
    ...(o.motion && { motion: o.motion }),
  }));

/** Builds the game with these pieces and plays it until each entity shows its animation. */
async function play(name: string, made: MadeModel[], expected: Record<string, string>) {
  const id = `${name}-${process.pid}`;
  const game = writeGame(gameWithPetAndDanger(), undefined, { id, made });
  written.push(game.dir);
  const read = (file: string) => readFileSync(join(game.dir, 'src', file), 'utf8');
  const manifest = loadManifest(JSON.parse(read('manifest.json')));
  const session = await openGame(
    {
      gameDir: game.dir,
      gameId: id,
      workDir: temp(),
      manifest,
      metrics: { fps: 0, bundleKb: 0 },
      budgetSeconds: 30,
    },
    undefined,
    60_000,
  );
  try {
    expect(session.started).toBe(true);
    // The hero walks off, so the pet follows; the lizard patrols on its own.
    await session.page.evaluate(() =>
      (window as unknown as SparkWindow).__spark.sendInput({ actions: ['up'] }),
    );
    const seen = new Map<string, Set<string>>();
    const all = () => Object.entries(expected).every(([e, clip]) => seen.get(e)?.has(clip));
    for (let tries = 0; tries < 200 && !all(); tries++) {
      const playing = await session.page.evaluate(() =>
        (window as unknown as SparkWindow).__spark.animations(),
      );
      for (const { entity, clip } of playing)
        seen.set(entity, (seen.get(entity) ?? new Set()).add(clip));
      await session.page.waitForTimeout(100);
    }
    for (const [entity, clip] of Object.entries(expected))
      expect([...(seen.get(entity) ?? [])], entity).toContain(clip);
    expect(session.errors).toEqual([]);
  } finally {
    await session.close();
  }
  return { manifest, pack: JSON.parse(read('asset-pack.json')) as Record<string, string> };
}

describe('made pieces that move', { timeout: 180_000 }, () => {
  it('a made, rigged danger and pet play their walk animation in the game', async () => {
    const library = { dir: temp() };
    const makers = fakeMakers({ riggedModel: RIGGED });
    const ideas: PieceIdea[] = [
      { name: 'zigzag lizard', description: 'a danger in the game', role: 'enemy' },
      { name: 'fuzzy moth', description: 'a pet that follows the hero', role: 'pet' },
    ];
    const outcomes = await makePiecesInTime(
      ideas.map((idea, i) => ({ idea, id: `piece-${i + 1}`, triangles: 3000 })),
      { library, outDir: temp(), makers },
    );
    expect(outcomes.map((o) => [o.name, o.from, o.rigged])).toEqual([
      ['zigzag lizard', 'made', true],
      ['fuzzy moth', 'made', true],
    ]);
    expect(makers.calls.make).toEqual([
      { name: 'zigzag lizard', rig: true },
      { name: 'fuzzy moth', rig: true },
    ]);
    expect(readLibraryIndex(library).map((e) => e.rigged)).toEqual([true, true]);
    const { manifest, pack } = await play('made-moves-test', madeFrom(outcomes, ideas), {
      lizard: 'walk',
      moth: 'walk',
    });
    expect(pack.lizard).toBe('models/made/made-piece-1.glb');
    expect(pack.moth).toBe('models/made/made-piece-2.glb');
    expect(manifest.assets.lizard).not.toHaveProperty('motion');
  });

  it("a hero, danger and pet that can't be rigged keep their models and move in code", async () => {
    const makers = fakeMakers({
      riggedModel: RIGGED,
      stillModel: STILL,
      bodies: {
        'brave toaster': { human: false, motion: 'hop' },
        'zigzag lizard': { human: false, motion: 'slither' },
        'fuzzy moth': { human: true, motion: 'bob' },
      },
      // The pet looked human enough to try, and its rig failed after it was paid for.
      failRig: (name) => name === 'fuzzy moth',
    });
    const ideas: PieceIdea[] = [
      { name: 'brave toaster', description: 'the hero', role: 'hero' },
      { name: 'zigzag lizard', description: 'a danger in the game', role: 'enemy' },
      { name: 'fuzzy moth', description: 'a pet that follows the hero', role: 'pet' },
    ];
    const outcomes = await makePiecesInTime(
      ideas.map((idea, i) => ({ idea, id: `piece-${i + 1}`, triangles: 3000 })),
      { library: { dir: temp() }, outDir: temp(), makers },
    );
    expect(outcomes.map((o) => [o.from, o.rigged, o.motion])).toEqual([
      ['made', undefined, 'hop'],
      ['made', undefined, 'slither'],
      ['made', undefined, 'bob'],
    ]);
    const { manifest, pack } = await play('made-motions-test', madeFrom(outcomes, ideas), {
      hero: 'hop',
      lizard: 'slither',
      moth: 'bob',
    });
    expect([pack.hero, pack.lizard, pack.moth]).toEqual(
      [1, 2, 3].map((n) => `models/made/made-piece-${n}.glb`),
    );
    expect(manifest.assets.hero).toMatchObject({ motion: 'hop' });
  });
});
