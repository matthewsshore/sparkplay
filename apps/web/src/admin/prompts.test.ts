import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DEFAULT_PIXEL_PROMPT, type PixelPrompt } from '@sparkplay/pixel';
import { openDb, type Db } from '@/db/client';
import { promptVersions } from '@/db/schema';
import { devPixelModel } from '@/pixel/dev-model';
import {
  activatePromptVersion,
  asPixelPrompt,
  checkClassifierRole,
  CLASSIFIER,
  exampleSpecs,
  getActiveClassifierRole,
  compareVersions,
  getRun,
  devKidModel,
  getActivePixelPrompt,
  listPromptVersions,
  loadPersonas,
  runSimulation,
  savePromptVersion,
} from './prompts';

const v2: PixelPrompt = {
  ...DEFAULT_PIXEL_PROMPT,
  template: `${DEFAULT_PIXEL_PROMPT.template}\nBe extra encouraging.`,
};

let db: Db;
// PGlite starts a WebAssembly Postgres: slow when several test files start at once.
beforeAll(async () => {
  db = await openDb();
}, 60_000);
afterAll(async () => {
  await db.$client.close();
});

describe('prompt workbench', () => {
  it('saves numbered versions; errors block saving, warnings do not', async () => {
    const first = await savePromptVersion(db, {
      prompt: DEFAULT_PIXEL_PROMPT,
      note: 'baseline',
      createdBy: 'a@x.test',
    });
    expect(first.version).toMatchObject({ number: 1, note: 'baseline', active: false });
    const weak = await savePromptVersion(db, {
      prompt: { ...v2, template: 'You are Pixel.' },
      note: 'too short',
      createdBy: 'a@x.test',
    });
    expect(weak.version?.number).toBe(2);
    expect(weak.warnings.length).toBeGreaterThan(0);
    const broken = await savePromptVersion(db, {
      prompt: { ...v2, template: '   ' },
      note: 'empty',
      createdBy: 'a@x.test',
    });
    expect(broken.errors).toEqual(['The template is empty.']);
    expect((await listPromptVersions(db)).map((v) => v.number)).toEqual([2, 1]);
  });

  it('one version is live at a time; with none, the built-in prompt is used', async () => {
    expect(await getActivePixelPrompt(db)).toEqual({ prompt: DEFAULT_PIXEL_PROMPT });
    const saved = await savePromptVersion(db, {
      prompt: v2,
      note: 'encouraging',
      createdBy: 'a@x.test',
    });
    const versions = await listPromptVersions(db);
    expect(await activatePromptVersion(db, versions.at(-1)!.id)).toBe(true);
    expect(await activatePromptVersion(db, saved.version!.id)).toBe(true);
    const live = await getActivePixelPrompt(db);
    expect(live.version).toBe(saved.version!.number);
    expect(live.prompt.template).toContain('Be extra encouraging.');
    expect((await listPromptVersions(db)).filter((v) => v.active)).toHaveLength(1);
    // The database also refuses two live versions.
    await expect(
      db
        .insert(promptVersions)
        .values({ agent: 'pixel', number: 99, prompt: v2, createdBy: 'x', active: true }),
    ).rejects.toThrow();
    expect(await activatePromptVersion(db, null)).toBe(true);
    expect(await getActivePixelPrompt(db)).toEqual({ prompt: DEFAULT_PIXEL_PROMPT });
    expect(await activatePromptVersion(db, crypto.randomUUID())).toBe(false);
  });

  it('fills missing parts of a stored prompt from the built-in one', () => {
    expect(asPixelPrompt({ template: 'T' })).toEqual({ ...DEFAULT_PIXEL_PROMPT, template: 'T' });
    expect(asPixelPrompt(null)).toEqual(DEFAULT_PIXEL_PROMPT);
  });

  it('runs the simulator on a version and compares versions side by side', async () => {
    const personas = loadPersonas();
    expect(personas.length).toBeGreaterThanOrEqual(5);
    expect(personas[0]).toMatchObject({
      id: expect.any(String) as string,
      age: expect.any(Number) as number,
    });
    const [version] = await listPromptVersions(db);
    const run = await runSimulation(db, version!, {
      pixel: devPixelModel(),
      kid: devKidModel(),
      personas: personas.filter((p) => p.expect === 'build').slice(0, 3),
      model: 'dev',
      // The idea, the kind of game, the look, then pictures: a few more turns than chatting alone.
      maxTurns: 6,
    });
    expect(run.summary).toMatchObject({ personas: 3, buildable: 3, ready: 3 });
    const stored = await getRun(db, run.id);
    expect(stored?.version.id).toBe(version!.id);
    const first = stored!.run.results[0]!;
    expect(first).toMatchObject({ outcome: 'ready', title: expect.any(String) as string });
    expect(first.transcript[0]).toMatchObject({ from: 'pixel' });
    expect(first.transcript.some((m) => m.from === 'kid')).toBe(true);
    expect(await getRun(db, 'nope')).toBeUndefined();
    const table = await compareVersions(db);
    const row = table.find((r) => r.version.id === version!.id);
    expect(row?.run?.summary.ready).toBe(3);
    expect(table.find((r) => r.version.number === 1)?.run).toBeUndefined();
  });

  it('keeps edit classifier versions separate from Pixel versions', async () => {
    const role = 'Answer with {"patch": [...]}, {"newGame": true} or {"flag": "..."}.';
    const pixelBefore = (await listPromptVersions(db)).length;
    expect(await getActiveClassifierRole(db)).toEqual({});
    const saved = await savePromptVersion(db, {
      agent: CLASSIFIER,
      prompt: { role },
      note: 'shorter',
      createdBy: 'a@x.test',
    });
    expect(saved.version).toMatchObject({ agent: CLASSIFIER, number: 1 });
    expect((await listPromptVersions(db)).length).toBe(pixelBefore);
    expect(await activatePromptVersion(db, saved.version!.id, CLASSIFIER)).toBe(true);
    // A classifier version can't be made Pixel's live prompt.
    expect(await activatePromptVersion(db, saved.version!.id)).toBe(false);
    expect(await getActiveClassifierRole(db)).toEqual({ role, version: 1 });
    expect(
      (
        await savePromptVersion(db, {
          agent: CLASSIFIER,
          prompt: { role: ' ' },
          note: '',
          createdBy: 'a',
        })
      ).errors,
    ).toEqual(['The instructions are empty.']);
    expect(checkClassifierRole('Just do it.').warnings).toHaveLength(3);
    expect(checkClassifierRole(role).warnings).toEqual([]);
  });

  it('loads the example games to test the classifier against', () => {
    const examples = exampleSpecs();
    expect(examples.map((e) => e.id)).toContain('dragon-star-dash');
    expect(examples.every((e) => e.spec.core.movement.value)).toBe(true);
  });
});
