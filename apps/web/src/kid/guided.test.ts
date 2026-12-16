import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import type { TextModel } from '@sparkplay/pixel';
import { openDb, type Db } from '@/db/client';
import { safetyEvents } from '@/db/schema';
import { addKid, findOrCreateParent, recordConsent, type Kid } from '@/family/family';
import { createGame, getDesign, getGame } from './games';
import { answerGuided, guidedActionFrom, type GuidedAction } from './guided';

let db: Db;
beforeAll(async () => {
  db = await openDb();
}, 60_000);
afterAll(async () => {
  await db.$client.close();
});

let n = 0;
async function newKid(age: number): Promise<Kid> {
  const parent = await findOrCreateParent(db, { email: `g${n++}@example.test`, displayName: 'P' });
  await recordConsent(db, parent.id);
  return (await addKid(db, parent.id, { name: 'Ari', age })).kid!;
}

/** A model that must not be called (taps never use one). */
const noModel: TextModel = {
  generate: () => Promise.reject(new Error('taps should not call the model')),
};

/** Pixel answering with a patch for the hero (like the real model would). */
function pixelSays(safety: string, patch: unknown[] = []): TextModel {
  return {
    generate: () =>
      Promise.resolve({
        text: `\`\`\`json\n${JSON.stringify({ reply: 'Ooh, nice!', patch, safety, unsupported: [] })}\n\`\`\``,
      }),
  };
}

async function play(kid: Kid, gameId: string, actions: GuidedAction[], model = noModel) {
  for (const action of actions) {
    const game = (await getGame(db, kid, gameId))!;
    const result = await answerGuided(db, kid, game, action, model, { random: () => 0 });
    expect(result.error, JSON.stringify(action)).toBeUndefined();
  }
  return (await getDesign(db, (await getGame(db, kid, gameId))!))!;
}

describe('making a game with picture cards', () => {
  it('a 6-year-old taps through the steps and the plan is ready, with no model call', async () => {
    const kid = await newKid(6);
    const game = await createGame(db, kid, { guided: true });
    expect((await getDesign(db, game))!.state.guided).toEqual({});
    const design = await play(kid, game.id, [
      { kind: 'tap', step: 'kind', card: 'jump' },
      { kind: 'tap', step: 'style', card: 'cartoon' },
      { kind: 'tap', step: 'hero', card: 'fox' },
      { kind: 'tap', step: 'place', card: 'forest' },
      { kind: 'tap', step: 'goal', card: 'collect-star' },
      { kind: 'count', count: 10 },
      // Friends and dangers, for every age now.
      { kind: 'tap', step: 'extras', card: 'none' },
      { kind: 'done' },
    ]);
    expect(design.readiness.ready).toBe(true);
    expect(design.spec?.core.goal.value).toBe(
      'jump on platforms in the forest and collect 10 mushrooms',
    );
  });

  it('friends and dangers take several taps and "That\'s it"; a surprise fills a step', async () => {
    const kid = await newKid(9);
    const game = await createGame(db, kid, { guided: true });
    const design = await play(kid, game.id, [
      { kind: 'tap', step: 'kind', card: 'explore' },
      { kind: 'tap', step: 'style', card: 'toy' },
      { kind: 'surprise', step: 'hero' },
      { kind: 'tap', step: 'place', card: 'space-station' },
      { kind: 'tap', step: 'goal', card: 'reach-flag' },
      { kind: 'tap', step: 'extras', card: 'aliens' },
      { kind: 'tap', step: 'extras', card: 'hearts' },
      { kind: 'done' },
    ]);
    expect(design.state.guided?.extras).toEqual({ pick: ['aliens', 'hearts'] });
    expect(design.readiness.ready).toBe(true);
    // Exploring is seen from behind the hero, without asking.
    expect(design.spec?.flavor.camera?.value).toBe('behind');
    expect(design.spec?.core.hero.role.value).toBe('a little fox');
  });

  it("a card that doesn't fit is refused", async () => {
    const kid = await newKid(9);
    const game = await createGame(db, kid, { guided: true });
    await play(kid, game.id, [{ kind: 'tap', step: 'kind', card: 'jump' }]);
    const result = await answerGuided(
      db,
      kid,
      (await getGame(db, kid, game.id))!,
      { kind: 'tap', step: 'place', card: 'space-station' },
      noModel,
    );
    expect(result.error).toMatch(/isn't here/);
  });

  it("the kid's words go to Pixel; if Pixel steers away, the step is asked again", async () => {
    const kid = await newKid(9);
    const game = await createGame(db, kid, { guided: true });
    const ok = await play(
      kid,
      game.id,
      [{ kind: 'text', step: 'hero', text: 'a sparkly unicorn' }],
      pixelSays('ok', [
        {
          op: 'add',
          path: '/core/hero',
          value: { role: { value: 'a sparkly unicorn', source: 'kid', locked: false } },
        },
      ]),
    );
    expect(ok.state.guided?.hero).toEqual({ text: 'a sparkly unicorn' });
    expect(ok.state.draft.core.hero?.role?.value).toBe('a sparkly unicorn');

    const redirected = await play(
      kid,
      game.id,
      [{ kind: 'text', step: 'place', text: 'a famous theme park' }],
      pixelSays('redirect'),
    );
    expect(redirected.state.guided?.place).toBeUndefined();
    const events = await db.select().from(safetyEvents).where(eq(safetyEvents.gameId, game.id));
    expect(events.map((e) => e.kind)).toContain('redirect');
  });

  it('a double tap on a friend or danger keeps it picked', async () => {
    const kid = await newKid(9);
    const game = await createGame(db, kid, { guided: true });
    const tap = { kind: 'tap', step: 'extras', card: 'spikes', on: true } as const;
    const design = await play(kid, game.id, [
      { kind: 'tap', step: 'kind', card: 'jump' },
      tap,
      tap,
    ]);
    expect(design.state.guided?.extras).toEqual({ pick: ['spikes'], open: true });
  });

  it('reads actions from a form', () => {
    const form = new Map(Object.entries({ action: 'tap', step: 'hero', card: 'fox' }));
    expect(guidedActionFrom(form)).toEqual({ kind: 'tap', step: 'hero', card: 'fox' });
    form.set('on', '0');
    expect(guidedActionFrom(form)).toEqual({ kind: 'tap', step: 'hero', card: 'fox', on: false });
    expect(
      guidedActionFrom(
        new Map([
          ['action', 'tap'],
          ['step', 'nope'],
        ]),
      ),
    ).toBeUndefined();
    expect(
      guidedActionFrom(
        new Map([
          ['action', 'count'],
          ['count', '10'],
        ]),
      ),
    ).toEqual({
      kind: 'count',
      count: 10,
    });
  });
});

describe('the words limit', () => {
  it('takes a long idea up to 300 characters, and kindly turns down more', async () => {
    const kid = await newKid(9);
    const game = await createGame(db, kid, { guided: true });
    const step = { kind: 'text' as const, step: 'extras' as const };
    const long = await answerGuided(
      db,
      kid,
      game,
      { ...step, text: 'x'.repeat(301) },
      pixelSays('ok'),
    );
    expect(long.error).toMatch(/fewer words/);
    const ok = await answerGuided(
      db,
      kid,
      game,
      { ...step, text: `grumpy clouds ${'and more clouds '.repeat(17)}`.slice(0, 300) },
      pixelSays('ok'),
    );
    expect(ok.error).toBeUndefined();
  });
});
