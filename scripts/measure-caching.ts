/**
 * `pnpm bench:caching`
 *
 * Measures what caching the build conversation saves (roadmap C1): builds
 * `packages/spec/examples/dragon-star-dash.json` once on the commit before the caching merge and
 * twice on the merge itself (the second build should read the agent manual from the cache), in a
 * temporary git worktree. Writes each build's result and a table to
 * `benchmark/results/caching-<date>/`. About $2; needs SPARKPLAY_ANTHROPIC_API_KEY and the full
 * git history.
 *
 * Those commits are older than the spend cap in the model client, so `SPARKPLAY_SPEND_CAP_USD`
 * (default 5) is checked between builds here, and each build gets at most 2 attempts.
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { cachingMarkdown, type CachingBuild, type CoderOutput } from './lib/caching.ts';

const BEFORE = '3537cbb';
const AFTER = '5c9a72d';
const BUILDS = [
  { id: 'before', commit: BEFORE },
  { id: 'after-1', commit: AFTER },
  { id: 'after-2', commit: AFTER },
];

const root = join(import.meta.dirname, '..');
const cap = Number(process.env.SPARKPLAY_SPEND_CAP_USD?.trim() || '5');
if (!Number.isFinite(cap) || cap <= 0) {
  console.error("SPARKPLAY_SPEND_CAP_USD isn't an amount like 5.");
  process.exit(2);
}
if (!process.env.SPARKPLAY_ANTHROPIC_API_KEY?.trim()) {
  console.error('Set SPARKPLAY_ANTHROPIC_API_KEY first.');
  process.exit(2);
}

/** Set-up commands don't need the keys, so they don't get them. */
const noKeys = Object.fromEntries(
  Object.entries(process.env).filter(([k]) => !/_API_KEY$/.test(k)),
);
function setUp(command: string, args: string[], cwd: string): void {
  const { status } = spawnSync(command, args, {
    cwd,
    env: noKeys,
    stdio: ['ignore', 'inherit', 'inherit'],
  });
  if (status !== 0) throw new Error(`${command} ${args.join(' ')} failed`);
}

const temp = mkdtempSync(join(tmpdir(), 'sparkplay-caching-'));
const tree = join(temp, 'repo');
const date = new Date().toISOString().slice(0, 10);
const out = join(root, 'benchmark', 'results', `caching-${date}`);
const done: CachingBuild[] = [];
let failed = false;
try {
  setUp('git', ['worktree', 'add', '--detach', tree, BEFORE], root);
  let current = '';
  for (const { id, commit } of BUILDS) {
    const spent = done.reduce((sum, b) => sum + b.result.totals.costUsd, 0);
    if (spent >= cap) {
      console.error(`Stopped before ${id}: $${spent.toFixed(2)} of the $${cap} cap is spent.`);
      failed = true;
      break;
    }
    if (commit !== current) {
      setUp('git', ['checkout', '--detach', commit], tree);
      setUp('pnpm', ['install', '--frozen-lockfile'], tree);
      current = commit;
    }
    const spec = 'packages/spec/examples/dragon-star-dash.json';
    const run = spawnSync(
      'pnpm',
      ['-s', 'coder', '--spec', spec, '--attempts', '2', '--id', `caching-${id}`],
      {
        cwd: tree,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'inherit'],
        maxBuffer: 256 * 1024 * 1024,
      },
    );
    // Exit 1 is a build that failed QA: its usage still counts. Anything else has no result.
    if (run.status !== 0 && run.status !== 1) throw new Error(`The ${id} build stopped.`);
    const result = JSON.parse(run.stdout.slice(run.stdout.indexOf('{'))) as CoderOutput;
    done.push({ id, commit, result });
    mkdirSync(out, { recursive: true });
    writeFileSync(join(out, `${id}.json`), `${JSON.stringify(result, null, 2)}\n`);
    writeFileSync(join(out, 'README.md'), cachingMarkdown(done, date));
  }
} catch (error) {
  console.error((error as Error).message);
  failed = true;
} finally {
  spawnSync('git', ['worktree', 'remove', '--force', tree], { cwd: root });
  rmSync(temp, { recursive: true, force: true });
}
if (done.length > 0) console.log(cachingMarkdown(done, date));
process.exit(failed ? 1 : 0);
