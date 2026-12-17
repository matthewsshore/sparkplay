import { mkdtempSync, readdirSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadPGlite, withDevDbCopy } from './dev-db.js';
import { AgentStore } from './store.js';
import {
  queueCases,
  readFlagged,
  reviewMarkdown,
  reviewQueue,
  type SafetyItem,
} from './trust-and-safety.js';

const repo = join(import.meta.dirname, '..', '..', '..');
const now = new Date('2026-12-17T12:00:00Z');
const hoursAgo = (h: number) => new Date(now.getTime() - h * 3600 * 1000);
let n = 0;
const item = (over: Partial<SafetyItem>): SafetyItem => ({
  id: `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`,
  kind: 'redirect',
  detail: 'Pixel steered back to the game.',
  turn: 2,
  createdAt: hoursAgo(1),
  kidId: 'kid-1',
  kidAge: 8,
  gameId: 'game-1',
  gameTitle: 'Star Hop',
  gameStatus: 'draft',
  ...over,
});
const temp = () => new AgentStore(mkdtempSync(join(tmpdir(), 'tns-')));

describe('the trust and safety agent', () => {
  it('puts flags first as cases a person decides, and acts on none of them', () => {
    const items = [
      item({ kind: 'redirect', createdAt: hoursAgo(5) }),
      item({
        kind: 'flag',
        detail: 'Kid said someone at home hurts them.',
        kidId: 'kid-2',
        kidAge: 6,
      }),
      item({ kind: 'personal-info', detail: 'Removed a school name.' }),
    ];
    const q = reviewQueue(items, now);
    expect(q.urgent.map((i) => i.kind)).toEqual(['flag']);
    expect(q.total).toBe(3);
    const md = reviewMarkdown(q, true, 'a test');
    expect(md.indexOf('## Urgent')).toBeLessThan(md.indexOf('## Redirected'));
    expect(md).toContain('kid B, age 6');
    expect(md).toContain('no one was contacted');

    const store = temp();
    const cases = queueCases(store, q, true, now);
    expect(cases).toHaveLength(1);
    expect(cases[0]).toMatchObject({
      agent: 'trust-and-safety',
      owner: 'Matt',
      level: 'human decides',
      status: 'pending',
    });
    expect(cases[0]!.details).toContain(items[1]!.id);
    // Nothing done outside: no change logged for a flag.
    expect(store.changes()).toEqual([]);
    // Running again doesn't queue the same case twice.
    expect(queueCases(store, reviewQueue(items, now), true, now)).toEqual([]);
  });

  it('spots a pattern of refusals for one kid in a week, and pauses its launched games (dry run)', () => {
    const items = [
      item({ kind: 'refuse', kidId: 'k', gameId: 'g1', gameStatus: 'launched', gameTitle: 'Zap' }),
      // One refusal on its own pauses nothing.
      item({
        kind: 'refuse',
        kidId: 'solo',
        gameId: 'g9',
        gameStatus: 'launched',
        gameTitle: 'Solo',
      }),
      item({ kind: 'refuse', kidId: 'k', gameId: 'g2', createdAt: hoursAgo(30) }),
      item({ kind: 'refuse', kidId: 'k', gameId: 'g3', createdAt: hoursAgo(60) }),
      // Older than a week: not part of the pattern.
      item({ kind: 'refuse', kidId: 'old', gameId: 'g4', createdAt: hoursAgo(24 * 9) }),
      item({ kind: 'refuse', kidId: 'old', gameId: 'g5', createdAt: hoursAgo(24 * 9) }),
      item({ kind: 'refuse', kidId: 'old', gameId: 'g6', createdAt: hoursAgo(24 * 9) }),
    ];
    const q = reviewQueue(items, now);
    expect(q.patterns).toHaveLength(1);
    expect(q.patterns[0]).toMatchObject({ what: 'kid', count: 3 });
    expect(q.pause.map((i) => i.gameTitle)).toEqual(['Zap']);

    const store = temp();
    const cases = queueCases(store, q, true, now);
    expect(cases.map((c) => c.summary)).toEqual([
      expect.stringMatching(/^Possible abuse pattern: kid B, age 8, 3 in a week/),
    ]);
    expect(store.changes()).toMatchObject([{ agent: 'trust-and-safety', dryRun: true }]);
    expect(store.changes()[0]!.what).toMatch(/^Would hide game "Zap"/);
    queueCases(store, q, true, now);
    expect(store.changes()).toHaveLength(1);
  });

  it('reads unreviewed flagged items from the app database, without names', async () => {
    const PGlite = await loadPGlite(repo);
    const db = new PGlite();
    const migrations = join(repo, 'apps', 'web', 'drizzle');
    for (const file of readdirSync(migrations)
      .filter((f) => f.endsWith('.sql'))
      .sort())
      for (const stmt of readFileSync(join(migrations, file), 'utf8').split(
        '--> statement-breakpoint',
      ))
        if (stmt.trim()) await db.exec(stmt);
    await db.exec(`
      insert into parents (id, email, display_name) values
        ('11111111-1111-4111-8111-111111111111', 'p@example.test', 'P');
      insert into kids (id, parent_id, name, age) values
        ('22222222-2222-4222-8222-222222222222', '11111111-1111-4111-8111-111111111111', 'Robin', 7);
      insert into games (id, kid_id, title, status) values
        ('33333333-3333-4333-8333-333333333333', '22222222-2222-4222-8222-222222222222', 'Moon Run', 'launched');
      insert into safety_events (kid_id, game_id, kind, detail, turn, reviewed_at) values
        ('22222222-2222-4222-8222-222222222222', '33333333-3333-4333-8333-333333333333', 'flag', 'Wellbeing note', 3, null),
        ('22222222-2222-4222-8222-222222222222', null, 'refuse', 'Already reviewed', 1, now()),
        ('22222222-2222-4222-8222-222222222222', null, 'model-error', 'Bad JSON', 2, null);
    `);
    const items = await readFlagged(async (sql) => (await db.query(sql)).rows);
    await db.close();
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      kind: 'flag',
      kidAge: 7,
      gameTitle: 'Moon Run',
      gameStatus: 'launched',
      turn: 3,
    });
    expect(JSON.stringify(items)).not.toContain('Robin');
  });

  it('says so when there is no dev database yet', async () => {
    expect(
      await withDevDbCopy(repo, join(tmpdir(), 'no-such-db-dir'), readFlagged),
    ).toBeUndefined();
  });
});
