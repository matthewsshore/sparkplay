import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { FakeModelClient } from '@sparkplay/model';
import type { QaReport } from '@sparkplay/qa';
import {
  GameSpecSchema,
  LOOK_NOTE,
  type GameDesign,
  type GameManifest,
  type GameSpec,
} from '@sparkplay/spec';
import { buildGameFromSpec, type QaRunner } from './build-loop.js';
import { withKidLook } from './kid-look.js';
import { repoRoot } from './manual.js';
import { buildFromTemplate } from './template.js';
import { readyWorldLook, withLook, type WorldArt } from './world-look.js';

const read = (p: string) => readFileSync(join(repoRoot, p), 'utf8');
const baseSpec: GameSpec = GameSpecSchema.parse(
  JSON.parse(read('packages/spec/examples/dragon-star-dash.json')),
);
const flat = JSON.parse(read('games/reference/dragon-star-dash/src/manifest.json')) as GameManifest;
const threeD = JSON.parse(read('games/reference/meadow-3d/src/manifest.json')) as GameManifest;
const design = JSON.parse(read('packages/spec/examples/designs/star-dragon.json')) as GameDesign;

const kid = (value: string) => ({ value, source: 'kid' as const, locked: false });
/** The dragon's plan with the kid's words in it: in a note (from chat), the place or the goal. */
function planWith(
  words: { note?: string; setting?: string; goal?: string },
  view?: '3d',
): GameSpec {
  return {
    ...baseSpec,
    core: { ...baseSpec.core, ...(words.goal && { goal: kid(words.goal) }) },
    flavor: {
      ...baseSpec.flavor,
      // The example's own place is "a starry night sky": a place with no look words instead.
      setting: kid(words.setting ?? 'sleepy hills'),
      ...(view && { view: { value: view, source: 'kid' as const, locked: false } }),
    },
    notes: [...baseSpec.notes, ...(words.note ? [kid(`${LOOK_NOTE} ${words.note}`)] : [])],
  };
}

const roots: string[] = [];
const temp = () => {
  const dir = mkdtempSync(join(tmpdir(), 'kid-look-'));
  roots.push(dir);
  return dir;
};
afterAll(() => {
  for (const dir of roots) rmSync(dir, { recursive: true, force: true });
});

const passing: QaReport = {
  gameId: 'game',
  version: 1,
  pass: true,
  failures: [],
  metrics: { fps: 60, bundleKb: 240, durationMs: 1000 },
  layers: [],
};
const qa: QaRunner = () => Promise.resolve({ report: passing, durationMs: 1 });
const answerWith = (manifest: GameManifest, scripts?: string) =>
  `Here it is.\n\n\`\`\`json\n${JSON.stringify(manifest)}\n\`\`\`\n${scripts ? `\n\`\`\`ts\n${scripts}\`\`\`\n` : ''}`;

/** Builds a plan with fake models and returns the built manifest. */
async function build(
  spec: GameSpec,
  manifest: GameManifest,
  more: { design?: GameDesign; look?: WorldArt } = {},
): Promise<GameManifest> {
  const result = await buildGameFromSpec({
    spec,
    model: new FakeModelClient(() => answerWith(manifest)),
    qa,
    root: temp(),
    system: 'manual',
    specScenarios: false,
    visionCheck: false,
    looksCheck: false,
    ...more,
  });
  expect(result.ok).toBe(true);
  return JSON.parse(
    readFileSync(join(result.gameDir!, 'src', 'manifest.json'), 'utf8'),
  ) as GameManifest;
}

/** A made world's art, as the kid's picked picture gives it: a day sky. */
function madeWorld(): WorldArt {
  const dir = temp();
  for (const file of ['backdrop.jpg', 'ground.jpg']) writeFileSync(join(dir, file), 'JPG');
  return {
    backdrop: join(dir, 'backdrop.jpg'),
    ground: join(dir, 'ground.jpg'),
    look: { light: 'day', colors: { grass: '#33aa33' }, glowing: [] },
  };
}

describe("the kid's look words reach the built game", () => {
  it('"black background" (the Cat of the Place): a black sky over the Director\'s bright mood and the picture\'s day', async () => {
    const built = await build(planWith({ note: 'black sky' }, '3d'), threeD, {
      design,
      look: madeWorld(),
    });
    expect(built.display?.mood).toBe('bright');
    expect(built.display?.backgroundColor).toBe('#000000');
    expect(built.display?.look).toMatchObject({
      light: 'day',
      colors: { sky: '#000000', horizon: '#0b0b14', grass: '#33aa33' },
    });
  });

  it('"make it night": the night light and its dark sky', async () => {
    const built = await build(planWith({ note: 'at night' }, '3d'), threeD, { design });
    expect(built.display?.look).toMatchObject({
      light: 'night',
      colors: { sky: '#0e1440', horizon: '#3a3f80' },
    });
  });

  it('"a pink sky" in a made world\'s words, in a flat game: the background is pink', async () => {
    const built = await build(planWith({ setting: 'a cat town with a pink sky' }), flat);
    expect(built.display?.backgroundColor).toBe('#ff8fc8');
    const first = built.scenes[0]!.background![0]!.slot;
    expect(built.assets[first]).toMatchObject({ placeholder: { color: '#ff8fc8' } });
    expect(built.display?.look).toBeUndefined();
  });

  it('a plan with no look words is built as before', async () => {
    const built = await build(planWith({}, '3d'), threeD, { design });
    expect(built.display?.look).toBeUndefined();
    expect(built.display?.backgroundColor).toBe(threeD.display?.backgroundColor);
  });

  it("the rescue's game from a reference game keeps the kid's look", async () => {
    const result = await buildFromTemplate({
      spec: planWith({ goal: 'fly through the clouds at sunset and collect stars' }),
      qa,
      id: 'rescued',
      root: temp(),
    });
    expect(result.manifest?.display?.backgroundColor).toBe('#5a7ad0');
  });

  it('an edit request\'s words win over the plan ("make the sky pink")', () => {
    const edited = withKidLook({ ...threeD }, planWith({ note: 'black sky' }, '3d'), [
      'make the sky pink',
    ]);
    expect(edited.display?.look?.colors?.sky).toBe('#ff8fc8');
  });

  it("a world's picture keeps the light and colors the kid asked for", () => {
    const asked = withKidLook(threeD, planWith({ note: 'black sky, at night' }, '3d'));
    const drawn = withLook(asked, {
      light: 'day',
      colors: { grass: '#44aa44' },
      glowing: [],
    });
    expect(drawn.display?.look).toMatchObject({
      light: 'night',
      colors: { sky: '#000000', grass: '#44aa44' },
    });
  });

  it("a ready world isn't used when the kid named the sky or another time of day", () => {
    const dir = temp();
    mkdirSync(join(dir, 'forest'));
    writeFileSync(join(dir, 'forest', 'backdrop.jpg'), 'B');
    writeFileSync(join(dir, 'forest', 'ground.jpg'), 'G');
    writeFileSync(
      join(dir, 'index.json'),
      JSON.stringify([{ id: 'forest', words: ['forest'], look: { light: 'day' } }]),
    );
    expect(readyWorldLook(planWith({ setting: 'a forest' }), dir)).toBeDefined();
    expect(readyWorldLook(planWith({ setting: 'a forest', note: 'black sky' }), dir)).toBe(
      undefined,
    );
    expect(readyWorldLook(planWith({ setting: 'a forest', note: 'at night' }), dir)).toBe(
      undefined,
    );
  });
});
