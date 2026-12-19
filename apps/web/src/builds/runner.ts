/**
 * A simple in-process build queue until the orchestrator (Temporal or Inngest) is chosen.
 *
 * `requestBuild` checks the request against the game's state and queues a build row. The runner
 * builds one job at a time (configurable): it marks the build running, calls the builder, stores
 * the bundle, records a new version and moves the game on (sneak peek -> launched), or marks the
 * build failed. Progress is kept in memory for the kid's progress screen; the database keeps the
 * outcome. On start, builds left running by a restart are marked failed and queued ones resume.
 */
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { and, desc, eq, inArray } from 'drizzle-orm';
import type { MadeModel, WorldArt } from '@sparkplay/coder-agent';
import type { GameDesign, GameSpec } from '@sparkplay/spec';
import type { Db } from '@/db/client';
import { builds, games, versions } from '@/db/schema';
import {
  REPLACED_BY_KID,
  type BuildArt,
  type Builder,
  type BuildKind,
  type BuildProgress,
  type BuildRescue,
  type GameSource,
} from './builder';
import { bundleKey, type BundleStore } from './store';

export type Build = typeof builds.$inferSelect;
export type Version = typeof versions.$inferSelect;

export interface BuildEvent {
  buildId: string;
  gameId: string;
  status: 'running' | 'passed' | 'failed';
  progress?: BuildProgress;
  versionNumber?: number;
}

export class BuildRunner {
  private readonly queue: string[] = [];
  private readonly progressById = new Map<string, BuildProgress>();
  private running = 0;
  private waiters: (() => void)[] = [];

  constructor(
    private readonly options: {
      db: Db;
      builder: Builder;
      store: BundleStore;
      concurrency?: number;
      onEvent?: (event: BuildEvent) => void;
      /** Where progress lines go (the server log; default console.log). */
      log?: (line: string) => void;
      /**
       * Models made for a game from the kid's ideas ("Make my own") and the world's look, asked
       * for when its build starts. It may wait for art still being made: the builder codes
       * meanwhile and waits for it only before QA.
       */
      made?: (
        gameId: string,
        spec: Build['spec'],
        design?: Build['design'],
      ) => Promise<{ models: MadeModel[]; look?: WorldArt }>;
      /**
       * Called after a launch passed only as a rescued version (simpler, or the template): the
       * app starts the capped background build of the full idea (`background.ts`).
       */
      afterRescue?: (gameId: string, rescue: BuildRescue) => Promise<void>;
    },
  ) {}

  get builderName() {
    return this.options.builder.name;
  }

  enqueue(buildId: string): void {
    if (this.queue.includes(buildId) || this.progressById.has(buildId)) return;
    this.queue.push(buildId);
    this.progressById.set(buildId, { stage: 'queued', message: 'Waiting to start' });
    this.pump();
  }

  /** Builds running now (for the server's speed lines). */
  get active(): number {
    return this.running;
  }

  /** Builds waiting for a free slot. */
  get waiting(): number {
    return this.queue.length;
  }

  /** Live progress of a queued or running build (undefined once it has finished). */
  progress(buildId: string): BuildProgress | undefined {
    return this.progressById.get(buildId);
  }

  /** Resolves when nothing is queued or running (for tests and shutdown). */
  idle(): Promise<void> {
    if (this.running === 0 && this.queue.length === 0) return Promise.resolve();
    return new Promise((resolve) => this.waiters.push(resolve));
  }

  /** Marks builds a restart interrupted as failed, and resumes queued ones. */
  async recover(): Promise<{ failed: number; resumed: number }> {
    const { db } = this.options;
    const interrupted = await db
      .update(builds)
      .set({ status: 'failed', error: 'Interrupted by a server restart.', finishedAt: new Date() })
      .where(eq(builds.status, 'running'))
      .returning({ id: builds.id });
    const queued = await db
      .select({ id: builds.id })
      .from(builds)
      .where(eq(builds.status, 'queued'))
      .orderBy(builds.createdAt);
    for (const { id } of queued) this.enqueue(id);
    return { failed: interrupted.length, resumed: queued.length };
  }

  private pump() {
    const limit = this.options.concurrency ?? 1;
    while (this.running < limit && this.queue.length > 0) {
      const id = this.queue.shift()!;
      this.running++;
      void this.run(id).finally(() => {
        this.running--;
        this.progressById.delete(id);
        this.pump();
        if (this.running === 0 && this.queue.length === 0) {
          for (const resolve of this.waiters.splice(0)) resolve();
        }
      });
    }
  }

  private async run(buildId: string): Promise<void> {
    const { db, builder, store, onEvent } = this.options;
    const [build] = await db.select().from(builds).where(eq(builds.id, buildId));
    if (!build || build.status !== 'queued') return;
    await db
      .update(builds)
      .set({ status: 'running', startedAt: new Date() })
      .where(eq(builds.id, buildId));
    onEvent?.({ buildId, gameId: build.gameId, status: 'running' });
    // One line per step in the server log, so a long build never looks stuck.
    const log = this.options.log ?? ((line: string) => console.log(line));
    const tag = `[build ${buildId.slice(0, 8)} ${build.kind}]`;
    const started = Date.now();
    const took = () => {
      const secs = Math.round((Date.now() - started) / 1000);
      return `${Math.floor(secs / 60)}m${String(secs % 60).padStart(2, '0')}s`;
    };
    log(`${tag} started (${this.options.builder.name} builder)`);
    let lastStep = '';

    const workDir = mkdtempSync(join(tmpdir(), 'sparkplay-build-'));
    const fail = async (error: string, extra: Partial<Build> = {}) => {
      const reasons = qaReasonsOf(extra.qaReport)
        .map((r) => `\n${tag}   - ${r}`)
        .join('');
      log(
        `${tag} FAILED after ${took()}${extra.attempts ? `, ${extra.attempts} attempts` : ''}${extra.costUsd !== undefined ? `, $${extra.costUsd.toFixed(2)}` : ''}: ${error}${reasons}`,
      );
      await db
        .update(builds)
        .set({ ...extra, status: 'failed', error, finishedAt: new Date() })
        .where(eq(builds.id, buildId));
      onEvent?.({ buildId, gameId: build.gameId, status: 'failed' });
    };
    try {
      const base = await baseFor(db, store, build.gameId, build.kind);
      if (build.kind === 'edit' && !base)
        return await fail('There is no launched version to edit.');
      // The art is made alongside coding: the builder waits for it only before QA.
      const asked = this.options.made?.(build.gameId, build.spec, build.design);
      const art: Promise<BuildArt> | undefined = asked?.then(
        ({ models, look }) => {
          log(
            `${tag} art ready: ${models.length} made model(s)${look ? " and the world's look" : ''} · ${took()}`,
          );
          return { ...(models.length && { made: models }), ...(look && { look }) };
        },
        (error: unknown) => {
          log(`${tag} art failed, building with the usual look: ${(error as Error).message}`);
          return {};
        },
      );
      const output = await builder.build({
        kind: build.kind,
        spec: build.spec,
        ...(build.design && { design: build.design }),
        ...(build.request !== null && { request: build.request }),
        ...(base && { base }),
        ...(art && { art }),
        ...(build.background && { background: true }),
        workDir,
        onProgress: (progress) => {
          const step = `${progress.message}${progress.attempt ? ` (attempt ${progress.attempt})` : ''}`;
          if (step !== lastStep) log(`${tag} ${step} · ${took()}`);
          lastStep = step;
          this.progressById.set(buildId, progress);
          onEvent?.({ buildId, gameId: build.gameId, status: 'running', progress });
        },
      });
      const results = {
        attempts: output.attempts,
        costUsd: output.costUsd,
        qaReport: output.qaReport ?? null,
        rescue: output.rescue ?? null,
        looks: output.looks ?? null,
      };
      if (!output.ok || !output.bundleDir || !output.source)
        return await fail(output.error ?? 'The build did not pass QA.', results);

      const key = bundleKey(build.gameId, build.id);
      store.put(key, output.bundleDir, output.source);
      const number = await db.transaction(async (tx) => {
        const [last] = await tx
          .select({ number: versions.number })
          .from(versions)
          .where(eq(versions.gameId, build.gameId))
          .orderBy(desc(versions.number))
          .limit(1);
        const next = (last?.number ?? 0) + 1;
        await tx.insert(versions).values({
          gameId: build.gameId,
          number: next,
          kind: build.kind,
          spec: build.spec,
          buildId: build.id,
          bundleKey: key,
        });
        await tx
          .update(games)
          .set({
            updatedAt: new Date(),
            ...(build.kind === 'launch' && { status: 'launched', launchSpec: build.spec }),
            ...(build.kind === 'sneak-peek' && { status: 'sneak-peek' }),
          })
          .where(eq(games.id, build.gameId));
        await tx
          .update(builds)
          .set({ ...results, status: 'passed', finishedAt: new Date() })
          .where(eq(builds.id, build.id));
        return next;
      });
      log(
        `${tag} passed in ${took()}, ${output.attempts} attempts, $${output.costUsd.toFixed(2)} (version ${number})`,
      );
      onEvent?.({ buildId, gameId: build.gameId, status: 'passed', versionNumber: number });
      if (output.rescue && build.kind === 'launch') {
        log(`${tag} rescued (${output.rescue.how}): ${output.rescue.note}`);
        await this.options.afterRescue?.(build.gameId, output.rescue);
      }
    } catch (error) {
      await fail(`The builder crashed: ${(error as Error).message}`);
    } finally {
      rmSync(workDir, { recursive: true, force: true });
    }
  }
}

/** Edit: the latest version. Launch: the latest sneak peek (what the kid approved). */
async function baseFor(
  db: Db,
  store: BundleStore,
  gameId: string,
  kind: BuildKind,
): Promise<GameSource | undefined> {
  if (kind === 'sneak-peek') return undefined;
  const [latest] = await db
    .select()
    .from(versions)
    .where(
      kind === 'launch'
        ? and(eq(versions.gameId, gameId), eq(versions.kind, 'sneak-peek'))
        : eq(versions.gameId, gameId),
    )
    .orderBy(desc(versions.number))
    .limit(1);
  return latest && store.has(latest.bundleKey) ? store.source(latest.bundleKey) : undefined;
}

export type RequestBuildResult =
  { build: Build; error?: undefined } | { build?: undefined; error: string };

/**
 * Queues a build if the game is in the right state: sneak peeks and launches before launch,
 * edits after; one build at a time per game.
 */
export async function requestBuild(
  db: Db,
  runner: BuildRunner,
  input: {
    gameId: string;
    kind: BuildKind;
    spec: GameSpec;
    /** The Game Director's design for the builder to follow. */
    design?: GameDesign;
    request?: string;
    /** The background build of a rescued game's full idea (`background.ts`). */
    background?: boolean;
  },
): Promise<RequestBuildResult> {
  const [game] = await db.select().from(games).where(eq(games.id, input.gameId));
  if (!game) return { error: 'That game was not found.' };
  const launched = game.status === 'launched';
  if (input.kind === 'edit' && !launched) return { error: 'Only a launched game can be edited.' };
  if (input.kind !== 'edit' && launched)
    return { error: 'This game is already launched; ask Pixel for a change instead.' };
  if (game.status === 'archived') return { error: 'This game is archived.' };
  if (input.kind === 'edit' && !input.request?.trim()) return { error: 'An edit needs a request.' };
  // The kid's own change wins over a background build still waiting to start.
  if (!input.background)
    await db
      .update(builds)
      .set({ status: 'failed', error: REPLACED_BY_KID, finishedAt: new Date() })
      .where(
        and(eq(builds.gameId, game.id), eq(builds.background, true), eq(builds.status, 'queued')),
      );
  const busy = await db
    .select({ background: builds.background })
    .from(builds)
    .where(and(eq(builds.gameId, game.id), inArray(builds.status, ['queued', 'running'])));
  if (busy.length > 0)
    return {
      error: busy.some((b) => b.background)
        ? 'Pixel is still working on the full version of your game. Try again in a few minutes!'
        : 'This game is already being built.',
    };
  let build: Build | undefined;
  try {
    [build] = await db
      .insert(builds)
      .values({
        gameId: game.id,
        kind: input.kind,
        spec: input.spec,
        ...(input.design && { design: input.design }),
        ...(input.request !== undefined && { request: input.request }),
        ...(input.background && { background: true }),
      })
      .returning();
  } catch (error) {
    // A build started between the check above and this insert (the unique index caught it).
    const e = error as { code?: string; cause?: { code?: string } };
    if ((e.cause?.code ?? e.code) === '23505')
      return { error: 'This game is already being built.' };
    throw error;
  }
  runner.enqueue(build!.id);
  return { build: build! };
}

export async function listVersions(db: Db, gameId: string): Promise<Version[]> {
  return db.select().from(versions).where(eq(versions.gameId, gameId)).orderBy(versions.number);
}

/** QA's main reasons a build failed (blockers and majors), for the log. */
function qaReasonsOf(report: unknown): string[] {
  const failures = (report as { failures?: { severity?: string; message?: string }[] } | null)
    ?.failures;
  if (!Array.isArray(failures)) return [];
  return failures
    .filter((f) => f.severity !== 'minor' && typeof f.message === 'string')
    .map((f) => f.message!.slice(0, 200))
    .slice(0, 3);
}
