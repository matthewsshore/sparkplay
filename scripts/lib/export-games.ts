/**
 * What `pnpm export-games` takes off the server: every game kids made, the way it was made, so
 * the builder and QA can be measured on real games instead of invented ideas.
 *
 * Per game: the title and status, each conversation with Pixel (its state, personal information
 * already removed when it was saved), every build (spec, Game Director design, QA report, rescue,
 * error, cost, times) and each version. Plus the games' files: what each shipped version was
 * built from (`bundles/<game>/<build>/source`) and every builder work folder
 * (`games/generated/web-*`, the last attempt of each build, passing or not) and every attempt's QA
 * report and scenarios (`games/generated/.builds/web-*`).
 * Large art and sound files are left out unless asked for (`withModels`).
 *
 * Never exported: parents, emails, kids' names and ages, sign-in data, activity and safety
 * records.
 */
import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { basename, join, relative } from 'node:path';

/** Runs one SQL query and returns its rows. */
export type Query = (sql: string) => Promise<Record<string, unknown>[]>;

export const QUERIES = {
  games: `select id, title, status, launch_spec, started_from, created_at, updated_at
          from games order by created_at`,
  builds: `select id, game_id, kind, status, spec, design, request, qa_report, rescue, background,
           attempts, cost_usd, error, created_at, started_at, finished_at
           from builds order by created_at`,
  versions: `select id, game_id, number, kind, restored_from, build_id, bundle_key, created_at
             from versions order by game_id, number`,
  conversations: `select id, game_id, phase, state, draft, prompt_version, cost_usd, created_at,
                  updated_at from conversations order by created_at`,
} as const;

const HEAVY = /\.(glb|gltf|bin|png|jpe?g|webp|m4a|ogg|mp3|wav)$/i;
const SKIPPED_DIRS = new Set(['node_modules', 'dist', 'dist-test', '.vite']);

/** Whether a game file goes in the export (`rel` is relative to the game folder). */
export function keepFile(rel: string, withModels: boolean): boolean {
  const parts = rel.split(/[\\/]/);
  if (parts.some((p) => SKIPPED_DIRS.has(p))) return false;
  return withModels || !HEAVY.test(rel);
}

function copyGame(from: string, to: string, withModels: boolean): number {
  let bytes = 0;
  const walk = (dir: string): void => {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      const rel = relative(from, path);
      if (statSync(path).isDirectory()) {
        if (!SKIPPED_DIRS.has(name)) walk(path);
      } else if (keepFile(rel, withModels)) {
        mkdirSync(join(to, rel, '..'), { recursive: true });
        cpSync(path, join(to, rel));
        bytes += statSync(path).size;
      }
    }
  };
  walk(from);
  return bytes;
}

/** The QA reports and scenarios of a build's attempts: JSON only, no builds or screenshots. */
function copyReports(from: string, to: string): number {
  let bytes = 0;
  const walk = (dir: string): void => {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) {
        if (!SKIPPED_DIRS.has(name) && !/^build/.test(name)) walk(path);
      } else if (name.endsWith('.json') || basename(dir) === 'code') {
        // Reports, and each attempt's game code (`attempt-N/code/`: manifest, scripts, answer).
        const target = join(to, relative(from, path));
        mkdirSync(join(target, '..'), { recursive: true });
        cpSync(path, target);
        bytes += statSync(path).size;
      }
    }
  };
  walk(from);
  return bytes;
}

/** Server log lines about builds (no other lines: they can hold sign-in details). */
export function buildLogLines(log: string): string[] {
  return log.split('\n').filter((line) => /^\[(build|builds|background)[\] ]/.test(line));
}

export interface ExportOptions {
  query: Query;
  /** The repo root (holds `games/generated`). */
  repo: string;
  /** The web app's data folder (holds `bundles` and `logs`). */
  dataDir: string;
  /** The folder to write. */
  out: string;
  withModels?: boolean;
}

export interface ExportSummary {
  games: number;
  builds: number;
  conversations: number;
  workFolders: number;
  shippedSources: number;
  bytes: number;
}

export async function exportGames(options: ExportOptions): Promise<ExportSummary> {
  const { query, repo, dataDir, out } = options;
  const withModels = options.withModels ?? false;
  mkdirSync(out, { recursive: true });

  const [games, builds, versions, conversations] = await Promise.all([
    query(QUERIES.games),
    query(QUERIES.builds),
    query(QUERIES.versions),
    query(QUERIES.conversations),
  ]);
  const byGame = (rows: Record<string, unknown>[], id: unknown) =>
    rows.filter((r) => r.game_id === id);
  const record = {
    exportedAt: new Date().toISOString(),
    withModels,
    games: games.map((game) => ({
      ...game,
      conversations: byGame(conversations, game.id),
      builds: byGame(builds, game.id),
      versions: byGame(versions, game.id),
    })),
  };
  writeFileSync(join(out, 'games.json'), `${JSON.stringify(record, null, 1)}\n`);

  let bytes = 0;
  let shippedSources = 0;
  for (const version of versions) {
    const key = String(version.bundle_key);
    const from = join(dataDir, 'bundles', key, 'source');
    if (!existsSync(from)) continue;
    bytes += copyGame(from, join(out, 'bundles', key, 'source'), true);
    shippedSources++;
  }

  let workFolders = 0;
  const generated = join(repo, 'games', 'generated');
  if (existsSync(generated))
    for (const name of readdirSync(generated)) {
      const from = join(generated, name);
      if (!name.startsWith('web-') || !statSync(from).isDirectory()) continue;
      bytes += copyGame(from, join(out, 'generated', name), withModels);
      workFolders++;
      // Every attempt's QA report (the database keeps only the last attempt's).
      const attempts = join(generated, '.builds', name);
      if (existsSync(attempts)) bytes += copyReports(attempts, join(out, 'attempts', name));
    }

  const log = join(dataDir, 'logs', 'web.log');
  if (existsSync(log))
    writeFileSync(
      join(out, 'build-log.txt'),
      `${buildLogLines(readFileSync(log, 'utf8')).join('\n')}\n`,
    );

  return {
    games: games.length,
    builds: builds.length,
    conversations: conversations.length,
    workFolders,
    shippedSources,
    bytes,
  };
}
