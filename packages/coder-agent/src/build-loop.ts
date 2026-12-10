/**
 * The build loop: spec -> code -> QA -> fix with the QA report -> retry (at most 3 attempts).
 * Every attempt logs its model cost and time and the QA time, and keeps its QA report.
 */
import { existsSync, mkdirSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  judgeSpecMatch,
  loadCheckpoints,
  passes,
  savePromises,
  saveSpecScenarios,
  scenariosStillValid,
  writeScenarios,
  type LooksVerdict,
  type QaReport,
  type Scenario,
} from '@sparkplay/qa';
import type { GameDesign, GameManifest, GameSpec } from '@sparkplay/spec';
import { coderSystemPrompt, generateGame, type CoderResult } from './coder.js';
import { repoRoot } from './manual.js';
import {
  addUsage,
  trackCost,
  emptyUsage,
  type ModelClient,
  type ModelMessage,
  type Usage,
} from '@sparkplay/model';
import { lockedChanges } from './locked.js';
import {
  factNotes,
  looksFacts,
  looksFixRequestText,
  wantsLooksRetry,
  type LooksFacts,
} from './looks.js';
import {
  libraryWords,
  withDesignLook,
  withLandscape,
  withSpecView,
  type MadeModel,
} from './models.js';
import { readyWorldLook, type WorldArt } from './world-look.js';
import { lastAnswer, saveAttemptCode } from './attempt-code.js';
import { prepareLand, withGround } from './ground-layout.js';
import {
  tuneFromNotes,
  withSetDressing,
  withSideScenery,
  type DressingTune,
} from './set-dresser.js';
import {
  qaFixRequestText,
  simplerNote,
  simplifyRequestText,
  type ApprovedPeek,
  type BuildMode,
} from './prompt.js';
import { runQaInSandbox, type SandboxQaResult } from './run-qa.js';
import { defaultSandbox } from './sandbox.js';
import { gameId, writeGame } from './writer.js';

/** Runs QA on a written game. Production runs it in a sandbox; tests pass a fake. */
export type QaRunner = (gameDir: string, workDir: string) => Promise<SandboxQaResult>;

export interface AttemptLog {
  attempt: number;
  /**
   * What the coder was asked: build from the spec, fix the last QA report, or (once, for a
   * launch that works but looks bare) make it look better.
   */
  request: 'build' | 'fix-qa' | 'fix-invalid' | 'improve-looks' | 'simplify';
  coder: {
    ok: boolean;
    calls: number;
    usage: Usage;
    costUsd: number;
    models: string[];
    durationMs: number;
    /** Manifest errors left when the coder couldn't produce a valid manifest. */
    errors: string[];
  };
  /** Scenario tests the QA agent wrote from the spec (only when they were (re)written). */
  scenarios?: {
    ok: boolean;
    count: number;
    calls: number;
    costUsd: number;
    durationMs: number;
    errors: string[];
  };
  qa?: {
    pass: boolean;
    failures: number;
    blockers: number;
    durationMs: number;
    /** Set when QA itself crashed or timed out. */
    problem?: string;
    reportPath?: string;
    /** The spec-match vision judge (outside the sandbox): problems found and its cost. */
    vision?: { failures: number; costUsd: number };
    /** Launches: the judge's looks score (0-10) and notes, and the platform's counts. */
    looks?: { score: number; notes: string[]; facts: LooksFacts };
  };
  /**
   * Set on a looks attempt that broke the game: the build kept the earlier, working attempt.
   */
  keptEarlier?: boolean;
  /** Set on a looks attempt the set dresser made (no coder call): how it re-dressed. */
  dressing?: DressingTune;
}

export interface BuildResult {
  ok: boolean;
  gameId: string;
  /** The game folder of the last attempt that produced a valid manifest. */
  gameDir?: string;
  manifest?: GameManifest;
  scripts?: string;
  /** The last QA report. */
  report?: QaReport;
  attempts: AttemptLog[];
  totals: { costUsd: number; durationMs: number; usage: Usage };
  /** The coder conversation, for edit mode. */
  messages: ModelMessage[];
  /**
   * Set when the full idea kept failing and a simpler version passed (the rescue): what was made
   * simpler, in the coder's words for the kid.
   */
  simplified?: string;
  /** The QA failures the full idea kept failing with (when the rescue ran), for spotting patterns. */
  failedWith?: string[];
  /** Where the build log (attempts, cost, time) was written. */
  logPath: string;
}

export interface BuildOptions {
  spec: GameSpec;
  model: ModelClient;
  /**
   * `sneak-peek`: one scene, a minute-long taste, run with the SDK's sneak-peek limits and
   * sketch art. `launch` (default): the full game; with `approvedPeek`, it extends that peek.
   */
  mode?: BuildMode;
  /** For a launch build: the sneak peek the kid approved. Its locked core must stay. */
  approvedPeek?: ApprovedPeek;
  /** The Game Director's design: the builder follows it instead of inventing. */
  design?: GameDesign;
  /** At most this many build attempts (default 3). */
  maxAttempts?: number;
  /** Default: the whole QA agent in the best sandbox available. */
  qa?: QaRunner;
  /** Game id (default: from the spec title). */
  id?: string;
  /** Where games are written (default games/generated). */
  root?: string;
  /** Models made for this game from the kid's ideas (picture → 3D): the hero, a friend or a danger. */
  made?: readonly MadeModel[];
  /** The world's look drawn from the kid's picture (backdrop and ground), for 3D launches. */
  look?: WorldArt;
  /**
   * Have the QA agent write scenario tests from the spec (layer 3c) with its own prompt and
   * conversation (default true). They are written once and rewritten only if a rebuild renamed
   * an entity they use.
   */
  specScenarios?: boolean;
  /** The model for the scenario writer and the vision judge (default: `model`). */
  qaModel?: ModelClient;
  /**
   * Send QA's checkpoint screenshots and the spec to a vision model (layer 5) after each QA
   * run (default true).
   */
  visionCheck?: boolean;
  /**
   * Launches: also score the look, and give a working launch that looks bare (below
   * LOOKS_BAR) one attempt to look better, keeping the working version if that attempt breaks
   * anything (default true; needs the vision check).
   */
  looksCheck?: boolean;
  /** Called after each attempt (progress for the CLI or the app). */
  onAttempt?: (log: AttemptLog) => void;
  /**
   * When every attempt fails, this many more attempts that make the failing part simpler until
   * the game works (default 0; the app gives launches 2). QA then checks the simpler game without
   * the spec's scenarios or the vision judge, which test the full idea.
   */
  rescue?: number;
  system?: string;
}

/** The game's title from the spec (titles are optional flavor). */
export function specTitle(spec: GameSpec): string {
  return spec.flavor.title?.value ?? 'game';
}

export function sandboxQaRunner(layers?: readonly string[]): QaRunner {
  const sandbox = defaultSandbox();
  return (gameDir, workDir) =>
    runQaInSandbox(gameDir, { sandbox, workDir, ...(layers && { layers }) });
}

/** The model library's words, read once (the looks judge only suggests models that exist). */
let cachedWords: string[] | undefined;
const modelWords = () => {
  try {
    cachedWords ??= libraryWords();
  } catch {
    cachedWords = [];
  }
  return cachedWords;
};

export async function buildGameFromSpec(options: BuildOptions): Promise<BuildResult> {
  const start = performance.now();
  const id = options.id ?? gameId(specTitle(options.spec));
  const root = options.root ?? join(repoRoot, 'games', 'generated');
  // Reports and the build log live next to the game, so rewriting the game keeps them.
  const buildDir = join(root, '.builds', id);
  mkdirSync(buildDir, { recursive: true });
  // A new build of the same game starts clean: older attempts' reports and screenshots would
  // be mistaken for this build's (the cover is taken from the attempt folders).
  for (const name of readdirSync(buildDir))
    if (/^attempt-\d+$/.test(name)) rmSync(join(buildDir, name), { recursive: true, force: true });
  const logPath = join(buildDir, 'build-log.json');
  // What the build was asked for, so its judges can be run again on it (`looks-steadiness`).
  writeFileSync(join(buildDir, 'spec.json'), `${JSON.stringify(options.spec, null, 2)}\n`);
  if (options.design)
    writeFileSync(join(buildDir, 'design.json'), `${JSON.stringify(options.design, null, 2)}\n`);
  else rmSync(join(buildDir, 'design.json'), { force: true });
  const qa = options.qa ?? sandboxQaRunner();
  // The world's look: the kid's own world's, else the ready world's for the plan's place.
  const look = options.look ?? readyWorldLook(options.spec);
  // A made world's land model: 3D walk-around games are laid out on it (read once).
  const land =
    look?.land && options.mode !== 'sneak-peek' ? await prepareLand(look.land) : undefined;
  const system = options.system ?? coderSystemPrompt();
  const maxAttempts = options.maxAttempts ?? 3;
  const attempts: AttemptLog[] = [];
  let usage = emptyUsage();
  let costUsd = 0;
  let last: CoderResult | undefined;
  let lastValid: CoderResult | undefined;
  let report: QaReport | undefined;
  let gameDir: string | undefined;
  let ok = false;
  let scenarios: Scenario[] | undefined;
  const looksCheck = (options.looksCheck ?? true) && options.mode !== 'sneak-peek';
  /** The working attempt kept while a looks attempt runs, and what the looks attempt is asked. */
  let kept:
    { coder: CoderResult; report: QaReport; looks: number; written?: GameManifest } | undefined;
  let looksRequest: string | undefined;
  /**
   * The looks attempt done by the set dresser (looks step 2e): the kept game re-dressed in
   * plain code from the judge's notes, with no coder call. Unset when it can't dress the game.
   */
  let tune: DressingTune | undefined;
  /** The coder's manifest as written, before the platform's layout and dressing. */
  let written: GameManifest | undefined;
  /**
   * What the platform does to the coder's manifest: the plan's view and look, landscape, laid
   * out on the made land when there is one, otherwise dressed from its place (walk-around
   * worlds) or given a backdrop of its place's own things (side view).
   */
  const layout = (manifest: GameManifest, dressing?: DressingTune) =>
    withSideScenery(
      withSetDressing(
        withGround(
          withLandscape(withDesignLook(withSpecView(manifest, options.spec), options.design)),
          land,
          look?.scenery,
        ),
        options.design,
        undefined,
        dressing,
      ),
      options.design,
      undefined,
      dressing,
    );
  /** The rescue: once the normal attempts are used up and the game still fails. */
  let rescuing = false;
  let failedWith: string[] | undefined;
  const normal = () => maxAttempts + (looksRequest ? 1 : 0);

  // A looks attempt is extra: it doesn't use up an attempt meant for fixing the game.
  for (let attempt = 1; attempt <= normal() + (options.rescue ?? 0) && !ok; attempt++) {
    if (!rescuing && attempt > normal()) {
      // Every attempt failed: make it simpler (needs a game QA has seen fail).
      if (!report || !lastValid) break;
      rescuing = true;
      failedWith = report.failures
        .filter((f) => f.severity !== 'minor')
        .map((f) => f.message.slice(0, 300));
    }
    const request: AttemptLog['request'] = rescuing
      ? 'simplify'
      : !last
        ? 'build'
        : looksRequest
          ? 'improve-looks'
          : report
            ? 'fix-qa'
            : 'fix-invalid';
    const coderStart = performance.now();
    const redress = request === 'improve-looks' && kept?.written ? tune : undefined;
    last =
      redress && kept?.written
        ? {
            ...kept.coder,
            manifest: kept.written,
            calls: 0,
            usage: emptyUsage(),
            costUsd: 0,
            models: [],
            errors: [],
          }
        : await generateGame({
            spec: options.spec,
            model: options.model,
            system,
            ...(options.mode && { mode: options.mode }),
            ...(options.design && { design: options.design }),
            ...(options.approvedPeek && {
              approvedPeek: options.approvedPeek,
              check: (manifest: GameManifest) =>
                lockedChanges(options.approvedPeek!.manifest, manifest).map(
                  (problem) => `Keep the approved sneak peek: ${problem}`,
                ),
            }),
            ...(last && {
              continueWith: {
                messages: last.messages,
                request:
                  request === 'simplify' && report
                    ? simplifyRequestText(report)
                    : request === 'improve-looks' && looksRequest
                      ? looksRequest
                      : request === 'fix-qa' && report
                        ? qaFixRequestText(report)
                        : 'Your answer still had problems. Start again from the spec and answer with the complete files.',
              },
            }),
          });
    usage = addUsage(usage, last.usage);
    costUsd += last.costUsd;
    const log: AttemptLog = {
      attempt,
      request,
      coder: {
        ok: last.ok,
        calls: last.calls,
        usage: last.usage,
        costUsd: last.costUsd,
        models: last.models,
        durationMs: Math.round(performance.now() - coderStart),
        errors: last.errors,
      },
      ...(redress && { dressing: redress }),
    };
    if (last.ok && last.manifest) {
      written = last.manifest;
      last.manifest = layout(last.manifest, redress);
      lastValid = last;
      gameDir = writeGame(last.manifest, last.scripts, {
        id,
        root,
        sneakPeek: options.mode === 'sneak-peek',
        ...(options.made && { made: options.made }),
        ...(look && { look }),
        ...(land && { land: land.file }),
      }).dir;
      // The design's promises in their fixed form, checked by QA in plain code. The rescue's
      // simpler game isn't held to the full idea's promises or scenarios.
      savePromises(gameDir, rescuing ? [] : (options.design?.promises ?? []));
      if (rescuing) saveSpecScenarios(gameDir, []);
      else if (options.specScenarios ?? true) {
        if (!scenarios || !scenariosStillValid(scenarios, last.manifest)) {
          const qaModel = trackCost(options.qaModel ?? options.model);
          const writerStart = performance.now();
          const written = await writeScenarios({
            spec: options.spec,
            manifest: last.manifest,
            model: qaModel,
            sneakPeek: options.mode === 'sneak-peek',
            // A design's promises are what QA tests (how it's won, the rule check plays).
            // Promises QA checks in plain code (promises.json) need no written test.
            ...(options.design && {
              promises: options.design.promises
                .filter((p) => p.kind !== 'win' && !p.check)
                .map((p) => p.text),
            }),
          });
          usage = addUsage(usage, qaModel.usage);
          costUsd += qaModel.costUsd;
          // Invalid scenarios are dropped rather than blocking the build; valid ones still run.
          scenarios = written.scenarios;
          log.scenarios = {
            ok: written.ok,
            count: written.scenarios.length,
            calls: written.calls,
            costUsd: qaModel.costUsd,
            durationMs: Math.round(performance.now() - writerStart),
            errors: written.errors,
          };
          writeFileSync(
            join(buildDir, 'spec-scenarios.json'),
            `${JSON.stringify(scenarios, null, 2)}\n`,
          );
        }
        saveSpecScenarios(gameDir, scenarios);
      }
      const workDir = join(buildDir, `attempt-${attempt}`);
      mkdirSync(workDir, { recursive: true });
      // The game this attempt built, so a failure can be rebuilt and replayed later.
      const checked = rescuing ? [] : (options.specScenarios ?? true) ? scenarios : undefined;
      saveAttemptCode(workDir, {
        manifest: last.manifest,
        ...(last.scripts !== undefined && { scripts: last.scripts }),
        ...(checked && { scenarios: checked }),
        ...(!rescuing && options.design && { promises: options.design.promises }),
        write: {
          ...(options.mode === 'sneak-peek' && { sneakPeek: true }),
          ...(options.made && { made: options.made }),
          ...(look && { look }),
          ...(land && { land: land.file }),
        },
      });
      const result = await qa(gameDir, workDir);
      report = result.report;
      // Layer 5's vision judge runs here, outside the sandbox (it needs a model), on the
      // checkpoint screenshots QA saved.
      let vision: { failures: number; costUsd: number } | undefined;
      let looks: LooksVerdict | undefined;
      if (report && (options.visionCheck ?? true) && !rescuing) {
        const checkpoints = loadCheckpoints(workDir);
        if (checkpoints.length > 0) {
          const visionModel = trackCost(options.qaModel ?? options.model);
          const judged = await judgeSpecMatch({
            spec: options.spec,
            checkpoints,
            model: visionModel,
            looks: looksCheck,
            ...(looksCheck && { libraryWords: modelWords() }),
          });
          looks = judged.looks;
          usage = addUsage(usage, visionModel.usage);
          costUsd += visionModel.costUsd;
          const failures = [...report.failures, ...judged.failures];
          report = { ...report, failures, pass: passes(failures) };
          vision = { failures: judged.failures.length, costUsd: visionModel.costUsd };
        }
      }
      ok = report?.pass ?? false;
      log.qa = {
        pass: ok,
        failures: report?.failures.length ?? 0,
        blockers: report?.failures.filter((f) => f.severity === 'blocker').length ?? 0,
        durationMs: result.durationMs,
        ...(result.problem !== undefined && { problem: result.problem }),
        ...(report && { reportPath: join(workDir, 'report.json') }),
        ...(vision && { vision }),
        ...(looks &&
          last.manifest && {
            looks: { ...looks, facts: looksFacts(last.manifest, gameDir) },
          }),
      };
      // A launch that works but looks bare: one extra attempt to look better (only once). The
      // working version is kept in case that attempt breaks it.
      if (
        ok &&
        report &&
        looksCheck &&
        !rescuing &&
        request !== 'improve-looks' &&
        wantsLooksRetry(looks)
      ) {
        kept = { coder: last, report, looks: looks.score, ...(written && { written }) };
        // The dresser answers first when it can dress this game; the coder otherwise.
        tune = tuneFromNotes(last.manifest, looks.notes);
        // A tune that changes nothing (a side view with nothing new to add) is no attempt.
        if (
          tune &&
          (!written || JSON.stringify(layout(written, tune)) === JSON.stringify(last.manifest))
        )
          tune = undefined;
        looksRequest = looksFixRequestText(
          looks,
          factNotes(last.manifest, looksFacts(last.manifest, gameDir)),
        );
        ok = false;
      }
      if (report)
        writeFileSync(join(workDir, 'report.json'), `${JSON.stringify(report, null, 2)}\n`);
    } else {
      report = undefined;
      // Not a valid game: keep what the coder answered, to see why.
      const answer = lastAnswer(last.messages);
      if (answer !== undefined)
        saveAttemptCode(join(buildDir, `attempt-${attempt}`), {
          answer,
          ...(last.scripts !== undefined && { scripts: last.scripts }),
        });
    }
    // The looks attempt broke something, or looks worse: keep the earlier, working game.
    if (
      request === 'improve-looks' &&
      kept?.coder.manifest &&
      (!ok || (log.qa?.looks?.score ?? 0) < kept.looks)
    ) {
      gameDir = writeGame(kept.coder.manifest, kept.coder.scripts, {
        id,
        root,
        ...(options.made && { made: options.made }),
        ...(look && { look }),
        ...(land && { land: land.file }),
      }).dir;
      if (scenarios) saveSpecScenarios(gameDir, scenarios);
      savePromises(gameDir, options.design?.promises ?? []);
      lastValid = kept.coder;
      report = kept.report;
      ok = true;
      log.keptEarlier = true;
      // Its screenshots aren't the game kids get (the cover comes from the last attempt's).
      const shots = join(buildDir, `attempt-${attempt}`, 'checkpoints');
      if (existsSync(shots)) renameSync(shots, `${shots}-rejected`);
    }
    attempts.push(log);
    options.onAttempt?.(log);
  }

  const result: BuildResult = {
    ok,
    gameId: id,
    ...(gameDir !== undefined && { gameDir }),
    ...(lastValid?.manifest && { manifest: lastValid.manifest }),
    ...(lastValid?.scripts !== undefined && { scripts: lastValid.scripts }),
    ...(report && { report }),
    attempts,
    totals: {
      costUsd,
      durationMs: Math.round(performance.now() - start),
      usage,
    },
    messages: last?.messages ?? [],
    logPath,
    ...(ok &&
      rescuing && {
        simplified:
          simplerNote(lastValid?.notes ?? '') ?? 'I made a part of it simpler so it works.',
      }),
    ...(failedWith && { failedWith }),
  };
  writeFileSync(
    logPath,
    `${JSON.stringify(
      {
        gameId: id,
        title: specTitle(options.spec),
        mode: options.mode ?? 'launch',
        ok,
        attempts,
        totals: result.totals,
      },
      null,
      2,
    )}\n`,
  );
  return result;
}
