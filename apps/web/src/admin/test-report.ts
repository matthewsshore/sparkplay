/**
 * The kid-test report: everything that happened since a time, kid by kid and game by game, as
 * one Markdown file to read after a test (or send to whoever is fixing things). Kids appear as
 * "Kid 1 (age 8)": their names are replaced everywhere, so the file can be shared. Chat text
 * is stored already cleaned of personal information.
 */
import { and, asc, gte, inArray, or } from 'drizzle-orm';
import { activityEvents, builds, conversations, games, kids, safetyEvents } from '@/db/schema';
import type { Db } from '@/db/client';
import { playSignalsReport } from '@/activity/play-signals';
import { speedReport } from '@/perf/speed';
import { rescueReport } from './rescue-report';
import { pacificDay, pacificTime } from './time';

type Row<T extends { $inferSelect: unknown }> = T['$inferSelect'];

/** Pacific time, wherever the report is made (the server runs on UTC). */
const time = (d: Date | null | undefined) => pacificTime(d);
const when = (d: Date) => `${pacificDay(d)} ${time(d)} PT`;
const seconds = (from: Date | null | undefined, to: Date | null | undefined) =>
  from && to ? Math.round((to.getTime() - from.getTime()) / 1000) : null;
const mmss = (s: number | null) =>
  s === null ? '-' : `${Math.floor(s / 60)}:${str(s % 60).padStart(2, '0')}`;
const usd = (n: number) => `$${n.toFixed(2)}`;
const median = (xs: number[]) => {
  if (xs.length === 0) return null;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)]!;
};

/** A stored value as text (values come from JSON, so objects are shown as JSON). */
const str = (v: unknown): string =>
  typeof v === 'string'
    ? v
    : typeof v === 'number' || typeof v === 'boolean'
      ? `${v}`
      : (JSON.stringify(v) ?? '');

/** Text for a Markdown table cell. */
const cell = (text: string) => text.replace(/\|/g, '/').replace(/\s+/g, ' ');

interface Message {
  from: 'kid' | 'pixel';
  text: string;
}

/** QA's reasons a build failed, shortest first. */
function qaReasons(report: unknown): string[] {
  const failures = (report as { failures?: { message?: string; severity?: string }[] } | null)
    ?.failures;
  if (!Array.isArray(failures)) return [];
  return failures
    .filter((f) => f.severity !== 'minor' && typeof f.message === 'string')
    .map((f) => f.message!.slice(0, 220))
    .slice(0, 3);
}

/** The looks judge's bar (the build loop's `LOOKS_BAR`): below it a launch gets a looks attempt. */
export const LOOKS_BAR = 7;

/** A launch's looks score as shown: "5 → 7" when its looks attempt changed it. */
function looksCell(looks: Row<typeof builds>['looks']): string {
  if (looks?.looks === undefined) return '-';
  return looks.looksBefore !== undefined && looks.looksBefore !== looks.looks
    ? `${looks.looksBefore} → ${looks.looks}`
    : `${looks.looks}`;
}

/** How close a launch is to its world's picture, with the judge's reason. */
function matchCell(looks: Row<typeof builds>['looks']): string {
  if (looks?.pictureMatch === undefined) return '-';
  return `${looks.pictureMatch}${looks.pictureMatchWhy ? `: ${looks.pictureMatchWhy.slice(0, 160)}` : ''}`;
}

/** The summary line on how the launches looked. */
export function looksSummary(rows: readonly Pick<Row<typeof builds>, 'looks'>[]): string {
  const looks = rows.flatMap((b) => (b.looks?.looks === undefined ? [] : [b.looks.looks]));
  const matches = rows.flatMap((b) =>
    b.looks?.pictureMatch === undefined ? [] : [b.looks.pictureMatch],
  );
  if (looks.length === 0) return '- Looks of launches: none scored';
  return `- Looks of launches (0-10): median ${median(looks)}, ${looks.filter((x) => x >= LOOKS_BAR).length} of ${looks.length} at ${LOOKS_BAR} or more; picture match: ${matches.length ? `median ${median(matches)} over ${matches.length} in a world with a picture` : 'none scored'}`;
}

/** Below this many frames a second a game feels choppy to a kid. */
export const SMOOTH_FPS = 30;

export async function testReport(db: Db, since: Date, now = new Date()): Promise<string> {
  // Games touched since `since`: made, built, played or talked about.
  const recentBuilds = await db
    .select({ gameId: builds.gameId })
    .from(builds)
    .where(gte(builds.createdAt, since));
  const recentActivity = await db
    .select({ gameId: activityEvents.gameId, kidId: activityEvents.kidId })
    .from(activityEvents)
    .where(gte(activityEvents.createdAt, since));
  const touched = [
    ...new Set(
      [...recentBuilds, ...recentActivity]
        .map((r) => r.gameId)
        .filter((g): g is string => g !== null),
    ),
  ];
  const gameRows = await db
    .select()
    .from(games)
    .where(
      touched.length
        ? or(gte(games.createdAt, since), inArray(games.id, touched))
        : gte(games.createdAt, since),
    )
    .orderBy(asc(games.createdAt));
  const gameIds = gameRows.map((g) => g.id);
  const kidIds = [
    ...new Set([
      ...gameRows.map((g) => g.kidId),
      ...recentActivity.map((r) => r.kidId).filter((k): k is string => k !== null),
    ]),
  ];
  const [kidRows, buildRows, convoRows, activity, safety] = await Promise.all([
    kidIds.length ? db.select().from(kids).where(inArray(kids.id, kidIds)) : [],
    gameIds.length
      ? db
          .select()
          .from(builds)
          .where(inArray(builds.gameId, gameIds))
          .orderBy(asc(builds.createdAt))
      : [],
    gameIds.length
      ? db.select().from(conversations).where(inArray(conversations.gameId, gameIds))
      : [],
    db
      .select()
      .from(activityEvents)
      .where(gte(activityEvents.createdAt, since))
      .orderBy(asc(activityEvents.createdAt)),
    kidIds.length
      ? db
          .select()
          .from(safetyEvents)
          .where(and(inArray(safetyEvents.kidId, kidIds), gte(safetyEvents.createdAt, since)))
      : [],
  ]);

  // Kids in the order they first did something; names replaced everywhere.
  const order = kidIds
    .map((id) => kidRows.find((k) => k.id === id))
    .filter((k): k is Row<typeof kids> => k !== undefined);
  const label = new Map(order.map((k, i) => [k.id, `Kid ${i + 1} (age ${k.age})`]));
  const names = order
    .map((k, i) => [k.name, `Kid ${i + 1}`] as const)
    .filter(([name]) => name.trim().length >= 2);
  const anon = (text: string) =>
    names.reduce(
      (t, [name, as]) =>
        t.replace(new RegExp(`\\b${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'gi'), as),
      text,
    );

  const finished = buildRows.filter((b) => b.status === 'passed' || b.status === 'failed');
  const waits = finished
    .map((b) => seconds(b.createdAt, b.finishedAt))
    .filter((s): s is number => s !== null);
  const plays = activity.filter((a) => a.kind === 'play-end');
  // The last frame report of each game screen (the longest measured).
  const frameReports = activity.filter((a) => a.kind === 'play-frames');
  const fpsOf = (a: (typeof activity)[number]) => Number(a.data.fps) || 0;
  const voice = activity.filter((a) => a.kind === 'voice');
  const heard = voice.filter((v) => v.data.result === 'heard').length;
  const errors = activity.filter((a) => a.kind === 'game-error' || a.kind === 'app-error');
  const cost =
    buildRows.filter((b) => b.createdAt >= since).reduce((n, b) => n + b.costUsd, 0) +
    convoRows.reduce((n, c) => n + c.costUsd, 0);
  const count = (kind: string, status?: string) =>
    buildRows.filter(
      (b) => b.kind === kind && b.createdAt >= since && (!status || b.status === status),
    ).length;

  const speed = speedReport(activity);
  const signals = playSignalsReport(activity, (id) => {
    const game = gameRows.find((g) => g.id === id);
    return game ? `"${anon(game.title)}"` : 'a game from before';
  });
  const rescue = rescueReport(
    buildRows.filter((b) => b.createdAt >= since),
    (id) => {
      const game = gameRows.find((g) => g.id === id);
      return game ? `"${anon(game.title)}"` : 'a game from before';
    },
    anon,
  );
  const out: string[] = [
    `# Sparkplay kid-test report`,
    '',
    `From ${when(since)} to ${when(now)}. Kids are numbered; names are removed.`,
    '',
    '## Summary',
    '',
    `- Kids: ${order.length}; games: ${gameRows.length}`,
    `- Sneak peeks: ${count('sneak-peek', 'passed')} of ${count('sneak-peek')} built; launches: ${count('launch', 'passed')} of ${count('launch')}; changes: ${count('edit', 'passed')} of ${count('edit')}`,
    rescue.summary,
    looksSummary(buildRows.filter((b) => b.createdAt >= since && b.status === 'passed')),
    `- Wait for a build (asked to done): median ${mmss(median(waits))}, longest ${mmss(waits.length ? Math.max(...waits) : null)}`,
    `- Game runs finished: ${plays.length} (${plays.filter((p) => p.data.result === 'won').length} won, ${plays.filter((p) => p.data.result === 'lost').length} lost)`,
    `- Frame rate on the kids' devices: ${frameReports.length ? `median ${Math.round(median(frameReports.map(fpsOf)) ?? 0)} frames a second, ${frameReports.filter((f) => fpsOf(f) < SMOOTH_FPS).length} of ${frameReports.length} reports under ${SMOOTH_FPS}` : 'no reports yet'}`,
    speed.summary,
    signals.summary,
    `- Voice: ${voice.length} tries, ${heard} turned into words`,
    `- Errors: ${errors.filter((e) => e.kind === 'game-error').length} in games, ${errors.filter((e) => e.kind === 'app-error').length} in the app`,
    `- Safety events: ${safety.length}`,
    `- AI cost: ${usd(cost)}`,
    '',
    ...rescue.section,
    ...speed.section,
    ...signals.section,
  ];

  for (const kid of order) {
    out.push(`## ${label.get(kid.id)}`, '');
    const theirGames = gameRows.filter((g) => g.kidId === kid.id);
    if (theirGames.length === 0) out.push('No games.', '');
    for (const game of theirGames) {
      out.push(`### "${anon(game.title)}" (${game.status}), started ${time(game.createdAt)}`, '');
      for (const convo of convoRows.filter((c) => c.gameId === game.id)) {
        const messages = ((convo.state as { messages?: Message[] }).messages ?? []).slice(0, 60);
        out.push(
          `**Chat with Pixel** (${convo.phase === 'edit' ? 'changes after launch' : 'designing'}, ${messages.filter((m) => m.from === 'kid').length} kid messages, ${usd(convo.costUsd)}):`,
          '',
          ...messages.map(
            (m) => `- ${m.from === 'kid' ? 'Kid' : 'Pixel'}: ${anon(m.text).replace(/\s+/g, ' ')}`,
          ),
          '',
        );
      }
      const theirBuilds = buildRows.filter((b) => b.gameId === game.id);
      if (theirBuilds.length) {
        out.push(
          '**Builds:**',
          '',
          '| Asked | Kind | Waited | Result | Tries | Cost | Looks | Picture match | Why it failed |',
          '| ----- | ---- | ------ | ------ | ----- | ---- | ----- | ------------- | ------------- |',
          ...theirBuilds.map((b) => {
            const why =
              b.status === 'failed'
                ? [b.error, ...qaReasons(b.qaReport)].filter(Boolean).join(' / ')
                : '';
            return `| ${time(b.createdAt)} | ${b.kind}${b.request ? `: "${anon(b.request)}"` : ''} | ${mmss(seconds(b.createdAt, b.finishedAt))} | ${b.status} | ${b.attempts} | ${usd(b.costUsd)} | ${looksCell(b.looks)} | ${cell(matchCell(b.looks))} | ${cell(why)} |`;
          }),
          '',
        );
      }
      const events = activity.filter((a) => a.gameId === game.id);
      const runs = events.filter((a) => a.kind === 'play-end');
      const starts = events.filter((a) => a.kind === 'play-start');
      if (starts.length) {
        const played = runs.reduce((n, r) => n + (Number(r.data.seconds) || 0), 0);
        const best = Math.max(0, ...runs.map((r) => Number(r.data.score) || 0));
        const results = runs.map(
          (r) =>
            `${r.data.context === 'sneak-peek' ? 'peek' : 'game'} ${str(r.data.result)}${r.data.reason ? ` (${str(r.data.reason)})` : ''} at level ${str(r.data.level)}/${str(r.data.levels)}, score ${str(r.data.score)}, ${str(r.data.seconds)}s`,
        );
        out.push(
          `**Play:** ${starts.length} runs started, ${runs.length} finished, about ${Math.round(played)}s of play, best score ${best}.`,
          ...results.slice(0, 15).map((r) => `- ${r}`),
          '',
        );
      }
      const frames = events.filter((a) => a.kind === 'play-frames');
      if (frames.length) {
        const latest = frames.at(-1)!;
        out.push(
          `**Frame rate:** ${str(latest.data.fps)} frames a second on average, slowest second ${str(latest.data.slowest)} (over ${str(latest.data.seconds)}s; screen ${str(latest.data.screen)} at ${str(latest.data.ratio)}x, ${str(latest.data.gpu)})${fpsOf(latest) < SMOOTH_FPS ? ' - choppy' : ''}.`,
          '',
        );
      }
      const said = events.filter((a) => a.kind === 'voice');
      if (said.length)
        out.push(
          '**Voice:**',
          '',
          ...said.map(
            (v) =>
              `- ${time(v.createdAt)} ${str(v.data.result)}${v.data.heard ? `: heard "${anon(str(v.data.heard))}"` : ''}${v.data.seconds ? ` (${str(v.data.seconds)}s of talking${v.data.waitMs ? `, ${(Number(v.data.waitMs) / 1000).toFixed(1)}s to write` : ''})` : ''}`,
          ),
          '',
        );
      const gameErrors = events.filter((a) => a.kind === 'game-error');
      if (gameErrors.length)
        out.push(
          '**Errors in the game:**',
          '',
          ...gameErrors.map(
            (e) =>
              `- ${time(e.createdAt)} ${str(e.data.message)} (${str(e.data.context)}, scene ${str(e.data.sceneId)}, step ${str(e.data.step)}, seed ${str(e.data.seed)}${e.data.script ? `, script ${str(e.data.script)}` : ''})`,
          ),
          '',
        );
    }
    const kidVoice = activity.filter((a) => a.kidId === kid.id && a.kind === 'voice' && !a.gameId);
    const kidErrors = activity.filter((a) => a.kidId === kid.id && a.kind === 'app-error');
    const kidSafety = safety.filter((s) => s.kidId === kid.id);
    if (kidVoice.length)
      out.push(
        '**Voice (not tied to a game):**',
        '',
        ...kidVoice.map((v) => `- ${str(v.data.result)}`),
        '',
      );
    if (kidErrors.length)
      out.push(
        '**Errors in the app:**',
        '',
        ...kidErrors.map(
          (e) => `- ${time(e.createdAt)} ${str(e.data.path)}: ${str(e.data.message)}`,
        ),
        '',
      );
    if (kidSafety.length)
      out.push(
        '**Safety events:**',
        '',
        ...kidSafety.map((s) => `- ${time(s.createdAt)} ${s.kind}: ${anon(s.detail)}`),
        '',
      );
  }
  const orphanErrors = activity.filter((a) => a.kind === 'app-error' && !a.kidId);
  if (orphanErrors.length)
    out.push(
      '## Errors with no kid signed in',
      '',
      ...orphanErrors.map(
        (e) => `- ${time(e.createdAt)} ${str(e.data.path)}: ${str(e.data.message)}`,
      ),
      '',
    );
  return `${out.join('\n')}\n`;
}
