import { and, eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { startConversation, type PixelState } from '@sparkplay/pixel';
import { openDb, type Db } from '@/db/client';
import { conversations, safetyEvents } from '@/db/schema';
import { addKid, findOrCreateParent, recordConsent, type Kid } from '@/family/family';
import { markReviewed, safetyQueue } from '@/admin/admin';
import { createGame, saveDesign } from '@/kid/games';
import { alertWellbeing, unreviewedWellbeingFlags } from './wellbeing-alerts';

describe('alertWellbeing', () => {
  it("logs only wellbeing flags, with no kid's words", () => {
    const log = { log: vi.fn() };
    expect(
      alertWellbeing([{ kind: 'redirect' }, { kind: 'personal-info' }], { kidAge: 8 }, log),
    ).toBe(0);
    expect(log.log).not.toHaveBeenCalled();
    expect(
      alertWellbeing(
        [{ kind: 'flag' }, { kind: 'redirect' }, { kind: 'flag' }],
        { kidAge: 9 },
        log,
      ),
    ).toBe(2);
    expect(log.log).toHaveBeenCalledWith(
      '[wellbeing] 2 new flag(s), kid age 9: see /admin/safety?kind=flag',
    );
  });
});

describe('a wellbeing flag in a conversation', () => {
  let db: Db;
  // PGlite starts a WebAssembly Postgres: slow when several test files start at once.
  beforeAll(async () => {
    db = await openDb();
  }, 60_000);
  afterAll(async () => {
    await db.$client.close();
  });

  async function newKid(email: string): Promise<Kid> {
    const parent = await findOrCreateParent(db, { email, displayName: 'P' });
    await recordConsent(db, parent.id);
    return (await addKid(db, parent.id, { name: 'Ari', age: 9 })).kid!;
  }

  it('shows the owners an admin alert until reviewed, and sends nothing outside', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    const kid = await newKid('wellbeing-parent@example.test');
    const game = await createGame(db, kid);
    const [conversation] = await db
      .select()
      .from(conversations)
      .where(and(eq(conversations.gameId, game.id), eq(conversations.phase, 'design')));
    const before: PixelState = (conversation?.state as PixelState) ?? startConversation(kid.age);
    const after: PixelState = {
      ...before,
      safetyEvents: [
        ...before.safetyEvents,
        { turn: 1, kind: 'flag', detail: 'wellbeing: kid said they are scared at home' },
      ],
    };
    const was = (await unreviewedWellbeingFlags(db)).count;
    await saveDesign(db, kid, game, conversation!.id, before, after);
    expect(log).toHaveBeenCalledWith(expect.stringMatching(/^\[wellbeing\] 1 new flag/));
    expect(JSON.stringify(log.mock.calls)).not.toContain('scared');
    log.mockRestore();
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();

    // The admin alert: the flag is waiting, and the Wellbeing filter shows it.
    const waiting = await unreviewedWellbeingFlags(db);
    expect(waiting.count).toBe(was + 1);
    expect(waiting.oldest).toBeInstanceOf(Date);
    const rows = await safetyQueue(db, { kind: 'flag' });
    const row = rows.find((r) => r.event.gameId === game.id)!;
    expect(row.event.kind).toBe('flag');

    // Reviewing it clears the admin alert.
    expect(await markReviewed(db, row.event.id)).toBe(true);
    expect((await unreviewedWellbeingFlags(db)).count).toBe(was);
    expect((await db.select().from(safetyEvents)).filter((e) => e.gameId === game.id)).toHaveLength(
      1,
    );
  });
});
