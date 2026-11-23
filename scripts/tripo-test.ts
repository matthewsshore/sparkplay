/**
 * `pnpm tripo [--only dragon,owl] [--style toy|realistic] [--no-animate] [--check]`: the Tripo
 * character test (Stage 3, generated characters). `--things "coral,mermaid:little mermaid with a
 * fish tail"` generates those (`name:description` names the model and tells Tripo more)
 * things instead, and `--world <file.json>` every thing in a world that has no model yet
 * (`--limit n` caps how many); things are made without a rig (`--no-animate`), and the world
 * player moves creatures in code. Asks Tripo's API for characters the model
 * library is missing, in our cube-pet style (or `--style realistic`, saved as `<id>-realistic`),
 * rigs and animates them (idle, walk, run, jump), saves the GLB files and a
 * picture of each next to the closest Kenney animal, and writes `benchmark/tripo/<date>/`:
 * results.json, RESULTS.md and the pictures (the raw GLBs stay out of git: about 100 MB per
 * character; `pnpm shrink` makes the small ones that are committed). A second run on the same day adds to results.json and leaves an
 * existing RESULTS.md (which holds the hand-written verdict) alone.
 *
 * The key is a network secret on this environment (the proxy adds it to requests to
 * api.tripo3d.ai); a key in TRIPO_API_KEY is used instead when set. `--check` only reads the
 * balance (free). Costs Tripo credits otherwise: roughly 20 to model, 25 to rig and 10 per
 * animation, so about 85 per animated character.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { renderModels } from './lib/render-models.ts';

const API = 'https://api.tripo3d.ai/v2/openapi';
const root = join(import.meta.dirname, '..');

/** Characters kids ask for that the library doesn't have (from the looks benchmark's notes). */
const CHARACTERS: { id: string; thing: string; compare: string }[] = [
  { id: 'dragon', thing: 'a friendly little dragon with small wings', compare: 'animal-fox' },
  {
    id: 'unicorn',
    thing: 'a unicorn with a rainbow mane and a golden horn',
    compare: 'animal-deer',
  },
  { id: 'dinosaur', thing: 'a baby dinosaur (a little green T-rex)', compare: 'animal-lion' },
  { id: 'owl', thing: 'an owl with big round eyes', compare: 'animal-parrot' },
  {
    id: 'snake',
    thing: 'a cartoon snake, coiled, with a friendly smile',
    compare: 'animal-caterpillar',
  },
  {
    id: 'knight',
    thing: 'a little knight in shiny armor with a round helmet',
    compare: 'animal-panda',
  },
];

/** Our house style (Kenney's cube pets: chunky, blocky, cute), and a realistic one to compare. */
const STYLES = {
  toy: {
    style:
      'cute chunky low-poly game character, blocky rounded-cube body, big round eyes, short stubby legs, flat bright colors, toy-like, standing pose, facing forward, full body, simple shapes, kid-friendly',
    negative:
      'realistic, photorealistic, scary, gore, weapons dripping, thin long limbs, text, logo',
  },
  realistic: {
    style:
      'realistic game character, natural proportions, detailed scales and textures, friendly expression, standing on its legs, facing forward, full body, high quality game asset, kid-friendly',
    negative:
      'cartoon, toy, chibi, low-poly, blocky, scary, angry, teeth bared, gore, blood, text, logo',
  },
} as const;
const ANIMATIONS = ['idle', 'walk', 'run', 'jump'] as const;
/**
 * Things asked for by name or by world. Characters keep the shape of what they are (the
 * cube-pet style made a mermaid, an octopus and a dragon into boxes with eyes); props are one
 * object in the same toy look.
 */
const CHARACTER_STYLES = {
  toy: 'cute toy-like game character, clearly recognizable shape of the animal or creature, smooth rounded chunky forms, big friendly eyes, flat bright colors, low-poly, full body, centered, no ground, kid-friendly',
  realistic:
    'game character, natural proportions, clearly recognizable, friendly expression, full body, centered, no ground, kid-friendly',
};
const PROP_STYLES = {
  toy: 'cute chunky low-poly game asset, single object, clearly recognizable shape, flat bright colors, toy-like, centered, no ground, no background, kid-friendly',
  realistic:
    'realistic game asset, single object, natural colors and textures, centered, no ground, no background, kid-friendly',
};

const { values } = parseArgs({
  args: process.argv.slice(2).filter((a) => a !== '--'),
  options: {
    only: { type: 'string' },
    'no-animate': { type: 'boolean', default: false },
    /** A finished text_to_model task to reuse (when its download failed): id:taskId,... */
    reuse: { type: 'string' },
    check: { type: 'boolean', default: false },
    style: { type: 'string', default: 'toy' },
    things: { type: 'string' },
    world: { type: 'string' },
    limit: { type: 'string' },
    /** Where the things belong ("an underwater reef"), so a "shell" is a seashell. */
    context: { type: 'string' },
    /** With --things: these are characters (pets, the player), not props. */
    characters: { type: 'boolean', default: false },
  },
});
if (!(values.style in STYLES)) {
  console.error(`--style is toy or realistic, not "${values.style}".`);
  process.exit(2);
}
const look = STYLES[values.style as keyof typeof STYLES];
const suffix = values.style === 'toy' ? '' : `-${values.style}`;

// The proxy replaces this header with the saved key; a key in the environment wins if set.
const headers = {
  'content-type': 'application/json',
  authorization: `Bearer ${process.env.TRIPO_API_KEY ?? 'proxy-injected'}`,
};

interface Task {
  task_id: string;
  type: string;
  status: string;
  progress?: number;
  output?: Record<string, unknown>;
  consumed_credit?: number;
}

async function call<T>(path: string, body?: unknown): Promise<T> {
  const response = await fetch(`${API}${path}`, {
    method: body === undefined ? 'GET' : 'POST',
    headers,
    ...(body !== undefined && { body: JSON.stringify(body) }),
  });
  const json = (await response.json().catch(() => ({}))) as {
    code?: number;
    data?: T;
    message?: string;
  };
  if (!response.ok || json.code !== 0)
    throw new Error(`Tripo ${path}: ${response.status} ${json.message ?? JSON.stringify(json)}`);
  return json.data as T;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Starts a task and waits for it to finish (up to 10 minutes). */
async function run(body: Record<string, unknown>): Promise<Task> {
  const { task_id } = await call<{ task_id: string }>('/task', body);
  for (let i = 0; i < 200; i++) {
    await sleep(3000);
    const task = await call<Task>(`/task/${task_id}`);
    if (task.status === 'success') return task;
    if (['failed', 'cancelled', 'banned', 'expired', 'unknown'].includes(task.status))
      throw new Error(`Tripo task ${body.type as string} ${task_id} ended "${task.status}"`);
  }
  throw new Error(`Tripo task ${body.type as string} ${task_id} took too long`);
}

/** The first model URL in a task's output (the textured one if there are several). */
function modelUrl(task: Task): string {
  const out = task.output ?? {};
  for (const key of ['pbr_model', 'model', 'base_model'])
    if (typeof out[key] === 'string') return out[key];
  throw new Error(`Tripo task ${task.task_id} has no model in its output: ${JSON.stringify(out)}`);
}

/** Downloads a file right away (Tripo's links expire within minutes). */
async function download(url: string, file: string): Promise<number> {
  const response = await fetch(url).catch((error: Error) => {
    throw new Error(`Download from ${new URL(url).host} failed: ${error.message}`);
  });
  if (!response.ok) throw new Error(`Download failed (${response.status}): ${new URL(url).host}`);
  const bytes = Buffer.from(await response.arrayBuffer());
  writeFileSync(file, bytes);
  return bytes.length;
}

const balance = await call<{ balance: number; frozen: number }>('/user/balance');
console.log(`Tripo balance: ${balance.balance} credits (${balance.frozen} frozen)`);
if (values.check) process.exit(0);
if (balance.balance <= 0) {
  console.error('No Tripo API credits: add some on the Tripo API platform, then run again.');
  process.exit(2);
}

const only = values.only?.split(',');
let context = values.context;
/** Things asked for by name or by world: characters (pets, the player) or props. */
const asked: { id: string; thing: string; compare?: string; character: boolean }[] = [];
if (values.things)
  for (const t of values.things
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean)) {
    // "name:description" names the model for the world ("mermaid") and tells Tripo more.
    const [name, description] = t.includes(':') ? (t.split(':', 2) as [string, string]) : [t, t];
    asked.push({
      id: name.trim().replace(/[^a-z0-9]+/g, '-'),
      thing: description.trim(),
      character: values.characters,
    });
  }
if (values.world) {
  // Built by `pnpm tripo` first; a runtime path, so type-checking doesn't need the build.
  const built: string = '../packages/coder-agent/dist/world-build.js';
  const { worldMissingArt } = (await import(built)) as {
    worldMissingArt: (world: unknown) => { thing: string; character: boolean }[];
  };
  const world = JSON.parse(readFileSync(values.world, 'utf8')) as { title?: string };
  context ??= world.title && `a kids' world called ${world.title}`;
  for (const m of worldMissingArt(world))
    asked.push({ id: m.thing.replace(/[^a-z0-9]+/g, '-'), thing: m.thing, character: m.character });
}
const limit = values.limit ? Number(values.limit) : Infinity;
const chosen = (
  asked.length ? asked : only ? CHARACTERS.filter((c) => only.includes(c.id)) : CHARACTERS
).slice(0, limit);
const animate = !values['no-animate'] && !asked.length;
console.log(`${chosen.length} to make: ${chosen.map((c) => c.id).join(', ')}`);
const date = new Date().toISOString().slice(0, 10);
const outDir = join(root, 'benchmark', 'tripo', date);
const glbDir = join(outDir, 'models');
mkdirSync(glbDir, { recursive: true });

interface Result {
  id: string;
  prompt: string;
  ok: boolean;
  credits: number;
  seconds: number;
  files: Record<string, { bytes: number; host: string }>;
  /** Finished task ids, so a failed download can be retried without paying again. */
  tasks: Record<string, string>;
  error?: string;
}
const resultsFile = join(outDir, 'results.json');
/** Earlier runs today (other characters or styles), kept. */
const earlier: Result[] = existsSync(resultsFile)
  ? (JSON.parse(readFileSync(resultsFile, 'utf8')) as { results: Result[] }).results
  : [];
const results: Result[] = [];
const save = () => {
  const ids = new Set(results.map((r) => r.id));
  const all = [...earlier.filter((r) => !ids.has(r.id)), ...results];
  writeFileSync(resultsFile, `${JSON.stringify({ date, results: all }, null, 2)}\n`);
};
/** Makes one thing (or character); up to four run at once. */
async function makeOne(c: (typeof chosen)[number]) {
  const start = Date.now();
  const kind = values.style === 'realistic' ? 'realistic' : 'toy';
  const prompt =
    'character' in c
      ? `${c.thing}${context ? ` for ${context}` : ''}, ${(c.character ? CHARACTER_STYLES : PROP_STYLES)[kind]}`
      : `${c.thing}, ${look.style}`;
  const id = `${c.id}${suffix}`;
  const result: Result = {
    id,
    prompt,
    ok: false,
    credits: 0,
    seconds: 0,
    files: {},
    tasks: {},
  };
  results.push(result);
  try {
    const reused = values.reuse
      ?.split(',')
      .map((pair) => pair.split(':'))
      .find(([key]) => key === id)?.[1];
    console.log(`${id}: ${reused ? 'reusing its model' : 'modeling…'}`);
    const model = reused
      ? await call<Task>(`/task/${reused}`)
      : await run({ type: 'text_to_model', prompt, negative_prompt: look.negative });
    result.tasks.model = model.task_id;
    result.credits += model.consumed_credit ?? 0;
    const url = modelUrl(model);
    result.files.model = {
      bytes: await download(url, join(glbDir, `${id}.glb`)),
      host: new URL(url).host,
    };
    if (animate) {
      console.log(`${id}: rigging…`);
      const rig = await run({
        type: 'animate_rig',
        original_model_task_id: model.task_id,
        out_format: 'glb',
      });
      result.credits += rig.consumed_credit ?? 0;
      result.tasks.rig = rig.task_id;
      for (const name of ANIMATIONS) {
        console.log(`${id}: ${name}…`);
        const anim = await run({
          type: 'animate_retarget',
          original_model_task_id: rig.task_id,
          out_format: 'glb',
          animation: `preset:${name}`,
        });
        result.credits += anim.consumed_credit ?? 0;
        const animUrl = modelUrl(anim);
        result.files[name] = {
          bytes: await download(animUrl, join(glbDir, `${id}-${name}.glb`)),
          host: new URL(animUrl).host,
        };
      }
    }
    result.ok = true;
  } catch (error) {
    result.error = (error as Error).message.slice(0, 400);
    console.error(`${id}: ${result.error}`);
  }
  result.seconds = Math.round((Date.now() - start) / 1000);
  save();
}
const queue = [...chosen];
await Promise.all(
  Array.from({ length: Math.min(4, queue.length) }, async () => {
    for (let c = queue.shift(); c; c = queue.shift()) await makeOne(c);
  }),
);

// Pictures: each generated character (idle pose when animated) beside the closest Kenney animal.
const made = results.filter((r) => r.files.model);
const items = made.flatMap((r) => {
  const c = CHARACTERS.find((x) => r.id === x.id || r.id.startsWith(`${x.id}-`));
  const own = r.files.idle ? `${r.id}-idle` : r.id;
  return [
    { url: `/benchmark/tripo/${date}/models/${own}.glb` },
    // Only the test characters have a Kenney animal to stand beside.
    ...(c ? [{ url: `/assets/packs/kenney-cube-pets/models/${c.compare}.glb` }] : []),
  ];
});
const pictures = items.length ? await renderModels(items) : [];
let next = 0;
for (const r of made) {
  writeFileSync(join(outDir, `${r.id}.png`), pictures[next++]!);
  if (CHARACTERS.some((x) => r.id === x.id || r.id.startsWith(`${x.id}-`)))
    writeFileSync(join(outDir, `${r.id}-kenney.png`), pictures[next++]!);
}

const credits = results.reduce((n, r) => n + r.credits, 0);
const summary = join(outDir, 'RESULTS.md');
if (existsSync(summary))
  console.log('RESULTS.md already exists (it holds the verdict): add the new rows by hand.');
else
  writeFileSync(
    summary,
    [
      `# Tripo character test, ${date}`,
      '',
      `Characters the library lacks, asked for in our cube-pet style${values['no-animate'] ? '' : ', then rigged and animated (idle, walk, run, jump)'}. Each picture is next to the closest Kenney animal. ${credits} credits in all.`,
      '',
      '| Character | Tripo | Kenney | Credits | Time | Notes |',
      '| --- | --- | --- | --- | --- | --- |',
      ...results.map(
        (r) =>
          `| ${r.id} | ${r.files.model ? `<img src="${r.id}.png" width="120">` : '-'} | ${r.files.model ? `<img src="${r.id}-kenney.png" width="120">` : '-'} | ${r.credits} | ${r.seconds}s | ${r.ok ? `${Object.keys(r.files).join(', ')}` : (r.error ?? '')} |`,
      ),
      '',
    ].join('\n'),
  );
console.log(
  `Done: ${results.filter((r) => r.ok).length} of ${results.length}, ${credits} credits. See benchmark/tripo/${date}/RESULTS.md`,
);
