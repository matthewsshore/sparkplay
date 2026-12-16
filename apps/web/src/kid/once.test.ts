import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startConversation, type PixelState, type TextModel } from '@sparkplay/pixel';
import { openDb, type Db } from '@/db/client';
import { addKid, findOrCreateParent, recordConsent, type Kid } from '@/family/family';
import { devPixelModel } from '@/pixel/dev-model';
import { chat, createGame, getDesign, getGame } from './games';
import { answerGuided } from './guided';
import { oneAtATime, REPEAT_WINDOW_MS, repeatedAnswer } from './once';

let db: Db;
// PGlite starts a WebAssembly Postgres: slow when several test files start at once.
beforeAll(async () => {
  db = await openDb();
}, 60_000);
afterAll(async () => {
  await db.$client.close();
});

let n = 0;
async function newKid(age = 8): Promise<Kid> {
  const parent = await findOrCreateParent(db, { email: `o${n++}@example.test`, displayName: 'P' });
  await recordConsent(db, parent.id);
  return (await addKid(db, parent.id, { name: 'Ari', age })).kid!;
}

/** The dev model, slowed down so two turns overlap, counting the kid messages it answered. */
function slowCountingModel(): { model: TextModel; turns: () => number } {
  const inner = devPixelModel();
  const asked = new Set<string>();
  return {
    model: {
      generate: async (request) => {
        const last = request.messages.filter((m) => m.role === 'user').at(-1);
        if (last) asked.add(last.content.slice(0, 200));
        await new Promise((resolve) => setTimeout(resolve, 50));
        return inner.generate(request);
      },
    },
    turns: () => asked.size,
  };
}

const kidMessages = (state: PixelState) => state.messages.filter((m) => m.from === 'kid');

describe('a message sent twice by accident', () => {
  it('sent twice at once: Pixel answers it once and both sends see that answer', async () => {
    const kid = await newKid();
    const game = await createGame(db, kid);
    const { model, turns } = slowCountingModel();
    const [first, second] = await Promise.all([
      chat(db, kid, game, 'a dragon that collects stars', model),
      chat(db, kid, game, 'a dragon that collects stars', model),
    ]);
    expect(first.error).toBeUndefined();
    expect(second.reply).toBe(first.reply);
    expect([first.repeat, second.repeat].filter(Boolean)).toHaveLength(1);
    const { state } = (await getDesign(db, (await getGame(db, kid, game.id))!))!;
    expect(kidMessages(state).map((m) => m.text)).toEqual(['a dragon that collects stars']);
    expect(state.turns).toBe(1);
    expect(turns()).toBe(1);
  });

  it('sent again a moment later (spaces and capitals aside): still one answer', async () => {
    const kid = await newKid();
    const game = await createGame(db, kid);
    const once = await chat(db, kid, game, 'a fox in a forest', devPixelModel());
    const again = await chat(db, kid, game, '  A fox in a  forest ', devPixelModel());
    expect(again).toEqual({ reply: once.reply, repeat: true });
    const { state } = (await getDesign(db, (await getGame(db, kid, game.id))!))!;
    expect(kidMessages(state)).toHaveLength(1);
  });

  it('a different message, or the same one after something else, is answered', async () => {
    const kid = await newKid();
    const game = await createGame(db, kid);
    await chat(db, kid, game, 'a fox', devPixelModel());
    await chat(db, kid, game, 'in a forest', devPixelModel());
    const third = await chat(db, kid, game, 'a fox', devPixelModel());
    expect(third.repeat).toBeUndefined();
    const { state } = (await getDesign(db, (await getGame(db, kid, game.id))!))!;
    expect(kidMessages(state)).toHaveLength(3);
  });

  it('words for a picture-card step sent twice at once: one turn', async () => {
    const kid = await newKid();
    const game = await createGame(db, kid, { guided: true });
    const { model, turns } = slowCountingModel();
    const action = { kind: 'text', step: 'hero', text: 'a purple cat' } as const;
    const results = await Promise.all([
      answerGuided(db, kid, game, action, model),
      answerGuided(db, kid, game, action, model),
    ]);
    expect(results.map((r) => r.error)).toEqual([undefined, undefined]);
    expect(results.filter((r) => r.repeat)).toHaveLength(1);
    const { state } = (await getDesign(db, (await getGame(db, kid, game.id))!))!;
    expect(kidMessages(state)).toHaveLength(1);
    expect(turns()).toBe(1);
  });
});

describe('repeatedAnswer', () => {
  const state: PixelState = {
    ...startConversation(8),
    messages: [
      { from: 'pixel', text: 'Hi!' },
      { from: 'kid', text: 'a dragon' },
      { from: 'pixel', text: 'A dragon!' },
    ],
  };
  const saved = new Date('2026-12-16T12:00:00Z');
  const after = (ms: number) => new Date(saved.getTime() + ms);

  it('is the last answer for the same words soon after it', () => {
    expect(repeatedAnswer(state, 'A Dragon ', saved, after(2000))).toBe('A dragon!');
  });
  it('is nothing for other words, or once the window has passed', () => {
    expect(repeatedAnswer(state, 'a unicorn', saved, after(2000))).toBeUndefined();
    expect(repeatedAnswer(state, 'a dragon', saved, after(REPEAT_WINDOW_MS))).toBeUndefined();
  });
  it('is nothing when the last message is not an answer to the kid', () => {
    expect(repeatedAnswer(startConversation(8), 'Hi!', saved, after(10))).toBeUndefined();
  });
});

describe('oneAtATime', () => {
  it('runs turns on one key in order, and a failed turn does not stop the next', async () => {
    const order: string[] = [];
    const step =
      (name: string, ms: number, fail = false) =>
      async () => {
        await new Promise((resolve) => setTimeout(resolve, ms));
        order.push(name);
        if (fail) throw new Error(name);
        return name;
      };
    const results = await Promise.allSettled([
      oneAtATime('g', step('a', 30, true)),
      oneAtATime('g', step('b', 1)),
      oneAtATime('other', step('c', 1)),
    ]);
    expect(order).toEqual(['c', 'a', 'b']);
    expect(results.map((r) => r.status)).toEqual(['rejected', 'fulfilled', 'fulfilled']);
  });
});
