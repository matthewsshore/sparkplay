import { and, eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { startConversation, type PixelState } from '@sparkplay/pixel';
import { openDb, type Db } from '@/db/client';
import { conversations, safetyEvents } from '@/db/schema';
import { addKid, findOrCreateParent, recordConsent, type Kid } from '@/family/family';
import { markReviewed, safetyQueue } from '@/admin/admin';
import { createGame, saveDesign } from '@/kid/games';
import {
  alertWellbeing,
  httpEmailSender,
  settleWellbeingAlerts,
  unreviewedWellbeingFlags,
  wellbeingEmail,
  wellbeingEmailSettings,
  type AlertEmail,
} from './wellbeing-alerts';

const quiet = { log: () => {}, error: () => {} };
const flag = { kind: 'flag' };
const on = {
  SPARKPLAY_WELLBEING_EMAIL: 'on',
  SPARKPLAY_WELLBEING_EMAIL_TO: 'safety@example.test',
  SPARKPLAY_WELLBEING_EMAIL_URL: 'https://email.example.test/send',
  SPARKPLAY_WELLBEING_EMAIL_FROM: 'alerts@example.test',
};

describe('the wellbeing email setting', () => {
  it('is off by default and only on when set to on', () => {
    expect(wellbeingEmailSettings({}).on).toBe(false);
    expect(wellbeingEmailSettings({ SPARKPLAY_WELLBEING_EMAIL: '1' }).on).toBe(false);
    expect(wellbeingEmailSettings({ SPARKPLAY_WELLBEING_EMAIL: ' ON ' }).on).toBe(true);
  });

  it('reads recipients from the setting, dropping anything that is not an address', () => {
    expect(
      wellbeingEmailSettings({ SPARKPLAY_WELLBEING_EMAIL_TO: 'a@x.test, nope , b@x.test,' }).to,
    ).toEqual(['a@x.test', 'b@x.test']);
  });
});

describe('alertWellbeing', () => {
  it('does nothing for events that are not wellbeing flags', async () => {
    const send = vi.fn();
    const events = [{ kind: 'redirect' }, { kind: 'personal-info' }];
    expect(await alertWellbeing(events, { kidAge: 8 }, { env: on, send, log: quiet })).toBe('none');
    expect(send).not.toHaveBeenCalled();
  });

  it('only logs (the admin alert) while the email is off', async () => {
    const send = vi.fn();
    const log = { log: vi.fn(), error: vi.fn() };
    expect(await alertWellbeing([flag], { kidAge: 8 }, { env: {}, send, log })).toBe('admin-only');
    expect(send).not.toHaveBeenCalled();
    expect(log.log.mock.calls[0]![0]).toMatch(/^\[wellbeing\] 1 new flag/);
  });

  it('emails the trust-and-safety recipients, with no details about the child', async () => {
    const sent: AlertEmail[] = [];
    const outcome = await alertWellbeing(
      [flag, { kind: 'redirect' }, flag],
      { kidAge: 9 },
      {
        env: on,
        send: (e) => {
          sent.push(e);
          return Promise.resolve();
        },
        log: quiet,
      },
    );
    expect(outcome).toBe('emailed');
    expect(sent).toHaveLength(1);
    expect(sent[0]!.to).toEqual(['safety@example.test']);
    expect(sent[0]!.from).toBe('alerts@example.test');
    expect(sent[0]!.subject).toBe('Sparkplay: 2 wellbeing flags need a person now');
    expect(sent[0]!.text).toContain('/admin/safety?kind=flag');
  });

  it('says so when on but not set up, and never throws when sending fails', async () => {
    const log = { log: vi.fn(), error: vi.fn() };
    const missing = { SPARKPLAY_WELLBEING_EMAIL: 'on' };
    expect(await alertWellbeing([flag], { kidAge: 8 }, { env: missing, log })).toBe(
      'email-not-set-up',
    );
    expect(log.error).toHaveBeenCalled();
    const failing = () => Promise.reject(new Error('down'));
    expect(
      await alertWellbeing([flag], { kidAge: 8 }, { env: on, send: failing, log: quiet }),
    ).toBe('email-failed');
  });

  it('the email text is the same whatever the kid said', () => {
    const one = wellbeingEmail(1, 7);
    expect(one.subject).toBe('Sparkplay: A wellbeing flag needs a person now');
    expect(one.text).toContain('age 7');
    expect(one.text).toMatch(/parent has not been told/);
  });
});

describe('httpEmailSender', () => {
  it('posts the email as JSON with the bearer token', async () => {
    const fetchImpl = vi.fn(() => Promise.resolve(new Response('{}', { status: 200 })));
    const send = httpEmailSender('https://email.example.test/send', 'tok', fetchImpl);
    await send({ to: ['a@x.test'], subject: 's', text: 't' });
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://email.example.test/send');
    expect(init.method).toBe('POST');
    expect((init.headers as Record<string, string>).authorization).toBe('Bearer tok');
    expect(JSON.parse(init.body as string)).toEqual({ to: ['a@x.test'], subject: 's', text: 't' });
  });

  it('fails on an error answer', async () => {
    const fetchImpl = vi.fn(() => Promise.resolve(new Response('no', { status: 500 })));
    await expect(
      httpEmailSender('https://e.test', undefined, fetchImpl)({ to: [], subject: '', text: '' }),
    ).rejects.toThrow(/500/);
  });
});

describe('a wellbeing flag in a conversation', () => {
  let db: Db;
  // PGlite starts a WebAssembly Postgres: slow when several test files start at once.
  beforeAll(async () => {
    db = await openDb();
  }, 60_000);
  afterAll(async () => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    await db.$client.close();
  });

  async function newKid(email: string): Promise<Kid> {
    const parent = await findOrCreateParent(db, { email, displayName: 'P' });
    await recordConsent(db, parent.id);
    return (await addKid(db, parent.id, { name: 'Ari', age: 9 })).kid!;
  }

  it('alerts the owners at once (admin alert and email), never the parent', async () => {
    for (const [k, v] of Object.entries(on)) vi.stubEnv(k, v);
    const fetchMock = vi.fn(() => Promise.resolve(new Response('{}', { status: 200 })));
    vi.stubGlobal('fetch', fetchMock);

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
    expect(await settleWellbeingAlerts()).toEqual(['emailed']);

    // The admin alert: the flag is waiting, and the Wellbeing filter shows it.
    const waiting = await unreviewedWellbeingFlags(db);
    expect(waiting.count).toBe(was + 1);
    expect(waiting.oldest).toBeInstanceOf(Date);
    const rows = await safetyQueue(db, { kind: 'flag' });
    const row = rows.find((r) => r.event.gameId === game.id)!;
    expect(row.event.kind).toBe('flag');

    // The email went to the trust-and-safety setting only, and says nothing about the child.
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const body = (fetchMock.mock.calls[0] as unknown as [string, RequestInit])[1].body as string;
    expect((JSON.parse(body) as AlertEmail).to).toEqual(['safety@example.test']);
    expect(body).not.toContain('wellbeing-parent@example.test');
    expect(body).not.toContain('scared');
    expect(body).not.toContain('Ari');

    // Reviewing it clears the admin alert.
    expect(await markReviewed(db, row.event.id)).toBe(true);
    expect((await unreviewedWellbeingFlags(db)).count).toBe(was);
    expect((await db.select().from(safetyEvents)).filter((e) => e.gameId === game.id)).toHaveLength(
      1,
    );
  });
});
