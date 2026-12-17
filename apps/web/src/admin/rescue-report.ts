/**
 * The rescue in the kid-test report (roadmap B5): how often launches needed the rescue, which
 * step saved them (a simpler version of the failing part, or the kind's reference game dressed
 * in the kid's hero and world), and what the background builds of the full idea cost and how
 * often they finished the full game. Read from the builds table as it is (`rescue` and
 * `background`); nothing new is stored.
 */
import { REPLACED_BY_KID, type BuildRescue } from '@/builds/builder';

/** The fields of a build row the rescue report reads. */
export interface RescueBuild {
  gameId: string;
  kind: 'sneak-peek' | 'launch' | 'edit';
  status: 'queued' | 'running' | 'passed' | 'failed';
  rescue: BuildRescue | null;
  background: boolean;
  attempts: number;
  costUsd: number;
  error: string | null;
}

const usd = (n: number) => `$${n.toFixed(2)}`;
const pct = (n: number, of: number) => (of ? `${Math.round((100 * n) / of)}%` : '-');
const sum = (xs: number[]) => xs.reduce((n, x) => n + x, 0);
const median = (xs: number[]) => {
  if (xs.length === 0) return null;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)]!;
};
const cell = (s: string) => s.replace(/\|/g, '/').replace(/\s+/g, ' ').trim();

export interface RescueNumbers {
  /** Launches that finished (passed or failed). */
  launches: number;
  /** Passed with the full idea, no rescue. */
  fullIdea: number;
  simpler: number;
  template: number;
  /** Failed even after the rescue (should be none: the rescue is there so this never happens). */
  failed: number;
  /** Rescued launches whose game got a background build (in the builds given). */
  rescuedWithBackground: number;
  background: {
    started: number;
    /** Passed: the kid got the full game. */
    finished: number;
    /** Tried and failed: the simpler version stayed. */
    failed: number;
    /** Never ran: the kid's own change came first. */
    replaced: number;
    /** Still queued or running. */
    waiting: number;
    costUsd: number;
    attempts: number;
  };
  /** The QA failures rescued launches kept failing with, most common first. */
  failedWith: { message: string; count: number }[];
}

/** The numbers, from the builds asked for in the report's window. */
export function rescueNumbers(rows: RescueBuild[]): RescueNumbers {
  const launches = rows.filter(
    (b) => b.kind === 'launch' && !b.background && (b.status === 'passed' || b.status === 'failed'),
  );
  const passed = launches.filter((b) => b.status === 'passed');
  const rescued = passed.filter((b) => b.rescue);
  const bg = rows.filter((b) => b.background);
  const ran = bg.filter((b) => b.error !== REPLACED_BY_KID);
  const withBackground = new Set(bg.map((b) => b.gameId));
  const failedWith = new Map<string, number>();
  for (const b of rescued)
    for (const message of new Set(b.rescue!.failedWith.map((m) => m.slice(0, 160))))
      failedWith.set(message, (failedWith.get(message) ?? 0) + 1);
  return {
    launches: launches.length,
    fullIdea: passed.length - rescued.length,
    simpler: rescued.filter((b) => b.rescue!.how === 'simpler').length,
    template: rescued.filter((b) => b.rescue!.how === 'template').length,
    failed: launches.length - passed.length,
    rescuedWithBackground: rescued.filter((b) => withBackground.has(b.gameId)).length,
    background: {
      started: bg.length,
      finished: bg.filter((b) => b.status === 'passed').length,
      failed: ran.filter((b) => b.status === 'failed').length,
      replaced: bg.length - ran.length,
      waiting: bg.filter((b) => b.status === 'queued' || b.status === 'running').length,
      costUsd: sum(bg.map((b) => b.costUsd)),
      attempts: sum(ran.map((b) => b.attempts)),
    },
    failedWith: [...failedWith]
      .map(([message, count]) => ({ message, count }))
      .sort((a, b) => b.count - a.count || a.message.localeCompare(b.message)),
  };
}

/**
 * The summary line and the report section. `titleOf` names a game (anonymized) for the list
 * of rescued launches; `anon` removes kids' names from the coder's words.
 */
export function rescueReport(
  rows: RescueBuild[],
  titleOf: (gameId: string) => string,
  anon: (text: string) => string = (text) => text,
): { summary: string; section: string[] } {
  const n = rescueNumbers(rows);
  const bg = n.background;
  if (n.launches === 0 && bg.started === 0)
    return { summary: '- Rescue: no launches finished yet', section: [] };
  const rescued = n.simpler + n.template;
  const tried = bg.finished + bg.failed;
  const summary = `- Rescue: ${rescued} of ${n.launches} launches needed it (${n.simpler} simpler, ${n.template} template), ${n.failed} failed anyway; background builds finished the full game ${bg.finished} of ${tried} times for ${usd(bg.costUsd)}`;

  const launches = rows.filter(
    (b) => b.kind === 'launch' && !b.background && (b.status === 'passed' || b.status === 'failed'),
  );
  const costOf = (pick: (b: RescueBuild) => boolean) => {
    const costs = launches.filter(pick).map((b) => b.costUsd);
    const m = median(costs);
    return m === null ? '-' : usd(m);
  };
  const outcome = (label: string, count: number, pick: (b: RescueBuild) => boolean) =>
    `| ${label} | ${count} | ${pct(count, n.launches)} | ${costOf(pick)} |`;
  const backgroundOf = new Map(rows.filter((b) => b.background).map((b) => [b.gameId, b] as const));
  const backgroundResult = (gameId: string) => {
    const b = backgroundOf.get(gameId);
    if (!b) return 'none (caps, or started before this report)';
    if (b.error === REPLACED_BY_KID) return "replaced by the kid's change";
    if (b.status === 'passed') return `full game, ${b.attempts} attempts, ${usd(b.costUsd)}`;
    if (b.status === 'failed')
      return `kept the simpler version, ${b.attempts} attempts, ${usd(b.costUsd)}`;
    return b.status;
  };
  const rescuedRows = launches.filter((b) => b.status === 'passed' && b.rescue);

  return {
    summary,
    section: [
      '## Rescue',
      '',
      "Launches that kept failing QA get 2 attempts that make the failing part simpler, then the kind's reference game in the kid's hero and world (the template). A rescued game's full idea is then tried once more in the background, within the caps.",
      '',
      '| Launch | Launches | Share | Median cost |',
      '| ------ | -------: | ----: | ----------: |',
      outcome('Full idea, no rescue', n.fullIdea, (b) => b.status === 'passed' && !b.rescue),
      outcome('Rescued: simpler', n.simpler, (b) => b.rescue?.how === 'simpler'),
      outcome('Rescued: template', n.template, (b) => b.rescue?.how === 'template'),
      outcome('Failed anyway', n.failed, (b) => b.status === 'failed'),
      '',
      `**Background builds of the full idea:** ${bg.started} started (${n.rescuedWithBackground} of ${rescued} rescued launches here got one); ${bg.finished} finished the full game, ${bg.failed} kept the simpler version, ${bg.replaced} replaced by the kid's own change, ${bg.waiting} still going. Cost ${usd(bg.costUsd)}${bg.finished ? ` (${usd(bg.costUsd / bg.finished)} per full game)` : ''}, ${tried ? (bg.attempts / tried).toFixed(1) : '-'} attempts on average.`,
      '',
      ...(rescuedRows.length
        ? [
            '| Game | Rescued by | What was made simpler | Background build |',
            '| ---- | ---------- | --------------------- | ---------------- |',
            ...rescuedRows.map(
              (b) =>
                `| ${cell(titleOf(b.gameId))} | ${b.rescue!.how} | ${cell(anon(b.rescue!.note))} | ${backgroundResult(b.gameId)} |`,
            ),
            '',
          ]
        : []),
      ...(n.failedWith.length
        ? [
            'What the full ideas kept failing with (rescued launches; several games with the same failure point at the builder):',
            '',
            ...n.failedWith.slice(0, 8).map((f) => `- ${f.count}x ${cell(anon(f.message))}`),
            '',
          ]
        : []),
    ],
  };
}
