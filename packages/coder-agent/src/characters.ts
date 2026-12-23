/**
 * Characters a kid makes up ("Make my own"): the picture they picked becomes an animated 3D model
 * for their game. Tripo turns the picture into a model (`image_to_model`), rigs it and adds the
 * animations the SDK plays (idle, walk, run, jump); the files are then shrunk to one small GLB
 * (`shrink.ts`, about 0.5 MB) that the builder puts in the game as a made model (`MadeModel`).
 * The picture itself is drawn by Pixel's character picture round (`characterPictures` in
 * `@sparkplay/pixel`). About 2.5 minutes and 95 Tripo credits per character (measured 2026-11-24: model 30, rig 25,
 * 10 per animation).
 *
 * The Tripo key is a network secret on the environment (the proxy adds it to requests to
 * api.tripo3d.ai), or `TRIPO_API_KEY`. Tripo's download links expire within minutes and
 * connections sometimes drop, so downloads are tried again.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ANIMATIONS, copyAnimation, shrink } from './shrink.js';

export const TRIPO_API = 'https://api.tripo3d.ai/v2/openapi';

type Fetch = (url: string, init?: RequestInit) => Promise<Response>;

export interface MakeCharacterOptions {
  /** The picture the kid picked (PNG). */
  picture: Buffer;
  /** The model's id (its file name). */
  id: string;
  /** Where the finished `<id>.glb` goes. */
  outDir: string;
  animations?: readonly (typeof ANIMATIONS)[number][];
  /** False for a thing (a lollipop tree, a candy rock): modeled only, no rig or animations. */
  rig?: boolean;
  /** A creature, even without a rig (moved in code): modeled as carefully as a rigged one. */
  moves?: boolean;
  /**
   * About how many triangles the finished model keeps (default 6,000, a character): a world's
   * small things get far fewer (`THING_TRIANGLES`), so a land full of them stays quick to draw.
   */
  triangles?: number;
  fetch?: Fetch;
  /** How long to wait between checks on a Tripo task (default 3 s). */
  pollMs?: number;
  /** Turns the downloaded files into one small GLB (default: shrink them). */
  combine?: (
    files: { model: string; animations: Record<string, string> },
    out: string,
  ) => Promise<void>;
  log?: (message: string) => void;
  /** Told the maker's credits as each of its jobs finishes, so a model that fails later still counts. */
  onCredits?: (credits: number) => void;
}

export interface MadeCharacter {
  file: string;
  /** It has its rig and animations. False for a thing, or when only the rig or a move failed. */
  rigged: boolean;
  credits: number;
  seconds: number;
}

interface Task {
  task_id: string;
  status: string;
  output?: Record<string, unknown>;
  consumed_credit?: number;
}

const FAILED = new Set(['failed', 'cancelled', 'banned', 'expired', 'unknown']);

export async function makeCharacter(options: MakeCharacterOptions): Promise<MadeCharacter> {
  const start = Date.now();
  const fetchFn = options.fetch ?? fetch;
  const pollMs = options.pollMs ?? 3000;
  const log = options.log ?? (() => {});
  const headers = { authorization: `Bearer ${process.env.TRIPO_API_KEY ?? 'proxy-injected'}` };
  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

  const call = async <T>(path: string, body?: unknown): Promise<T> => {
    const form = body instanceof FormData;
    const response = await fetchFn(`${TRIPO_API}${path}`, {
      method: body === undefined ? 'GET' : 'POST',
      headers:
        form || body === undefined ? headers : { ...headers, 'content-type': 'application/json' },
      ...(body !== undefined && { body: form ? body : JSON.stringify(body) }),
    });
    const json = (await response.json().catch(() => ({}))) as {
      code?: number;
      data?: T;
      message?: string;
    };
    if (!response.ok || json.code !== 0)
      throw new Error(`Tripo ${path}: ${response.status} ${json.message ?? ''}`.trim());
    return json.data as T;
  };
  let credits = 0;
  const run = async (body: Record<string, unknown>): Promise<Task> => {
    const { task_id } = await call<{ task_id: string }>('/task', body);
    // Up to about 15 minutes per task.
    for (let i = 0; i < 300; i++) {
      await sleep(pollMs);
      const task = await call<Task>(`/task/${task_id}`);
      if (task.status === 'success') {
        credits += task.consumed_credit ?? 0;
        options.onCredits?.(task.consumed_credit ?? 0);
        return task;
      }
      if (FAILED.has(task.status))
        throw new Error(`Tripo ${String(body.type)} ended "${task.status}"`);
    }
    throw new Error(`Tripo ${String(body.type)} took too long`);
  };
  const modelUrl = (task: Task): string => {
    for (const key of ['pbr_model', 'model', 'base_model']) {
      const url = task.output?.[key];
      if (typeof url === 'string') return url;
    }
    throw new Error(`Tripo task ${task.task_id} has no model`);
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
        await sleep(pollMs * attempt);
      }
    }
  };

  const work = mkdtempSync(join(tmpdir(), `character-${options.id}-`));
  try {
    const form = new FormData();
    form.append(
      'file',
      new Blob([new Uint8Array(options.picture)], { type: 'image/png' }),
      'character.png',
    );
    const { image_token } = await call<{ image_token: string }>('/upload', form);
    log('modeling');
    const model = await run({
      type: 'image_to_model',
      file: { type: 'png', file_token: image_token },
    });
    const files = { model: join(work, 'model.glb'), animations: {} as Record<string, string> };
    await download(modelUrl(model), files.model);
    const animations = options.rig === false ? [] : (options.animations ?? ANIMATIONS);
    // The model is paid for: a rig or a move that fails leaves it without animations, not lost.
    if (animations.length) {
      try {
        log('rigging');
        const rig = await run({
          type: 'animate_rig',
          original_model_task_id: model.task_id,
          out_format: 'glb',
        });
        for (const name of animations) {
          log(name);
          const anim = await run({
            type: 'animate_retarget',
            original_model_task_id: rig.task_id,
            out_format: 'glb',
            animation: `preset:${name}`,
          });
          const to = join(work, `${name}.glb`);
          await download(modelUrl(anim), to);
          files.animations[name] = to;
        }
      } catch (error) {
        log(`the rig failed (${(error as Error).message}); keeping the model`);
      }
    }
    mkdirSync(options.outDir, { recursive: true });
    const file = join(options.outDir, `${options.id}.glb`);
    const rigged = await combineOrKeep(
      files,
      file,
      options.combine ?? ((f, out) => combineAndShrink(f, out, options.triangles)),
      log,
    );
    return { file, rigged, credits, seconds: Math.round((Date.now() - start) / 1000) };
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

/** The animations a rig needs to be worth using: standing and walking (the rest fall back). */
const NEEDED = ['idle', 'walk'] as const;

/**
 * Writes a made model with its animations, or, when one it needs is missing or they can't be put
 * together, just the model (it's moved in code instead). Gives whether it has its animations.
 */
export async function combineOrKeep(
  files: { model: string; animations: Record<string, string> },
  out: string,
  combine: NonNullable<MakeCharacterOptions['combine']>,
  log: (message: string) => void,
): Promise<boolean> {
  if (NEEDED.every((name) => files.animations[name])) {
    try {
      await combine(files, out);
      return true;
    } catch (error) {
      log(`the animations failed (${(error as Error).message}); keeping the model`);
    }
  }
  await combine({ model: files.model, animations: {} }, out);
  return false;
}

/** A triangle budget and the texture size that suits it (small things get small textures). */
export function budget(triangles = 6000): { triangles: number; texture: number } {
  return { triangles, texture: triangles <= 2500 ? 256 : 512 };
}

/** One small GLB with every animation (the first animation's file has the rig). */
async function combineAndShrink(
  files: { model: string; animations: Record<string, string> },
  out: string,
  triangles?: number,
): Promise<void> {
  const { NodeIO } = await import('@gltf-transform/core');
  const { ALL_EXTENSIONS } = await import('@gltf-transform/extensions');
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
  const names = Object.keys(files.animations);
  const doc = await io.read(names[0] ? files.animations[names[0]]! : files.model);
  for (const name of names.slice(1))
    copyAnimation(doc, await io.read(files.animations[name]!), name);
  await shrink(doc, { ...budget(triangles), backs: true });
  await io.write(out, doc);
}
