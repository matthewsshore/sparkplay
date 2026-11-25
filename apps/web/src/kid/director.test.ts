import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  checkReadiness,
  guidedDraft,
  stepsFor,
  surprise,
  type GuidedAnswers,
} from '@sparkplay/pixel';
import { validateGameDesign, validateGameSpec } from '@sparkplay/spec';
import { fakeBuilder } from '@/builds/fake';
import { BuildRunner } from '@/builds/runner';
import { localBundleStore } from '@/builds/store';
import { openDb, type Db } from '@/db/client';
import { builds } from '@/db/schema';
import { addKid, findOrCreateParent, recordConsent, type Kid } from '@/family/family';
import { devDirector, directorFor, runDirector, sketchDesign, type Director } from './director';
import { createGame, getDesign, getGame, launchGame } from './games';
import { answerGuided, type GuidedAction } from './guided';

let db: Db;
beforeAll(async () => {
  db = await openDb();
}, 60_000);
afterAll(async () => {
  await db.$client.close();
});

let n = 0;
async function newKid(age = 9): Promise<Kid> {
  const parent = await findOrCreateParent(db, { email: `d${n++}@example.test`, displayName: 'P' });
  await recordConsent(db, parent.id);
  return (await addKid(db, parent.id, { name: 'Ari', age })).kid!;
}

function runner() {
  const root = mkdtempSync(join(tmpdir(), 'ref-'));
  for (const game of [
    'dragon-star-dash',
    'fox-forest',
    'robo-rush',
    'bunny-garden-dash',
    'cat-vs-broccoli',
    'blank',
  ]) {
    mkdirSync(join(root, game, 'dist'), { recursive: true });
    mkdirSync(join(root, game, 'src'), { recursive: true });
    writeFileSync(join(root, game, 'dist', 'index.html'), game);
    writeFileSync(join(root, game, 'src', 'manifest.json'), '{}');
  }
  return new BuildRunner({
    db,
    builder: fakeBuilder({ referenceRoot: root }),
    store: localBundleStore(mkdtempSync(join(tmpdir(), 'bundles-'))),
  });
}

const noModel = { generate: () => Promise.reject(new Error('no model')) };

/** A ready game made with five cards. */
async function readyGame(kid: Kid) {
  const game = await createGame(db, kid, { guided: true });
  const taps: GuidedAction[] = [
    { kind: 'tap', step: 'kind', card: 'jump' },
    { kind: 'tap', step: 'style', card: 'cartoon' },
    { kind: 'tap', step: 'hero', card: 'fox' },
    { kind: 'tap', step: 'place', card: 'forest' },
    { kind: 'tap', step: 'goal', card: 'collect-star' },
    { kind: 'count', count: 10 },
    { kind: 'done' },
  ];
  for (const tap of taps)
    expect(
      (await answerGuided(db, kid, (await getGame(db, kid, game.id))!, tap, noModel)).error,
    ).toBeUndefined();
  return (await getGame(db, kid, game.id))!;
}

const stateOf = async (kid: Kid, id: string) => {
  const design = (await getDesign(db, (await getGame(db, kid, id))!))!;
  return { design, director: directorFor(design.state, design.spec) };
};

describe('the Game Director in the app', () => {
  it('asks its question, designs with the answer, and the game builds from the design', async () => {
    const kid = await newKid();
    const game = await readyGame(kid);
    // No sneak peek and no Director yet: build asks for the check first.
    expect((await launchGame(db, runner(), game)).error).toMatch(/check your plan/);

    expect(await runDirector(db, kid, game, devDirector())).toEqual({});
    let { director } = await stateOf(kid, game.id);
    expect(director?.questions?.[0]?.question).toBe('How tricky should your game be?');

    expect(await runDirector(db, kid, game, devDirector(), 'Super tricky')).toEqual({});
    ({ director } = await stateOf(kid, game.id));
    expect(director?.design?.levels[0]?.difficulty).toBe('hard');
    expect(director?.answers).toEqual([
      { question: 'How tricky should your game be?', answer: 'Super tricky' },
    ]);

    const r = runner();
    const launched = await launchGame(db, r, (await getGame(db, kid, game.id))!);
    expect(launched.error).toBeUndefined();
    await r.idle();
    const [build] = await db.select().from(builds).where(eq(builds.gameId, game.id));
    expect(build?.kind).toBe('launch');
    expect((await getGame(db, kid, game.id))?.status).toBe('launched');
    expect(build?.design?.concept).toBe(
      'A little fox: jump on platforms in the forest and collect 10 mushrooms.',
    );
  });

  it('a changed plan is read again', async () => {
    const kid = await newKid();
    const game = await readyGame(kid);
    await runDirector(db, kid, game, devDirector());
    await runDirector(db, kid, game, devDirector(), 'Just right');
    expect((await stateOf(kid, game.id)).director?.design).toBeDefined();
    await answerGuided(
      db,
      kid,
      (await getGame(db, kid, game.id))!,
      { kind: 'tap', step: 'hero', card: 'bunny' },
      noModel,
    );
    expect((await stateOf(kid, game.id)).director).toBeUndefined();
  });

  it("when the Director can't design, the game is built from the plan alone", async () => {
    const kid = await newKid();
    const game = await readyGame(kid);
    const broken: Director = { direct: () => Promise.reject(new Error('overloaded')) };
    expect(await runDirector(db, kid, game, broken)).toEqual({});
    expect((await stateOf(kid, game.id)).director?.failed).toContain('overloaded');
    const r = runner();
    const launched = await launchGame(db, r, (await getGame(db, kid, game.id))!);
    expect(launched.error).toBeUndefined();
    await r.idle();
    const [build] = await db.select().from(builds).where(eq(builds.gameId, game.id));
    expect(build?.design).toBeNull();
  });

  it('the stand-in sketches a valid design for every all-surprise card game', () => {
    let seed = 7;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (const age of [6, 9, 12])
      for (let i = 0; i < 60; i++) {
        let answers: GuidedAnswers = {};
        for (const step of stepsFor(age))
          answers = { ...answers, [step]: surprise(step, age, answers, random) };
        for (const step of stepsFor(age, answers))
          if (!answers[step])
            answers = { ...answers, [step]: surprise(step, age, answers, random) };
        const { draft } = guidedDraft(answers, age);
        expect(checkReadiness(draft, [], answers).ready).toBe(true);
        const spec = validateGameSpec(draft);
        expect(spec.ok).toBe(true);
        if (!spec.ok) continue;
        expect(validateGameDesign(sketchDesign(spec.value, 'medium')).ok).toBe(true);
      }
  });
});
