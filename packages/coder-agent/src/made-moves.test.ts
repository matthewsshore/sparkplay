/**
 * The made path's moving pieces move in the game (ROADMAP D5): a danger and a pet nobody has a
 * model for go through the made path with the fake makers (the fake 3D maker gives a committed
 * generated model, rigged with idle, walk, run and jump, for a piece that moves), the build puts
 * them in their slots, and in the browser each plays its walk animation, not only the made hero.
 */
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { openGame } from '@sparkplay/qa';
import { loadManifest, type SparkTestApi } from '@sparkplay/sdk/headless';
import type { GameManifest } from '@sparkplay/spec';
import { fakeMakers, makePiecesInTime, readLibraryIndex, type PieceIdea } from './made-path.js';
import { repoRoot } from './manual.js';
import { MODEL_KINDS, wordsOf, type MadeModel } from './models.js';
import { writeGame } from './writer.js';

/** A committed generated model, rigged and animated (idle, walk, run, jump). */
const RIGGED = join(repoRoot, 'assets', 'generated', 'models', 'snake.glb');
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
    // As the web app hands a game's pieces to its build (`madeFor`).
    const made: MadeModel[] = outcomes.map((o, i) => ({
      id: `made-piece-${i + 1}`,
      file: o.file!,
      kinds: [...MODEL_KINDS],
      words: wordsOf(o.name),
    }));
    const id = `made-moves-test-${process.pid}`;
    const game = writeGame(gameWithPetAndDanger(), undefined, { id, made });
    written.push(game.dir);
    const pack = JSON.parse(
      readFileSync(join(game.dir, 'src', 'asset-pack.json'), 'utf8'),
    ) as Record<string, string>;
    expect(pack.lizard).toBe('models/made/made-piece-1.glb');
    expect(pack.moth).toBe('models/made/made-piece-2.glb');

    const session = await openGame(
      {
        gameDir: game.dir,
        gameId: id,
        workDir: temp(),
        manifest: gameWithPetAndDanger(),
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
      const walking = () => ['lizard', 'moth'].every((e) => seen.get(e)?.has('walk'));
      for (let tries = 0; tries < 200 && !walking(); tries++) {
        const playing = await session.page.evaluate(() =>
          (window as unknown as SparkWindow).__spark.animations(),
        );
        for (const { entity, clip } of playing)
          seen.set(entity, (seen.get(entity) ?? new Set()).add(clip));
        await session.page.waitForTimeout(100);
      }
      expect([...(seen.get('lizard') ?? [])]).toContain('walk');
      expect([...(seen.get('moth') ?? [])]).toContain('walk');
      expect(session.errors).toEqual([]);
    } finally {
      await session.close();
    }
  });
});
