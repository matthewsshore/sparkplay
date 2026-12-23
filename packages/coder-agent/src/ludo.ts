/**
 * Ludo.ai as the 3D maker (TASKS 13): the same job as `makeCharacter` (Tripo), with the same
 * options and result, so the app picks either with a setting (`SPARKPLAY_CHARACTERS=ludo`). A
 * picture becomes a textured model (`prop` quality, 4 credits, for things and land; `hero`
 * quality, 15, for characters); a character is rigged in the same call and given idle, walk,
 * run and jump from Ludo's animation presets (0.5 credits each, animation-only files copied onto
 * the rig by bone name). Measured 2026-11-24 (`benchmark/results/ludo-trial-2026-11-24/`). Ludo
 * animates human-shaped bodies only, and says so after the model is made: a rig or a move that
 * fails leaves the finished model without animations (`rigged: false`), never nothing.
 *
 * The key is a network secret on the environment for api.ludo.ai (the proxy adds it), or
 * `LUDO_API_KEY`. Jobs run on Ludo's queue: submit, then long-poll the job until it's done.
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { combineOrKeep, type MadeCharacter, type MakeCharacterOptions } from './characters.js';
import { ANIMATIONS } from './shrink.js';

export const LUDO_API = 'https://api.ludo.ai/api';

/** Ludo's model qualities: `prop` (cheap, things and land) or `hero` (detailed, characters). */
export type LudoQuality = 'prop' | 'hero';

/** Ludo's credits per job (from its /credits/costs, 2026-11-24). */
export const LUDO_CREDITS = { prop: 4, hero: 15, rig: 1, animation: 0.5 } as const;

/** What one model costs in Ludo credits: 18 for a rigged character with its moves, 4 for a thing. */
export function ludoCredits(
  rigged: boolean,
  options: { quality?: LudoQuality; animations?: number } = {},
): number {
  const quality = options.quality ?? (rigged ? 'hero' : 'prop');
  return (
    LUDO_CREDITS[quality] +
    (rigged ? LUDO_CREDITS.rig : 0) +
    (rigged ? (options.animations ?? ANIMATIONS.length) : 0) * LUDO_CREDITS.animation
  );
}

/** The Ludo animation preset for each move the SDK plays. */
export const LUDO_PRESETS: Readonly<Record<(typeof ANIMATIONS)[number], string>> = {
  idle: 'idle_loop_quaternius',
  walk: 'walk_forward',
  run: 'run_forward',
  jump: 'jump_full',
};

export interface MakeLudoOptions extends MakeCharacterOptions {
  /** Default: `hero` for a character or creature (rigged or not), `prop` for a thing. */
  quality?: LudoQuality;
  /** How long one job may take (default 20 minutes). */
  timeoutMs?: number;
}

/** How long one Ludo job may take: a busy queue took over 15 minutes (2026-11-24). */
export const LUDO_TIMEOUT_MS = 20 * 60_000;

interface Job {
  id: string;
  status: string;
  result?: Record<string, unknown>;
  error?: { message?: string };
}

/** Ludo ran a job and it failed or was cancelled (worth one more try, as a new job). */
class LudoJobFailed extends Error {}

/** Ludo's words for a body it can't rig or animate. */
const NO_RIG = /not supported|\brig|skelet|humanoid/i;

/** A job's id from what it asks for (Ludo returns the existing job for an id it has seen). */
export function requestId(path: string, body: Record<string, unknown>): string {
  return createHash('sha256').update(path).update(JSON.stringify(body)).digest('hex').slice(0, 32);
}

/** Makes a model with Ludo: the same contract as `makeCharacter`. */
export async function makeLudoModel(options: MakeLudoOptions): Promise<MadeCharacter> {
  const start = Date.now();
  const fetchFn = options.fetch ?? fetch;
  const log = options.log ?? (() => {});
  const headers = {
    authorization: `ApiKey ${process.env.LUDO_API_KEY ?? 'proxy-injected'}`,
    'content-type': 'application/json',
  };
  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
  const rigged = options.rig !== false;
  const animations = rigged ? (options.animations ?? ANIMATIONS) : [];
  const quality = options.quality ?? (rigged || options.moves ? 'hero' : 'prop');

  /**
   * A job, tried again once when Ludo's own server fails it ("AI server timeout. Please try
   * again.", 2026-11-25), as a new job: the same id would hand back the failed one.
   */
  const job = async (path: string, body: Record<string, unknown>): Promise<Job['result']> => {
    try {
      return await jobOnce(path, body, requestId(path, body));
    } catch (error) {
      // A body it can't animate stays one it can't: asking again only takes time.
      if (!(error instanceof LudoJobFailed) || NO_RIG.test(error.message)) throw error;
      log(`${path} failed (${error.message}); trying once more`);
      return jobOnce(path, body, `${requestId(path, body).slice(0, 30)}-2`);
    }
  };
  const jobOnce = async (
    path: string,
    body: Record<string, unknown>,
    id: string,
  ): Promise<Job['result']> => {
    const response = await fetchFn(`${LUDO_API}${path}`, {
      method: 'POST',
      headers,
      // The same request (picture and options) gets the same id, so Ludo hands back the job it
      // already has instead of charging for a new one: a retry, or a restart, picks it up.
      body: JSON.stringify({ ...body, request_id: id }),
    });
    const submitted = (await response.json().catch(() => ({}))) as Partial<Job> & {
      message?: string;
    };
    if (!response.ok || !submitted.id)
      throw new Error(`Ludo ${path}: ${response.status} ${submitted.message ?? ''}`.trim());
    // Up to 20 minutes by the clock (a busy queue answers at once rather than holding each
    // request for 50 s, so polls are spaced out). A dropped connection is asked again (up to 5
    // times in a row).
    const deadline = Date.now() + (options.timeoutMs ?? LUDO_TIMEOUT_MS);
    for (let dropped = 0; Date.now() < deadline;) {
      const asked = Date.now();
      let state: Partial<Job>;
      try {
        const polled = await fetchFn(`${LUDO_API}/assets/jobs/${submitted.id}?wait=50`, {
          headers,
        });
        state = (await polled.json().catch(() => ({}))) as Partial<Job>;
        dropped = 0;
      } catch (error) {
        if (++dropped >= 5) throw error;
        await sleep((options.pollMs ?? 2000) * dropped);
        continue;
      }
      if (state.status === 'succeeded') return state.result ?? {};
      if (state.status === 'failed' || state.status === 'canceled')
        throw new LudoJobFailed(
          `Ludo ${path} ${state.status}: ${state.error?.message ?? ''}`.trim(),
        );
      const gap = options.pollMs ?? 3000;
      if (Date.now() - asked < gap) await sleep(gap);
    }
    throw new Error(`Ludo ${path} took too long`);
  };
  const download = async (url: string, file: string) => {
    for (let attempt = 1; ; attempt++) {
      try {
        const response = await fetchFn(url);
        if (!response.ok) throw new Error(`status ${response.status}`);
        writeFileSync(file, Buffer.from(await response.arrayBuffer()));
        return;
      } catch (error) {
        if (attempt >= 5)
          throw new Error(`Download failed: ${(error as Error).message}`, { cause: error });
        await sleep((options.pollMs ?? 2000) * attempt);
      }
    }
  };
  const url = (result: Job['result'], key: string): string => {
    const value = result?.[key];
    if (typeof value !== 'string') throw new Error(`Ludo returned no ${key}`);
    return value;
  };

  const work = mkdtempSync(join(tmpdir(), `ludo-${options.id}-`));
  try {
    log('modeling');
    const model = {
      image: options.picture.toString('base64'),
      model: quality,
      // Made near its budget (Ludo's target can come out a few percent over; at least 1,000).
      ...(options.triangles && {
        target_num_faces: Math.max(1000, Math.round(options.triangles * 0.95)),
        texture_size: 1024,
      }),
    };
    let hasRig = rigged;
    const made = await job('/assets/3d-model', { ...model, ...(rigged && { rig: true }) }).catch(
      (error: unknown) => {
        // The rig is what it couldn't do: the model alone.
        if (!(rigged && error instanceof LudoJobFailed && NO_RIG.test(error.message))) throw error;
        log(`${error.message}; making it without a rig`);
        hasRig = false;
        return job('/assets/3d-model', model);
      },
    );
    options.onCredits?.(ludoCredits(hasRig, { quality, animations: 0 }));
    const files = { model: join(work, 'model.glb'), animations: {} as Record<string, string> };
    await download(url(made, 'model_url'), files.model);
    if (hasRig && animations.length) {
      const rig = readFileSync(files.model).toString('base64');
      await Promise.all(
        animations.map(async (name) => {
          log(name);
          try {
            const result = await job('/assets/3d-model/animate-preset', {
              model: rig,
              preset_id: LUDO_PRESETS[name],
              // Loops stay on the spot (the game moves the character); a jump keeps its arc.
              ...(name !== 'jump' && { in_place: true }),
            });
            options.onCredits?.(LUDO_CREDITS.animation);
            const animation = (result?.animations as { glb_url?: string }[] | undefined)?.[0];
            const to = join(work, `${name}.glb`);
            await download(animation?.glb_url ?? url(result, 'glb_url'), to);
            files.animations[name] = to;
          } catch (error) {
            // The model is paid for: it's kept, and moved in code without this move.
            log(`${name} failed (${(error as Error).message}); keeping the model`);
          }
        }),
      );
    }
    mkdirSync(options.outDir, { recursive: true });
    const file = join(options.outDir, `${options.id}.glb`);
    const animated = await combineOrKeep(
      files,
      file,
      options.combine ?? ((f, out) => combineRigged(f, out, options.triangles)),
      log,
    );
    // A failed animation isn't charged (Ludo's balance, 2026-12-21).
    const credits = ludoCredits(hasRig, {
      quality,
      animations: Object.keys(files.animations).length,
    });
    return { file, rigged: animated, credits, seconds: Math.round((Date.now() - start) / 1000) };
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

/**
 * One small GLB from a Ludo character: the rigged model, its own animations removed, each preset's
 * animation copied on by bone name; then shrunk like every character (6,000 triangles, 512 px).
 */
async function combineRigged(
  files: { model: string; animations: Record<string, string> },
  out: string,
  triangles?: number,
): Promise<void> {
  const { NodeIO } = await import('@gltf-transform/core');
  const { ALL_EXTENSIONS } = await import('@gltf-transform/extensions');
  const { copyAnimation, shrink } = await import('./shrink.js');
  const { budget } = await import('./characters.js');
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
  const doc = await io.read(files.model);
  for (const animation of doc.getRoot().listAnimations()) animation.dispose();
  for (const [name, file] of Object.entries(files.animations))
    copyAnimation(doc, await io.read(file), name);
  await shrink(doc, { ...budget(triangles), backs: true });
  await io.write(out, doc);
}
