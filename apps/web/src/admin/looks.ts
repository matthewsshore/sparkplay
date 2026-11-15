/**
 * The looks benchmark's runs for the admin gallery (written by `pnpm bench:looks` into
 * benchmark/looks/<folder>/: results.json and a small picture per game). Read straight from the
 * repo; nothing here touches the database.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve, sep } from 'node:path';
import { APP_DIR } from '@/db/client';

export const LOOKS_DIR = join(APP_DIR, '..', '..', 'benchmark', 'looks');

export interface LooksEntry {
  id: string;
  idea: string;
  title?: string;
  outcome: string;
  score: number | null;
  notes: string[];
  characters: string;
  scenery: number;
  theme: string | null;
  attempts: number;
  costUsd: number;
  image?: string;
}

export interface LooksRun {
  folder: string;
  date: string;
  model: string;
  entries: LooksEntry[];
}

const FOLDER = /^\d{4}-\d{2}-\d{2}(-\d+)?$/;
const IMAGE = /^[a-z0-9-]+\.(jpg|png)$/;

/** Every run, newest first. */
export function loadLooksRuns(dir = LOOKS_DIR): LooksRun[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((f) => FOLDER.test(f) && existsSync(join(dir, f, 'results.json')))
    .sort()
    .reverse()
    .map((folder) => ({
      folder,
      ...(JSON.parse(readFileSync(join(dir, folder, 'results.json'), 'utf8')) as Omit<
        LooksRun,
        'folder'
      >),
    }));
}

/** Mean score of the games that were scored. */
export function meanLooks(run: LooksRun): number | null {
  const scores = run.entries.flatMap((e) => (e.score === null ? [] : [e.score]));
  return scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : null;
}

/** The file for a gallery picture, or null for a name that isn't one. */
export function looksImage(folder: string, file: string, dir = LOOKS_DIR): string | null {
  if (!FOLDER.test(folder) || !IMAGE.test(file)) return null;
  const path = resolve(dir, folder, file);
  if (!path.startsWith(resolve(dir) + sep) || !existsSync(path)) return null;
  return path;
}
