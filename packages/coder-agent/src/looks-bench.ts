/**
 * The looks benchmark: 15 kid ideas (benchmark/looks/ideas.json) built as 3D launches through
 * the whole pipeline, with each game's looks score, the judge's notes, the platform's counts
 * and a picture of the game. `pnpm bench:looks` writes a gallery (benchmark/LOOKS.md, with
 * small pictures in benchmark/looks/<date>/) and the raw results, so each quality change can be
 * measured against the last run. The web app's /admin/looks shows the same runs.
 */
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import type { Idea, IdeaResult } from './bench.js';
import { repoRoot } from './manual.js';

export const LOOKS_DIR = join(repoRoot, 'benchmark', 'looks');

export function loadLooksIdeas(file = join(LOOKS_DIR, 'ideas.json')): Idea[] {
  return (JSON.parse(readFileSync(file, 'utf8')) as { ideas: Idea[] }).ideas;
}

/** One game in a looks run, as saved in benchmark/looks/<date>/results.json. */
export interface LooksEntry {
  id: string;
  idea: string;
  title?: string;
  outcome: IdeaResult['outcome'];
  score: number | null;
  notes: string[];
  /** "3 of 4 have models". */
  characters: string;
  scenery: number;
  theme: string | null;
  attempts: number;
  costUsd: number;
  /** The picture's file name in the run's folder. */
  image?: string;
  /**
   * For a game set in a world with a picture (a ready world): how close it is to that picture
   * (the picture-match judge's overall score, 0-10) and why.
   */
  match?: number;
  matchWhy?: string;
}

export interface LooksRun {
  date: string;
  /** Not written to the repo (results are committed). */
  model?: string;
  /** How this run differs from a plain one ("with the Game Director"). */
  variant?: string;
  entries: LooksEntry[];
}

export function looksEntry(idea: Idea, r: IdeaResult): LooksEntry {
  const looks = r.launch?.looks;
  return {
    id: r.id,
    idea: idea.text,
    ...(r.title && { title: r.title }),
    outcome: r.outcome,
    score: looks?.score ?? null,
    notes: looks?.notes ?? [],
    characters: looks
      ? `${looks.facts.characters.withModel} of ${looks.facts.characters.total}`
      : '-',
    scenery: looks?.facts.scenery ?? 0,
    theme: looks?.facts.theme ?? null,
    attempts: r.launch?.attempts ?? 0,
    costUsd: r.costUsd,
  };
}

/**
 * A small picture of a game for the gallery (JPEG, 270 px wide, with ffmpeg; else the PNG as
 * is). Returns the file name, or undefined when there was no screenshot.
 */
export function savePicture(
  cover: string | undefined,
  dir: string,
  id: string,
): string | undefined {
  if (!cover || !existsSync(cover)) return undefined;
  mkdirSync(dir, { recursive: true });
  try {
    execFileSync(
      'ffmpeg',
      [
        '-nostdin',
        '-v',
        'error',
        '-y',
        '-i',
        cover,
        '-vf',
        'scale=270:-1',
        '-q:v',
        '5',
        join(dir, `${id}.jpg`),
      ],
      { stdio: 'ignore' },
    );
    return `${id}.jpg`;
  } catch {
    copyFileSync(cover, join(dir, `${id}.png`));
    return `${id}.png`;
  }
}

/** QA's screenshots of the delivered game (the cover's folder), for the picture-match judge. */
export function matchFrames(cover: string | undefined): string[] {
  if (!cover || !existsSync(cover)) return [];
  const dir = dirname(cover);
  return readdirSync(dir)
    .filter((f) => f.endsWith('.png'))
    .sort()
    .map((f) => join(dir, f))
    .slice(0, 4);
}

/** Earlier runs, oldest first (each folder in benchmark/looks with a results.json). */
export function looksRuns(dir = LOOKS_DIR): LooksRun[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((d) => /^\d{4}-\d{2}-\d{2}/.test(d) && existsSync(join(dir, d, 'results.json')))
    .sort()
    .map((d) => JSON.parse(readFileSync(join(dir, d, 'results.json'), 'utf8')) as LooksRun);
}

const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

/** Mean looks score of the games that were built. */
export function meanScore(run: LooksRun): number | null {
  return mean(run.entries.flatMap((e) => (e.score === null ? [] : [e.score])));
}

/** The gallery as Markdown (pictures linked from benchmark/looks/<folder>/). */
export function looksMarkdown(run: LooksRun, folder: string, previous?: LooksRun): string {
  const built = run.entries.filter((e) => e.outcome === 'pass');
  const avg = meanScore(run);
  // Compare like with like: the last run's score on the same games (a run may build only some).
  const ids = new Set(run.entries.map((e) => e.id));
  const same = previous && { ...previous, entries: previous.entries.filter((e) => ids.has(e.id)) };
  const before = same ? meanScore(same) : null;
  const avgSame = same
    ? meanScore({
        ...run,
        entries: run.entries.filter((e) => same.entries.some((p) => p.id === e.id)),
      })
    : null;
  const cost = run.entries.reduce((n, e) => n + e.costUsd, 0);
  const matched = run.entries.flatMap((e) => (e.match === undefined ? [] : [e.match]));
  const cell = (s: string) => s.replace(/\|/g, '/').replace(/\s+/g, ' ');
  const rows = [...run.entries]
    .sort((a, b) => (b.score ?? -1) - (a.score ?? -1))
    .map((e) => {
      const pic = e.image ? `<img src="looks/${folder}/${e.image}" width="135">` : '(no picture)';
      const score =
        e.score === null ? (e.outcome === 'pass' ? '?' : e.outcome) : `**${e.score}**/10`;
      const notes = e.notes.length ? e.notes.map(cell).join('<br>') : '';
      const match =
        e.match === undefined
          ? '-'
          : `**${e.match}**/10${e.matchWhy ? `<br>${cell(e.matchWhy)}` : ''}`;
      return `| ${pic} | **${cell(e.title ?? e.id)}**<br>${cell(e.idea)} | ${score} | ${match} | ${e.characters} | ${e.scenery}${e.theme ? ` (${e.theme})` : ''} | ${e.attempts} | $${e.costUsd.toFixed(2)} | ${notes} |`;
    });
  return [
    '# Looks benchmark',
    '',
    `Run on ${run.date} with \`pnpm bench:looks\`${run.variant ? `, ${run.variant}` : ''}: ${run.entries.length} kid ideas built as 3D launches, best looking first. A score is QA's looks judge (0-10: place, characters, scenery, arrangement, polish) on the game a kid would get, after the build's looks attempt. Picture match is how close a game set in a ready world is to that world's picture (0-10, \`picture-match.ts\`).`,
    '',
    `- Built: ${built.length} of ${run.entries.length}`,
    `- Mean looks score: ${avg === null ? '-' : avg.toFixed(1)}`,
    ...(before !== null && previous && avgSame !== null
      ? [
          `- The same ${same!.entries.length} games: ${avgSame.toFixed(1)} now, ${before.toFixed(1)} on ${previous.date}`,
        ]
      : []),
    ...run.entries
      .filter((e) => same?.entries.some((p) => p.id === e.id))
      .map((e) => {
        const was = same!.entries.find((p) => p.id === e.id)!.score;
        return `  - ${e.title ?? e.id}: ${was ?? '-'} → ${e.score ?? '-'}`;
      }),
    ...(matched.length
      ? [
          `- Picture match (games set in a world with a picture): ${(matched.reduce((a, b) => a + b, 0) / matched.length).toFixed(1)} over ${matched.length}`,
        ]
      : []),
    `- At or above the bar (7): ${run.entries.filter((e) => (e.score ?? 0) >= 7).length}`,
    `- Cost: $${cost.toFixed(2)}`,
    '',
    '| Picture | Game | Looks | Picture match | Characters with models | Scenery | Tries | Cost | Judge notes |',
    '| --- | --- | --- | --- | --- | --- | --- | --- | --- |',
    ...rows,
    '',
  ].join('\n');
}
