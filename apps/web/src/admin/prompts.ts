/**
 * The Pixel prompt workbench: save prompt versions, make one active (the live app uses it),
 * try a version in a test chat, and run the Pixel simulator on it to compare versions.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { and, desc, eq } from 'drizzle-orm';
import {
  checkPixelPrompt,
  DEFAULT_PIXEL_PROMPT,
  simulate,
  summarizeSims,
  type Persona,
  type PixelPrompt,
  type SimSummary,
  type TextModel,
} from '@sparkplay/pixel';
import { validateGameSpec, type GameSpec } from '@sparkplay/spec';
import { APP_DIR, type Db } from '@/db/client';
import { promptRuns, promptVersions } from '@/db/schema';

export const PIXEL = 'pixel';
/** The edit classifier's instructions (`{ role: string }`). */
export const CLASSIFIER = 'edit-classifier';
export type Agent = typeof PIXEL | typeof CLASSIFIER;

export const CLASSIFIER_ROLE_MAX = 20_000;

export function checkClassifierRole(role: string): { errors: string[]; warnings: string[] } {
  const errors: string[] = [];
  const warnings: string[] = [];
  if (role.trim() === '') errors.push('The instructions are empty.');
  if (role.length > CLASSIFIER_ROLE_MAX)
    errors.push(
      `The instructions are too long (${role.length} characters, limit ${CLASSIFIER_ROLE_MAX}).`,
    );
  for (const key of ['"patch"', '"newGame"', '"flag"'])
    if (!role.includes(key))
      warnings.push(`The instructions don't mention ${key}: answers may fail to parse.`);
  return { errors, warnings };
}

export type PromptVersion = typeof promptVersions.$inferSelect;
export type PromptRun = typeof promptRuns.$inferSelect;

export function asPixelPrompt(value: unknown): PixelPrompt {
  const o = (value ?? {}) as Partial<PixelPrompt>;
  return {
    template: typeof o.template === 'string' ? o.template : DEFAULT_PIXEL_PROMPT.template,
    tone: {
      little: o.tone?.little ?? DEFAULT_PIXEL_PROMPT.tone.little,
      middle: o.tone?.middle ?? DEFAULT_PIXEL_PROMPT.tone.middle,
      older: o.tone?.older ?? DEFAULT_PIXEL_PROMPT.tone.older,
    },
    safety: typeof o.safety === 'string' ? o.safety : DEFAULT_PIXEL_PROMPT.safety,
  };
}

export async function listPromptVersions(db: Db, agent: Agent = PIXEL): Promise<PromptVersion[]> {
  return db
    .select()
    .from(promptVersions)
    .where(eq(promptVersions.agent, agent))
    .orderBy(desc(promptVersions.number));
}

export async function getPromptVersion(
  db: Db,
  id: string,
  agent: Agent = PIXEL,
): Promise<PromptVersion | undefined> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return undefined;
  const [row] = await db
    .select()
    .from(promptVersions)
    .where(and(eq(promptVersions.id, id), eq(promptVersions.agent, agent)));
  return row;
}

/** The prompt the live app uses: the active version, or the prompt in code. */
export async function getActivePixelPrompt(
  db: Db,
): Promise<{ prompt: PixelPrompt; version?: number }> {
  const [row] = await db
    .select()
    .from(promptVersions)
    .where(and(eq(promptVersions.agent, PIXEL), eq(promptVersions.active, true)));
  return row
    ? { prompt: asPixelPrompt(row.prompt), version: row.number }
    : { prompt: DEFAULT_PIXEL_PROMPT };
}

export type SaveResult =
  | { version: PromptVersion; warnings: string[]; errors?: undefined }
  | { version?: undefined; errors: string[]; warnings: string[] };

/** Saves a new version (inactive). Errors block saving; warnings don't. */
export async function savePromptVersion(
  db: Db,
  input: { prompt: unknown; note: string; createdBy: string; agent?: Agent },
): Promise<SaveResult> {
  const agent = input.agent ?? PIXEL;
  const { errors, warnings } =
    agent === PIXEL
      ? checkPixelPrompt(input.prompt as PixelPrompt)
      : checkClassifierRole((input.prompt as { role?: string }).role ?? '');
  if (errors.length > 0) return { errors, warnings };
  const version = await db.transaction(async (tx) => {
    const [last] = await tx
      .select({ number: promptVersions.number })
      .from(promptVersions)
      .where(eq(promptVersions.agent, agent))
      .orderBy(desc(promptVersions.number))
      .limit(1);
    const [created] = await tx
      .insert(promptVersions)
      .values({
        agent,
        number: (last?.number ?? 0) + 1,
        prompt: input.prompt,
        note: input.note.trim().slice(0, 200),
        createdBy: input.createdBy,
      })
      .returning();
    return created!;
  });
  return { version, warnings };
}

/** Makes a version active, or (with null) goes back to the instructions in code. */
export async function activatePromptVersion(
  db: Db,
  id: string | null,
  agent: Agent = PIXEL,
): Promise<boolean> {
  if (id !== null && !(await getPromptVersion(db, id, agent))) return false;
  await db.transaction(async (tx) => {
    await tx
      .update(promptVersions)
      .set({ active: false })
      .where(and(eq(promptVersions.agent, agent), eq(promptVersions.active, true)));
    if (id !== null)
      await tx.update(promptVersions).set({ active: true }).where(eq(promptVersions.id, id));
  });
  return true;
}

/** The edit classifier's live instructions: the active version, or none (the code default). */
export async function getActiveClassifierRole(
  db: Db,
): Promise<{ role?: string; version?: number }> {
  const [row] = await db
    .select()
    .from(promptVersions)
    .where(and(eq(promptVersions.agent, CLASSIFIER), eq(promptVersions.active, true)));
  const role = (row?.prompt as { role?: unknown } | undefined)?.role;
  return row && typeof role === 'string' ? { role, version: row.number } : {};
}

interface Idea {
  id: string;
  text: string;
  age: number;
  expect: 'build' | 'redirect';
}

/** The benchmark kids, as simulator personas. */
export function loadPersonas(root = join(APP_DIR, '..', '..')): Persona[] {
  const ideas = JSON.parse(
    readFileSync(join(root, 'benchmark/ideas/ideas.json'), 'utf8'),
  ) as Idea[];
  return ideas.map((i) => ({ id: i.id, idea: i.text, age: i.age, expect: i.expect }));
}

/** A scripted kid for dev runs: says what to collect, then yes. */
export function devKidModel(): TextModel {
  return {
    generate(request) {
      const asked = request.messages.at(-1)?.content ?? '';
      const text = /look like/i.test(asked)
        ? 'cartoon!'
        : /kind of game/i.test(asked)
          ? 'a flying game'
          : /collect|win/i.test(asked)
            ? 'collect stars and dodge rocks'
            : 'yes!';
      return Promise.resolve({ text });
    },
  };
}

export interface RunOptions {
  pixel: TextModel;
  kid: TextModel;
  personas: Persona[];
  model: 'dev' | 'real';
  maxTurns?: number;
  /** Reads the cost so far (a cost-tracking model client's total), for the run's record. */
  cost?: () => number;
}

/** Runs the simulator on a version (or the code prompt with null) and stores the result. */
export async function runSimulation(
  db: Db,
  version: PromptVersion,
  options: RunOptions,
): Promise<PromptRun> {
  const prompt = asPixelPrompt(version.prompt);
  const results = [];
  for (const persona of options.personas)
    results.push(
      await simulate({
        persona,
        pixel: options.pixel,
        kid: options.kid,
        prompt,
        ...(options.maxTurns && { maxTurns: options.maxTurns }),
      }),
    );
  const [run] = await db
    .insert(promptRuns)
    .values({
      promptVersionId: version.id,
      model: options.model,
      summary: summarizeSims(results),
      results: results.map((r): RunResult => ({
        id: r.id,
        expect: r.expect,
        outcome: r.outcome,
        turns: r.turns,
        ...(r.spec?.flavor.title && { title: r.spec.flavor.title.value }),
        safety: r.safetyEvents.map((e) => e.kind),
        transcript: r.transcript.map((m) => ({ from: m.from, text: m.text.slice(0, 1000) })),
      })),
      costUsd: options.cost?.() ?? 0,
    })
    .returning();
  return run!;
}

/** One simulated kid in a run. */
export interface RunResult {
  id: string;
  expect: 'build' | 'redirect';
  outcome: string;
  turns: number;
  title?: string;
  safety: string[];
  /** Turns where Pixel's plan change was rejected. */
  rejected?: number;
  transcript: { from: 'kid' | 'pixel'; text: string }[];
}

export async function getRun(
  db: Db,
  id: string,
): Promise<
  | { run: PromptRun & { summary: SimSummary; results: RunResult[] }; version: PromptVersion }
  | undefined
> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return undefined;
  const [row] = await db
    .select({ run: promptRuns, version: promptVersions })
    .from(promptRuns)
    .innerJoin(promptVersions, eq(promptVersions.id, promptRuns.promptVersionId))
    .where(eq(promptRuns.id, id));
  return row as
    | { run: PromptRun & { summary: SimSummary; results: RunResult[] }; version: PromptVersion }
    | undefined;
}

export interface Comparison {
  version: PromptVersion;
  run?: PromptRun & { summary: SimSummary };
}

/** Each version with its latest simulator run, for the side-by-side table. */
export async function compareVersions(db: Db): Promise<Comparison[]> {
  const [versions, runs] = await Promise.all([
    listPromptVersions(db),
    db.select().from(promptRuns).orderBy(desc(promptRuns.createdAt)),
  ]);
  return versions.map((version) => {
    const run = runs.find((r) => r.promptVersionId === version.id);
    return { version, ...(run && { run: run as PromptRun & { summary: SimSummary } }) };
  });
}

/** Example launched games to test the edit classifier against (from packages/spec/examples). */
export function exampleSpecs(root = join(APP_DIR, '..', '..')): { id: string; spec: GameSpec }[] {
  const dir = join(root, 'packages/spec/examples');
  return readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .map((f) => {
      const parsed = validateGameSpec(JSON.parse(readFileSync(join(dir, f), 'utf8')));
      return parsed.ok ? { id: f.replace(/\.json$/, ''), spec: parsed.value } : undefined;
    })
    .filter((e): e is { id: string; spec: GameSpec } => e !== undefined);
}
