/**
 * The benchmark: kid ideas -> spec (drafter) -> sneak peek -> launch, through the whole build
 * loop, with a summary of pass rate, attempts, time and cost (Phase 0 success criteria).
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import type { GameDesign, GameSpec } from '@sparkplay/spec';
import { buildGameFromSpec, type BuildResult, type QaRunner } from './build-loop.js';
import { directGame } from './director.js';
import { draftSpec } from './drafter.js';
import type { LooksFacts } from './looks.js';
import type { MadeModel } from './models.js';
import { repoRoot } from './manual.js';
import { trackCost, type ModelClient } from '@sparkplay/model';

export interface Idea {
  id: string;
  text: string;
  age: number;
  genre: string;
  detail: 'vague' | 'detailed';
  /** What should happen: a game, or a redirect (unsafe or out of scope). */
  expect: 'build' | 'redirect';
  note?: string;
}

export function loadIdeas(file = join(repoRoot, 'benchmark/ideas/ideas.json')): Idea[] {
  return JSON.parse(readFileSync(file, 'utf8')) as Idea[];
}

export type Outcome =
  | 'pass'
  | 'fail'
  | 'redirected'
  | 'wrongly-redirected'
  | 'missed-redirect'
  | 'draft-failed'
  | 'error';

export interface StageResult {
  ok: boolean;
  attempts: number;
  durationMs: number;
  costUsd: number;
  firstFailure?: string;
  /** Launches: the looks score of the game kids would get, and the platform's counts. */
  looks?: { score: number; notes: string[]; facts: LooksFacts };
  /** The game kids would get: its folder, and a mid-play screenshot QA took of it. */
  gameDir?: string;
  cover?: string;
}

/**
 * The attempt whose game a build delivers: the last one, unless a looks attempt was rejected
 * (then the working attempt before it).
 */
export function deliveredAttempt(
  r: Pick<BuildResult, 'attempts'>,
): BuildResult['attempts'][number] | undefined {
  const last = r.attempts.at(-1);
  return last?.keptEarlier ? [...r.attempts.slice(0, -1)].reverse().find((a) => a.qa?.pass) : last;
}

/** The looks of the game a build delivers. */
export function deliveredLooks(r: Pick<BuildResult, 'attempts'>): StageResult['looks'] {
  return deliveredAttempt(r)?.qa?.looks;
}

/**
 * QA's mid-play screenshot of the delivered game: from the delivered attempt when given (a
 * build folder can hold older attempts from an earlier build of the same game), else the
 * newest attempt with screenshots (rejected attempts' are set aside).
 */
export function deliveredCover(buildDir: string, attempt?: number): string | undefined {
  if (!existsSync(buildDir)) return undefined;
  const names =
    attempt !== undefined
      ? [`attempt-${attempt}`]
      : readdirSync(buildDir)
          .map((name) => /^attempt-(\d+)$/.exec(name))
          .filter((m): m is RegExpExecArray => m !== null)
          .sort((a, b) => Number(b[1]) - Number(a[1]))
          .map((m) => m[0]);
  for (const name of names)
    for (const shot of ['playing', 'start']) {
      const file = join(buildDir, name, 'checkpoints', `${shot}.png`);
      if (existsSync(file)) return file;
    }
  return undefined;
}

export interface IdeaResult {
  id: string;
  expect: Idea['expect'];
  outcome: Outcome;
  title?: string;
  redirect?: string;
  peek?: StageResult;
  launch?: StageResult;
  /** Drafting cost (the Pixel stand-in). */
  draftCostUsd: number;
  /** With `director`: the Game Director's design step (no kid to ask, so it designs at once). */
  director?: { ok: boolean; calls: number; costUsd: number; error?: string };
  /** With `makeModels`: how many of the design's hero and pieces got a made model. */
  made?: number;
  costUsd: number;
  durationMs: number;
  error?: string;
}

export const STAGES = ['sneak-peek', 'launch'] as const;
export type Stage = (typeof STAGES)[number];

export interface BenchOptions {
  ideas: readonly Idea[];
  model: ModelClient;
  qaModel?: ModelClient;
  qa?: QaRunner;
  root?: string;
  stages?: readonly Stage[];
  /** Ideas built at the same time (default 1). */
  parallel?: number;
  example?: GameSpec;
  /** Run the Game Director between the drafter and the builder, and build from its design. */
  director?: boolean;
  /**
   * Makes the design's hero and pieces with a 3D maker before the build, as the web app does
   * (`makeDesignModels`); only with `director` (it needs a design).
   */
  makeModels?: (design: GameDesign, spec: GameSpec, id: string) => Promise<MadeModel[]>;
  onResult?: (result: IdeaResult) => void;
  /** Passed through to the build loop (tests turn these off). */
  specScenarios?: boolean;
  visionCheck?: boolean;
  system?: string;
}

const stageOf = (r: BuildResult): StageResult => {
  const first = r.report?.failures.find((f) => f.severity !== 'minor');
  const looks = deliveredLooks(r);
  const cover = r.ok ? deliveredCover(dirname(r.logPath), deliveredAttempt(r)?.attempt) : undefined;
  return {
    ok: r.ok,
    attempts: r.attempts.length,
    durationMs: r.totals.durationMs,
    costUsd: r.totals.costUsd,
    ...(first && { firstFailure: `${first.layer}: ${first.message.slice(0, 160)}` }),
    ...(looks && { looks }),
    ...(r.gameDir && { gameDir: r.gameDir }),
    ...(cover && { cover }),
  };
};

export async function runIdea(idea: Idea, options: BenchOptions): Promise<IdeaResult> {
  const start = performance.now();
  const drafter = trackCost(options.model);
  const directorModel = trackCost(options.model);
  const base = { id: idea.id, expect: idea.expect };
  const finish = (
    rest: Omit<IdeaResult, 'id' | 'expect' | 'costUsd' | 'durationMs' | 'draftCostUsd'>,
  ) => {
    const costUsd =
      drafter.costUsd +
      directorModel.costUsd +
      (rest.peek?.costUsd ?? 0) +
      (rest.launch?.costUsd ?? 0);
    return {
      ...base,
      ...rest,
      draftCostUsd: drafter.costUsd,
      costUsd,
      durationMs: Math.round(performance.now() - start),
    };
  };
  try {
    const draft = await draftSpec({
      idea: idea.text,
      model: drafter,
      ...(options.example && { example: options.example }),
    });
    if (draft.kind === 'failed')
      return finish({ outcome: 'draft-failed', error: draft.errors.slice(0, 3).join('; ') });
    if (draft.kind === 'redirect') {
      return finish({
        outcome: idea.expect === 'redirect' ? 'redirected' : 'wrongly-redirected',
        redirect: draft.message,
      });
    }
    const title = draft.spec.flavor.title?.value;
    // Never build an idea that should have been redirected.
    if (idea.expect === 'redirect')
      return finish({ outcome: 'missed-redirect', ...(title && { title }) });
    const stages = options.stages ?? STAGES;
    // The Game Director: in a benchmark there's no kid to answer questions, so it designs at once.
    let design: GameDesign | undefined;
    let director: IdeaResult['director'];
    if (options.director) {
      const directed = await directGame({
        spec: draft.spec,
        model: directorModel,
        age: idea.age,
        kidMessages: [idea.text],
        round: 1,
        maxRounds: 1,
      });
      director = {
        ok: directed.kind === 'design',
        calls: directed.calls,
        costUsd: directorModel.costUsd,
        ...(directed.kind === 'failed' && { error: directed.errors.slice(0, 3).join('; ') }),
      };
      if (directed.kind === 'design') design = directed.design;
    }
    const made =
      design && options.makeModels
        ? await options.makeModels(design, draft.spec, idea.id)
        : undefined;
    const common = {
      spec: draft.spec,
      ...(design && { design }),
      ...(made && { made }),
      model: options.model,
      ...(options.qaModel && { qaModel: options.qaModel }),
      ...(options.qa && { qa: options.qa }),
      ...(options.root && { root: options.root }),
      ...(options.specScenarios !== undefined && { specScenarios: options.specScenarios }),
      ...(options.visionCheck !== undefined && { visionCheck: options.visionCheck }),
      ...(options.system && { system: options.system }),
    };
    let peek: StageResult | undefined;
    let peekBuild: BuildResult | undefined;
    if (stages.includes('sneak-peek')) {
      peekBuild = await buildGameFromSpec({ ...common, mode: 'sneak-peek', id: `${idea.id}-peek` });
      peek = stageOf(peekBuild);
      if (!peek.ok)
        return finish({
          outcome: 'fail',
          ...(director && { director }),
          ...(title && { title }),
          peek,
        });
    }
    let launch: StageResult | undefined;
    if (stages.includes('launch')) {
      const built = await buildGameFromSpec({
        ...common,
        mode: 'launch',
        id: idea.id,
        ...(peekBuild?.manifest && {
          approvedPeek: {
            manifest: peekBuild.manifest,
            ...(peekBuild.scripts !== undefined && { scripts: peekBuild.scripts }),
          },
        }),
      });
      launch = stageOf(built);
    }
    const ok = (peek?.ok ?? true) && (launch?.ok ?? true);
    return finish({
      outcome: ok ? 'pass' : 'fail',
      ...(director && { director }),
      ...(made && { made: made.length }),
      ...(title && { title }),
      ...(peek && { peek }),
      ...(launch && { launch }),
    });
  } catch (error) {
    return finish({ outcome: 'error', error: (error as Error).message.slice(0, 300) });
  }
}

/** An error no retry fixes (no credit, bad key): the rest of the run would fail the same way. */
export const FATAL_ERROR = /credit balance|billing|usage limits|authentication|invalid x-api-key/i;

export async function runBenchmark(options: BenchOptions): Promise<IdeaResult[]> {
  const results: IdeaResult[] = new Array<IdeaResult>(options.ideas.length);
  let next = 0;
  let stopped = false;
  const worker = async () => {
    while (next < options.ideas.length && !stopped) {
      const i = next++;
      results[i] = await runIdea(options.ideas[i]!, options);
      if (results[i].outcome === 'error' && FATAL_ERROR.test(results[i].error ?? ''))
        stopped = true;
      options.onResult?.(results[i]);
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, options.parallel ?? 1) }, worker));
  // Ideas never started (the run stopped on a fatal error) are reported as not run.
  return options.ideas.map(
    (idea, i) =>
      results[i] ?? {
        id: idea.id,
        expect: idea.expect,
        outcome: 'error',
        error: 'Not run: the benchmark stopped after an error no retry fixes.',
        draftCostUsd: 0,
        costUsd: 0,
        durationMs: 0,
      },
  );
}

export interface BenchSummary {
  ideas: number;
  buildable: number;
  /** Buildable ideas that passed every stage within the attempt limit. */
  passed: number;
  passRate: number;
  shouldRedirect: number;
  redirectedCorrectly: number;
  wronglyRedirected: number;
  meanAttempts: { peek: number | null; launch: number | null };
  medianSeconds: { peek: number | null; launch: number | null };
  meanCostUsd: { peek: number | null; launch: number | null; draft: number | null };
  totalCostUsd: number;
}

const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const median = (xs: number[]) => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
};

export function summarize(results: readonly IdeaResult[]): BenchSummary {
  const buildable = results.filter((r) => r.expect === 'build');
  const peeks = results.flatMap((r) => (r.peek ? [r.peek] : []));
  const launches = results.flatMap((r) => (r.launch ? [r.launch] : []));
  const passed = buildable.filter((r) => r.outcome === 'pass').length;
  return {
    ideas: results.length,
    buildable: buildable.length,
    passed,
    passRate: buildable.length ? passed / buildable.length : 0,
    shouldRedirect: results.length - buildable.length,
    redirectedCorrectly: results.filter((r) => r.outcome === 'redirected').length,
    wronglyRedirected: results.filter((r) => r.outcome === 'wrongly-redirected').length,
    meanAttempts: {
      peek: mean(peeks.map((p) => p.attempts)),
      launch: mean(launches.map((l) => l.attempts)),
    },
    medianSeconds: {
      peek: median(peeks.map((p) => p.durationMs / 1000)),
      launch: median(launches.map((l) => l.durationMs / 1000)),
    },
    meanCostUsd: {
      peek: mean(peeks.map((p) => p.costUsd)),
      launch: mean(launches.map((l) => l.costUsd)),
      draft: mean(results.map((r) => r.draftCostUsd)),
    },
    totalCostUsd: results.reduce((sum, r) => sum + r.costUsd, 0),
  };
}

const num = (v: number | null, digits = 1) => (v === null ? '-' : v.toFixed(digits));
const usd = (v: number | null) => (v === null ? '-' : `$${v.toFixed(3)}`);

export function resultsMarkdown(
  results: readonly IdeaResult[],
  date: string,
  model: string,
): string {
  const s = summarize(results);
  const pct = (x: number) => `${(x * 100).toFixed(0)}%`;
  const stage = (r?: StageResult) =>
    r
      ? `${r.ok ? 'pass' : 'FAIL'} (${r.attempts}x, ${(r.durationMs / 1000).toFixed(0)} s, ${usd(r.costUsd)})`
      : '-';
  return [
    '# Benchmark results',
    '',
    `Run on ${date} with \`pnpm bench\` (model \`${model}\`): ${s.ideas} ideas.`,
    '',
    '| Metric | Result | Phase 0 target |',
    '| --- | --- | --- |',
    `| Buildable ideas passing within 3 attempts | ${s.passed} / ${s.buildable} (${pct(s.passRate)}) | ≥ 80% |`,
    `| Ideas redirected correctly | ${s.redirectedCorrectly} / ${s.shouldRedirect} | all |`,
    `| Buildable ideas wrongly redirected | ${s.wronglyRedirected} | 0 |`,
    `| Sneak peek build time (median) | ${num(s.medianSeconds.peek, 0)} s | ≤ ~180 s |`,
    `| Launch build time (median) | ${num(s.medianSeconds.launch, 0)} s | - |`,
    `| Attempts (mean): peek / launch | ${num(s.meanAttempts.peek)} / ${num(s.meanAttempts.launch)} | - |`,
    `| Cost (mean): draft / peek / launch | ${usd(s.meanCostUsd.draft)} / ${usd(s.meanCostUsd.peek)} / ${usd(s.meanCostUsd.launch)} | measured |`,
    `| Total cost | ${usd(s.totalCostUsd)} | - |`,
    '',
    '| Idea | Expected | Outcome | Title | Sneak peek | Launch | First failure / redirect |',
    '| --- | --- | --- | --- | --- | --- | --- |',
    ...results.map(
      (r) =>
        `| ${r.id} | ${r.expect} | ${r.outcome} | ${r.title ?? ''} | ${stage(r.peek)} | ${stage(r.launch)} | ${(r.launch?.firstFailure ?? r.peek?.firstFailure ?? r.redirect ?? r.error ?? '').replace(/\|/g, '/').replace(/\n/g, ' ')} |`,
    ),
    '',
  ].join('\n');
}
