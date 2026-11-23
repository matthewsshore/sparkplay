/**
 * The worlds extensibility test (Stage 4): every world in `benchmark/worlds/` (Tyler's
 * Hometown Pals written in the world format, plus kids' ideas designed with only
 * `docs/worlds/world-designer.md`) must fit the format, and every thing it names is looked up in
 * the model library the way the builder looks up game slots. What isn't found is the art a world
 * player would need; `pnpm worlds:check` writes it all to `benchmark/WORLDS.md`.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { validateWorld, worldThings, type World } from '@sparkplay/spec';
import {
  loadLibrary,
  wordsOf,
  type ModelEntry,
  type ModelLibrary,
  type ModelRef,
} from './models.js';

/** Words that say nothing about which model it is. */
const VAGUE = new Set([
  'big',
  'giant',
  'little',
  'baby',
  'small',
  'tall',
  'old',
  'golden',
  'glowing',
]);

export interface ThingMatch {
  thing: string;
  where: string;
  /** The model it resolves to by its last word, if any. */
  model?: ModelRef;
  /**
   * The model is the thing itself (its name says so: "tree" is `tree-large`), not a stand-in
   * the catalog's words allow for games ("chair" finds a crate, "house" a brick block).
   */
  real?: boolean;
}

export interface WorldReport {
  id: string;
  title: string;
  errors: string[];
  things: ThingMatch[];
  /** Share of distinct things the library has a real model for (0 to 1). */
  coverage: number;
  /** Share with at least a stand-in (0 to 1). */
  standIn: number;
  /** Real models by part of the world (scenery, pets, homes, furniture...). */
  parts: Record<string, { found: number; total: number }>;
  notPossible: string[];
}

/** The part of the world a thing belongs to, for the report. */
export function partOf(where: string): string {
  if (where.startsWith('furniture')) return 'furniture';
  if (where.startsWith('home')) return 'homes';
  if (where.startsWith('activity')) return 'activities';
  if (where === 'pets' || where === 'player' || where === 'coins' || where === 'portals')
    return where;
  if (where.endsWith(' ground')) return 'ground';
  return 'places';
}

/**
 * The model a thing resolves to: one whose words include the thing's last word (a "pine tree" is
 * a tree, a "coral lamp" a lamp), as the builder matches a slot's last word.
 */
export function resolveThing(
  thing: string,
  library: ModelLibrary,
): { model: ModelRef; real: boolean } | undefined {
  const words = wordsOf(thing).filter((w) => !VAGUE.has(w));
  const head = words.at(-1);
  if (!head) return undefined;
  const all = library.packs.flatMap(({ id, catalog }) =>
    catalog.models.map((m): { ref: ModelRef; m: ModelEntry } => ({ ref: `${id}/${m.id}`, m })),
  );
  // The best match: the head word, and more of the other words too.
  const scored = all
    .filter(({ m }) => m.words.includes(head) || m.id.split('-').includes(head))
    .map(({ ref, m }) => {
      const real = m.id.split('-').includes(head);
      // A model named for the thing first ("rock-large-a") beats one that only mentions it
      // ("cliff-block-rock").
      const first = m.id.split('-')[0] === head;
      return {
        ref,
        real,
        score: (real ? 10 : 0) + (first ? 5 : 0) + words.filter((w) => m.words.includes(w)).length,
      };
    })
    .sort((a, b) => b.score - a.score);
  const best = scored[0];
  return best && { model: best.ref, real: best.real };
}

/** Generated models (Tripo, shrunk): one GLB per thing, named after it. */
export const GENERATED_MODELS_DIR = join(
  import.meta.dirname,
  '..',
  '..',
  '..',
  'assets',
  'generated',
  'models',
);

/** The generated model's file name for a thing: its own name, without plurals, or its last word. */
export function generatedModel(thing: string, dir = GENERATED_MODELS_DIR): string | undefined {
  const words = wordsOf(thing);
  for (const name of [
    thing.replace(/[^a-z0-9]+/g, '-'),
    words.join('-'),
    thing.split(/[^a-z0-9]+/).at(-1),
    words.at(-1),
  ])
    if (name && existsSync(join(dir, `${name}.glb`))) return name;
  return undefined;
}

export function checkWorld(
  input: unknown,
  library: ModelLibrary,
  generatedDir = GENERATED_MODELS_DIR,
): WorldReport {
  const result = validateWorld(input);
  const raw = input as Partial<World>;
  if (!result.ok)
    return {
      id: String(raw.id ?? '?'),
      title: String(raw.title ?? '?'),
      errors: result.errors,
      things: [],
      coverage: 0,
      standIn: 0,
      parts: {},
      notPossible: [],
    };
  const world = result.value;
  const things = worldThings(world).map((t): ThingMatch => {
    const generated = generatedModel(t.thing, generatedDir);
    if (generated) return { ...t, model: `generated/${generated}`, real: true };
    const match = resolveThing(t.thing, library);
    return match ? { ...t, ...match } : t;
  });
  const distinct = new Map(things.map((t) => [t.thing, t]));
  const real = [...distinct.values()].filter((t) => t.real).length;
  const any = [...distinct.values()].filter((t) => t.model).length;
  const parts: WorldReport['parts'] = {};
  const seen = new Set<string>();
  for (const t of things) {
    const part = partOf(t.where);
    const key = `${part}:${t.thing}`;
    if (seen.has(key)) continue;
    seen.add(key);
    parts[part] ??= { found: 0, total: 0 };
    parts[part].total++;
    if (t.real) parts[part].found++;
  }
  return {
    id: world.id,
    title: world.title,
    errors: [],
    things,
    coverage: distinct.size ? real / distinct.size : 0,
    standIn: distinct.size ? (any - real) / distinct.size : 0,
    parts,
    notPossible: world.notPossible,
  };
}

export const WORLDS_DIR = join(import.meta.dirname, '..', '..', '..', 'benchmark', 'worlds');

/** Every world in the benchmark folder (not `ideas.json`), checked. */
export function checkWorlds(
  dir = WORLDS_DIR,
  library = loadLibrary(),
  generatedDir = GENERATED_MODELS_DIR,
): WorldReport[] {
  return readdirSync(dir)
    .filter((f) => f.endsWith('.json') && f !== 'ideas.json')
    .sort(
      (a, b) => Number(b === 'hometown.json') - Number(a === 'hometown.json') || a.localeCompare(b),
    )
    .map((f) => checkWorld(JSON.parse(readFileSync(join(dir, f), 'utf8')), library, generatedDir));
}

const PART_ORDER = [
  'player',
  'coins',
  'ground',
  'places',
  'portals',
  'pets',
  'homes',
  'furniture',
  'activities',
];
const pct = (n: number) => `${Math.round(n * 100)}%`;

/** The report as Markdown (`benchmark/WORLDS.md`). */
export function worldsMarkdown(reports: WorldReport[], date: string): string {
  const parts = PART_ORDER.filter((p) => reports.some((r) => r.parts[p]));
  const cell = (r: WorldReport, p: string) =>
    r.parts[p] ? `${r.parts[p].found}/${r.parts[p].total}` : '-';
  const missing = (r: WorldReport) => [
    ...new Set(r.things.filter((t) => !t.real).map((t) => t.thing)),
  ];
  return [
    `# Worlds extensibility test, ${date}`,
    '',
    "Can one world format and one world designer make worlds like Tyler's Hometown Pals for any kid's idea? Each world below is designed with only `docs/worlds/world-designer.md` into the format (`packages/spec/src/world.ts`); `hometown` is Tyler's own world written in it. The check (`pnpm worlds:check`) validates each one and looks up every thing it names: a generated model made for it (`assets/generated/models`, from `pnpm tripo` and `pnpm shrink`), else the model library, as the builder does for games. Until the Director can run it (it needs API credit), the kids' worlds were written by hand from that page alone.",
    '',
    '## Fits the format',
    '',
    ...reports.map(
      (r) =>
        `- **${r.title}** (\`${r.id}\`): ${r.errors.length ? `${r.errors.length} problems: ${r.errors.join('; ')}` : 'fits'}`,
    ),
    '',
    '## Art the library has',
    '',
    'Distinct things each world names, looked up in the library: **real** means a model of that very thing (a "tree" is a tree); a **stand-in** is the nearest model the catalog allows for games (a "chair" finds a crate, a "house" a brick block), which works in a platformer but not in a home you decorate. The parts columns count real models.',
    '',
    `| World | Real | Stand-in | Missing | ${parts.join(' | ')} |`,
    `| --- | --- | --- | --- | ${parts.map(() => '---').join(' | ')} |`,
    ...reports.map(
      (r) =>
        `| ${r.id} | ${pct(r.coverage)} | ${pct(r.standIn)} | ${pct(1 - r.coverage - r.standIn)} | ${parts.map((p) => cell(r, p)).join(' | ')} |`,
    ),
    '',
    '## What each world has no real model for',
    '',
    ...reports.flatMap((r) => [`- **${r.id}**: ${missing(r).join(', ') || 'nothing'}`]),
    '',
    "## What the templates can't do",
    '',
    ...reports
      .filter((r) => r.notPossible.length)
      .flatMap((r) => r.notPossible.map((n) => `- **${r.id}**: ${n}`)),
    '',
  ].join('\n');
}
