import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { GameDesign, GameSpec } from '@sparkplay/spec';
import { openDb, type Db } from '@/db/client';
import { builds, games, kids, parents } from '@/db/schema';
import type { Builder, BuildJob, BuildOutput, GameSource } from './builder';
import { fakeBuilder, pickReferenceGame } from './fake';
import { buildConcurrency, chooseBuilder } from './index';
import { realBuilder, type CoderAgent } from './real';
import { BuildRunner, listVersions, requestBuild } from './runner';
import { bundleKey, localBundleStore } from './store';

const repo = join(import.meta.dirname, '../../../..');
const spec = JSON.parse(
  readFileSync(join(repo, 'packages/spec/examples/dragon-star-dash.json'), 'utf8'),
) as GameSpec;
const withMovement = (movement: string, win?: object): GameSpec => {
  const s = structuredClone(spec) as unknown as {
    core: { movement: { value: string }; win: { value: object } };
  };
  s.core.movement.value = movement;
  if (win) s.core.win.value = win;
  return s as unknown as GameSpec;
};

/** Reference games with a tiny "production build" each, like after `pnpm build`. */
function referenceFixture(): string {
  const root = mkdtempSync(join(tmpdir(), 'ref-games-'));
  for (const game of [
    'dragon-star-dash',
    'fox-forest',
    'robo-rush',
    'bunny-garden-dash',
    'cat-vs-broccoli',
    'blank',
  ]) {
    mkdirSync(join(root, game, 'dist'), { recursive: true });
    mkdirSync(join(root, game, 'src'), { recursive: true });
    writeFileSync(join(root, game, 'dist', 'index.html'), `<title>${game}</title>`);
    writeFileSync(join(root, game, 'src', 'manifest.json'), JSON.stringify({ title: game }));
  }
  writeFileSync(join(root, 'cat-vs-broccoli', 'src', 'scripts.ts'), 'export const scripts = {};\n');
  return root;
}

let db: Db;
// PGlite starts a WebAssembly Postgres: slow when several test files start at once.
beforeAll(async () => {
  db = await openDb();
}, 60_000);
afterAll(async () => {
  await db.$client.close();
});

let n = 0;
async function newGame(status: 'draft' | 'launched' = 'draft') {
  const [parent] = await db
    .insert(parents)
    .values({ email: `b${n++}@example.test`, displayName: 'P' })
    .returning();
  const [kid] = await db
    .insert(kids)
    .values({ parentId: parent!.id, name: 'Ari', age: 8 })
    .returning();
  const [game] = await db
    .insert(games)
    .values({ kidId: kid!.id, title: 'Dragon Star Dash', status })
    .returning();
  return game!;
}

/** A builder that records its jobs and answers with `output` (or waits for `release`). */
function spyBuilder(output: (job: BuildJob) => BuildOutput | Promise<BuildOutput>) {
  const jobs: BuildJob[] = [];
  const builder: Builder = {
    name: 'fake',
    async build(job) {
      jobs.push(job);
      return output(job);
    },
  };
  return { builder, jobs };
}

function setup(builder: Builder) {
  const store = localBundleStore(mkdtempSync(join(tmpdir(), 'bundles-')));
  const events: string[] = [];
  const lines: string[] = [];
  const runner = new BuildRunner({
    db,
    builder,
    store,
    onEvent: (e) => events.push(e.progress ? `${e.status}:${e.progress.stage}` : e.status),
    log: (line) => lines.push(line),
  });
  return { store, runner, events, lines };
}

describe('fake builder', () => {
  it.each([
    ['flying', undefined, 'dragon-star-dash'],
    ['platformer', undefined, 'fox-forest'],
    ['auto-runner', undefined, 'robo-rush'],
    ['top-down', undefined, 'bunny-garden-dash'],
    ['top-down', { type: 'survive', seconds: 60 }, 'cat-vs-broccoli'],
    ['tap-to-move', undefined, 'bunny-garden-dash'],
    ['top-down', { type: 'just-play' }, 'pup-park-3d'],
  ])('picks a reference game for %s movement', (movement, win, game) => {
    expect(pickReferenceGame(withMovement(movement, win))).toBe(game);
  });

  it('picks only flat games for a flat plan ("Flat, like a drawing")', () => {
    const flat = (movement: string, win?: object): GameSpec => {
      const s = withMovement(movement, win);
      return { ...s, flavor: { ...s.flavor, view: { value: '2d', source: 'kid', locked: false } } };
    };
    expect(pickReferenceGame(flat('top-down', { type: 'just-play' }))).toBe('bunny-garden-dash');
    expect(pickReferenceGame(flat('platformer'))).toBe('fox-forest');
  });

  it('returns the reference game build with progress, and its source', async () => {
    const root = referenceFixture();
    const stages: string[] = [];
    const out = await fakeBuilder({ referenceRoot: root }).build({
      kind: 'sneak-peek',
      spec: withMovement('top-down', { type: 'survive', seconds: 60 }),
      workDir: tmpdir(),
      onProgress: (p) => stages.push(p.stage),
    });
    expect(out).toMatchObject({ ok: true, attempts: 1, costUsd: 0 });
    expect(out.bundleDir).toBe(join(root, 'cat-vs-broccoli', 'dist'));
    expect(out.source?.scripts).toContain('scripts');
    expect(stages).toEqual(['building', 'testing', 'packing']);
  });

  it('explains when the reference games are not built', async () => {
    const out = await fakeBuilder({ referenceRoot: mkdtempSync(join(tmpdir(), 'empty-')) }).build({
      kind: 'launch',
      spec,
      workDir: tmpdir(),
      onProgress: () => {},
    });
    expect(out.ok).toBe(false);
    expect(out.error).toMatch(/pnpm build/);
  });
});

describe('choosing a builder', () => {
  it('is fake unless real builds are asked for and a key is set', () => {
    expect(chooseBuilder({}).name).toBe('fake');
    expect(chooseBuilder({ ANTHROPIC_API_KEY: 'k' }).name).toBe('fake');
    const noKey = chooseBuilder({ SPARKPLAY_BUILDER: 'real' });
    expect(noKey.name).toBe('fake');
    expect(noKey.reason).toMatch(/no API key/);
    expect(
      chooseBuilder({ SPARKPLAY_BUILDER: 'real', SPARKPLAY_ANTHROPIC_API_KEY: 'k' }).name,
    ).toBe('real');
    expect(chooseBuilder({ SPARKPLAY_BUILDER: 'rael' }).reason).toMatch(/Unknown/);
  });
});

describe('bundle store', () => {
  it('stores a build and its source under a key', () => {
    const root = referenceFixture();
    const store = localBundleStore(mkdtempSync(join(tmpdir(), 'store-')));
    const source: GameSource = { manifest: { title: 'x' } as GameSource['manifest'], scripts: 'a' };
    store.put('game-1/build-1', join(root, 'blank', 'dist'), source);
    expect(store.has('game-1/build-1')).toBe(true);
    expect(readFileSync(join(store.distDir('game-1/build-1'), 'index.html'), 'utf8')).toContain(
      'blank',
    );
    expect(store.source('game-1/build-1')).toEqual(source);
    expect(store.has('game-1/other')).toBe(false);
  });

  it('refuses keys that could escape the store, and builds without index.html', () => {
    const store = localBundleStore(mkdtempSync(join(tmpdir(), 'store-')));
    for (const key of ['../x', 'a/../../b', '/etc', 'A B', ''])
      expect(() => store.distDir(key)).toThrow(/Bad bundle key/);
    expect(() =>
      store.put('a/b', mkdtempSync(join(tmpdir(), 'nothing-')), {
        manifest: {} as GameSource['manifest'],
      }),
    ).toThrow(/index.html/);
  });
});

describe('build runner', () => {
  it('sneak peek -> launch -> edit, each a new version that moves the game on', async () => {
    const root = referenceFixture();
    const fake = fakeBuilder({ referenceRoot: root });
    const spy = spyBuilder((job) => fake.build(job));
    const { runner, store, events } = setup(spy.builder);
    const game = await newGame();

    const peek = await requestBuild(db, runner, { gameId: game.id, kind: 'sneak-peek', spec });
    expect(peek.build?.status).toBe('queued');
    await runner.idle();
    let [g] = await db.select().from(games).where(eq(games.id, game.id));
    expect(g!.status).toBe('sneak-peek');
    expect(events).toEqual([
      'running',
      'running:building',
      'running:testing',
      'running:packing',
      'passed',
    ]);

    await requestBuild(db, runner, { gameId: game.id, kind: 'launch', spec });
    await runner.idle();
    [g] = await db.select().from(games).where(eq(games.id, game.id));
    expect(g!.status).toBe('launched');
    expect(g!.launchSpec?.core.movement.value).toBe('flying');
    // The launch extends the approved sneak peek.
    expect(spy.jobs[1]!.base?.manifest).toEqual({ title: 'dragon-star-dash' });

    const edit = await requestBuild(db, runner, {
      gameId: game.id,
      kind: 'edit',
      spec,
      request: 'make the music spooky',
    });
    await runner.idle();
    expect(spy.jobs[2]).toMatchObject({ kind: 'edit', request: 'make the music spooky' });
    expect(spy.jobs[2]!.base).toBeDefined();

    const list = await listVersions(db, game.id);
    expect(list.map((v) => [v.number, v.kind])).toEqual([
      [1, 'sneak-peek'],
      [2, 'launch'],
      [3, 'edit'],
    ]);
    expect(list[2]!.bundleKey).toBe(bundleKey(game.id, edit.build!.id));
    expect(store.has(list[2]!.bundleKey)).toBe(true);
    const [b] = await db.select().from(builds).where(eq(builds.id, edit.build!.id));
    expect(b).toMatchObject({ status: 'passed', attempts: 1, costUsd: 0 });
    expect(b!.startedAt).toBeInstanceOf(Date);
    expect(b!.finishedAt).toBeInstanceOf(Date);
  });

  it('refuses builds that do not fit the game state', async () => {
    const { runner } = setup(spyBuilder(() => ({ ok: false, attempts: 0, costUsd: 0 })).builder);
    const draft = await newGame();
    expect(
      (await requestBuild(db, runner, { gameId: draft.id, kind: 'edit', spec, request: 'x' }))
        .error,
    ).toMatch(/Only a launched game/);
    const launched = await newGame('launched');
    expect(
      (await requestBuild(db, runner, { gameId: launched.id, kind: 'launch', spec })).error,
    ).toMatch(/already launched/);
    expect(
      (await requestBuild(db, runner, { gameId: launched.id, kind: 'edit', spec, request: ' ' }))
        .error,
    ).toMatch(/needs a request/);
    expect(
      (await requestBuild(db, runner, { gameId: crypto.randomUUID(), kind: 'launch', spec })).error,
    ).toMatch(/not found/);
    await runner.idle();
  });

  it('builds one job per game at a time', async () => {
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    const root = referenceFixture();
    const { runner } = setup(
      spyBuilder(async (job) => {
        job.onProgress({ stage: 'building', message: 'Building your game' });
        await gate;
        return fakeBuilder({ referenceRoot: root }).build(job);
      }).builder,
    );
    const game = await newGame();
    const first = await requestBuild(db, runner, { gameId: game.id, kind: 'sneak-peek', spec });
    expect(
      (await requestBuild(db, runner, { gameId: game.id, kind: 'launch', spec })).error,
    ).toMatch(/already being built/);
    // The database also refuses a second active build (the check above can race).
    await expect(
      db.insert(builds).values({ gameId: game.id, kind: 'launch', spec }),
    ).rejects.toThrow();
    await new Promise((r) => setTimeout(r, 20));
    expect(runner.progress(first.build!.id)).toMatchObject({ stage: 'building' });
    release();
    await runner.idle();
    expect(runner.progress(first.build!.id)).toBeUndefined();
  });

  it('logs each step, and why a build failed', async () => {
    const game = await newGame();
    const failing = setup(
      spyBuilder((job) => {
        job.onProgress({ stage: 'building', message: 'Building your game', attempt: 1 });
        job.onProgress({ stage: 'building', message: 'Building your game', attempt: 1 });
        job.onProgress({ stage: 'fixing', message: 'Fixing a few things', attempt: 2 });
        return {
          ok: false,
          attempts: 2,
          costUsd: 0.86,
          error: 'The game did not pass QA after every attempt.',
          qaReport: {
            failures: [
              { severity: 'major', message: 'Scenario "collect 20" failed at step 37.' },
              { severity: 'minor', message: 'Low frame rate.' },
            ],
          },
        };
      }).builder,
    );
    await requestBuild(db, failing.runner, { gameId: game.id, kind: 'sneak-peek', spec });
    await failing.runner.idle();
    const lines = failing.lines.map((l) =>
      l.replace(/\d+m\d{2}s/g, 'T').replace(/build \w{8}/g, 'build ID'),
    );
    expect(lines).toEqual([
      '[build ID sneak-peek] started (fake builder)',
      '[build ID sneak-peek] Building your game (attempt 1) · T',
      '[build ID sneak-peek] Fixing a few things (attempt 2) · T',
      '[build ID sneak-peek] FAILED after T, 2 attempts, $0.86: The game did not pass QA after every attempt.\n[build ID sneak-peek]   - Scenario "collect 20" failed at step 37.',
    ]);
  });

  it('records failures and crashes without making a version', async () => {
    const game = await newGame();
    const failing = setup(
      spyBuilder(() => ({
        ok: false,
        attempts: 3,
        costUsd: 1.25,
        error: 'QA failed',
        qaReport: { pass: false },
      })).builder,
    );
    const failed = await requestBuild(db, failing.runner, {
      gameId: game.id,
      kind: 'sneak-peek',
      spec,
    });
    await failing.runner.idle();
    const [f] = await db.select().from(builds).where(eq(builds.id, failed.build!.id));
    expect(f).toMatchObject({
      status: 'failed',
      error: 'QA failed',
      attempts: 3,
      costUsd: 1.25,
      qaReport: { pass: false },
    });

    const crashing = setup(
      spyBuilder(() => {
        throw new Error('boom');
      }).builder,
    );
    const crashed = await requestBuild(db, crashing.runner, {
      gameId: game.id,
      kind: 'sneak-peek',
      spec,
    });
    await crashing.runner.idle();
    const [c] = await db.select().from(builds).where(eq(builds.id, crashed.build!.id));
    expect(c).toMatchObject({ status: 'failed', error: 'The builder crashed: boom' });
    expect(await listVersions(db, game.id)).toEqual([]);
    const [g] = await db.select().from(games).where(eq(games.id, game.id));
    expect(g!.status).toBe('draft');
  });

  it('after a restart, fails interrupted builds and resumes queued ones', async () => {
    const running = await newGame();
    const queued = await newGame();
    const [interrupted] = await db
      .insert(builds)
      .values({ gameId: running.id, kind: 'sneak-peek', spec, status: 'running' })
      .returning();
    const [waiting] = await db
      .insert(builds)
      .values({ gameId: queued.id, kind: 'sneak-peek', spec })
      .returning();
    const { runner } = setup(fakeBuilder({ referenceRoot: referenceFixture() }));
    const recovered = await runner.recover();
    expect(recovered.failed).toBeGreaterThanOrEqual(1);
    expect(recovered.resumed).toBeGreaterThanOrEqual(1);
    await runner.idle();
    const [i] = await db.select().from(builds).where(eq(builds.id, interrupted!.id));
    const [w] = await db.select().from(builds).where(eq(builds.id, waiting!.id));
    expect(i).toMatchObject({ status: 'failed', error: 'Interrupted by a server restart.' });
    expect(w!.status).toBe('passed');
  });
});

describe('real builder (with a fake coder agent)', () => {
  const manifest = { title: 'Built' } as GameSource['manifest'];
  const result = (ok: boolean) => ({
    ok,
    gameId: 'g',
    gameDir: '/tmp/game',
    manifest,
    scripts: 'export {}',
    report: { pass: ok },
    attempts: [{}, {}],
    totals: { costUsd: 0.8, durationMs: 1, usage: {} },
    messages: [],
    logPath: '',
  });

  function agent(ok = true, template = false) {
    const calls: { fn: string; options: Record<string, unknown> }[] = [];
    const coder = {
      sandboxQaRunner: () => () => Promise.resolve({ report: { pass: true }, durationMs: 1 }),
      buildFromTemplate: (options: Record<string, unknown>) => {
        calls.push({ fn: 'template', options });
        return Promise.resolve(
          template
            ? {
                ok: true,
                template: 'meadow-3d',
                gameDir: '/tmp/template',
                manifest,
                report: { pass: true },
              }
            : { ok: false, template: 'meadow-3d' },
        );
      },
      buildGameFromSpec: (options: Record<string, unknown>) => {
        calls.push({ fn: 'build', options });
        const onAttempt = options.onAttempt as (log: object) => void;
        onAttempt({ attempt: 1, request: 'build', qa: { pass: false } });
        onAttempt({ attempt: 2, request: 'fix-qa', qa: { pass: ok } });
        return Promise.resolve(result(ok));
      },
      editGame: (options: Record<string, unknown>) => {
        calls.push({ fn: 'edit', options });
        return Promise.resolve(result(ok));
      },
    } as unknown as CoderAgent;
    return { coder, calls };
  }

  const job = (over: Partial<BuildJob> = {}) => {
    const stages: string[] = [];
    return {
      stages,
      job: {
        kind: 'launch' as const,
        spec,
        workDir: mkdtempSync(join(tmpdir(), 'real-')),
        onProgress: (p: { stage: string }) => stages.push(p.stage),
        ...over,
      },
    };
  };

  it('runs the build loop, then the production build', async () => {
    const { coder, calls } = agent();
    const bundled: string[] = [];
    const builder = realBuilder({
      agent: () => Promise.resolve(coder),
      model: () => Promise.resolve({} as never),
      repoRoot: '/repo',
      shipped: () => Promise.resolve({ ok: true }),
      bundle: (gameDir, outDir) => {
        bundled.push(`${gameDir} -> ${outDir}`);
        return Promise.resolve();
      },
    });
    const peek: GameSource = { manifest: { title: 'Peek' } as GameSource['manifest'] };
    const { job: j, stages } = job({ base: peek });
    const out = await builder.build(j);
    expect(out).toMatchObject({ ok: true, attempts: 2, costUsd: 0.8, qaReport: { pass: true } });
    expect(out.source).toEqual({ manifest, scripts: 'export {}' });
    expect(out.bundleDir).toBe(join(j.workDir, 'dist'));
    expect(calls[0]!.options).toMatchObject({ mode: 'launch', approvedPeek: peek });
    // Games are written inside the repo (a temp folder outside it can't build), one id per build.
    expect(calls[0]!.options).toMatchObject({
      root: join('/repo', 'games', 'generated'),
      id: expect.stringMatching(/^web-[a-z0-9-]+$/) as string,
    });
    expect(bundled).toEqual([`/tmp/game -> ${join(j.workDir, 'dist')}`]);
    expect(stages).toEqual(['building', 'fixing', 'testing', 'packing']);
  });

  it("hands the production build the build's QA folders (to reuse QA's own build)", async () => {
    const { coder } = agent();
    const repoRoot = mkdtempSync(join(tmpdir(), 'real-repo-'));
    const build = coder.buildGameFromSpec.bind(coder);
    coder.buildGameFromSpec = (options) => {
      for (const attempt of ['attempt-1', 'attempt-2'])
        mkdirSync(join(options.root!, '.builds', options.id!, attempt), { recursive: true });
      return build(options);
    };
    const seen: (readonly string[])[] = [];
    const builder = realBuilder({
      agent: () => Promise.resolve(coder),
      model: () => Promise.resolve({} as never),
      repoRoot,
      shipped: () => Promise.resolve({ ok: true }),
      bundle: (_gameDir, _outDir, qaWorkDirs) => {
        seen.push(qaWorkDirs);
        return Promise.resolve();
      },
    });
    const { job: j } = job();
    expect(await builder.build(j)).toMatchObject({ ok: true });
    expect(seen[0]!.map((d) => d.split('/').pop()).sort()).toEqual(['attempt-1', 'attempt-2']);
  });

  it('passes the design to the build loop and says when it makes the game look better', async () => {
    const calls: Record<string, unknown>[] = [];
    const coder = {
      buildGameFromSpec: (options: Record<string, unknown>) => {
        calls.push(options);
        const onAttempt = options.onAttempt as (log: object) => void;
        // Works, but looks bare: one more attempt to look better.
        onAttempt({ attempt: 1, request: 'build', qa: { pass: true, looks: { score: 5 } } });
        onAttempt({
          attempt: 2,
          request: 'improve-looks',
          qa: { pass: true, looks: { score: 7 } },
        });
        return Promise.resolve(result(true));
      },
      editGame: () => Promise.reject(new Error('no edits')),
    } as unknown as CoderAgent;
    const builder = realBuilder({
      agent: () => Promise.resolve(coder),
      model: () => Promise.resolve({} as never),
      repoRoot: '/repo',
      shipped: () => Promise.resolve({ ok: true }),
      bundle: () => Promise.resolve(),
    });
    const design = { concept: 'A fox jumps.' } as unknown as GameDesign;
    const { job: j, stages } = job({ design });
    await builder.build(j);
    expect(calls[0]).toMatchObject({ design });
    expect(stages).toEqual(['building', 'polishing', 'testing', 'packing']);
  });

  it('uses edit mode for edits', async () => {
    const { coder, calls } = agent();
    const base: GameSource = { manifest: { title: 'Live' } as GameSource['manifest'] };
    const builder = realBuilder({
      agent: () => Promise.resolve(coder),
      model: () => Promise.resolve({} as never),
      repoRoot: '/repo',
      shipped: () => Promise.resolve({ ok: true }),
      bundle: () => Promise.resolve(),
    });
    const out = await builder.build(job({ kind: 'edit', base, request: 'spooky music' }).job);
    expect(out.ok).toBe(true);
    expect(calls[0]).toMatchObject({
      fn: 'edit',
      options: { game: base, request: 'spooky music' },
    });
  });

  it('reports a failed build loop and a failed production build', async () => {
    const failing = realBuilder({
      agent: () => Promise.resolve(agent(false).coder),
      model: () => Promise.resolve({} as never),
      repoRoot: '/repo',
      shipped: () => Promise.resolve({ ok: true }),
      bundle: () => Promise.resolve(),
    });
    const failed = await failing.build(job().job);
    expect(failed).toMatchObject({ ok: false, costUsd: 0.8 });
    expect(failed.error).toMatch(/did not pass QA/);

    const badBundle = realBuilder({
      agent: () => Promise.resolve(agent().coder),
      model: () => Promise.resolve({} as never),
      repoRoot: '/repo',
      shipped: () => Promise.resolve({ ok: true }),
      bundle: () => Promise.reject(new Error('vite exploded\nstack')),
    });
    expect((await badBundle.build(job().job)).error).toBe(
      'The production build failed: vite exploded',
    );
  });

  it('the shipped check: a game whose hosted files show a black screen is never ready', async () => {
    const black = () =>
      Promise.resolve({
        ok: false,
        problem: 'The game that would be hosted stays a blank screen.',
      });
    // An edit that doesn't start fails: the kid keeps the version that works.
    const base: GameSource = { manifest: { title: 'Live' } as GameSource['manifest'] };
    const edit = realBuilder({
      agent: () => Promise.resolve(agent().coder),
      model: () => Promise.resolve({} as never),
      repoRoot: '/repo',
      shipped: black,
      bundle: () => Promise.resolve(),
    });
    const edited = await edit.build(job({ kind: 'edit', base, request: 'more stars' }).job);
    expect(edited.ok).toBe(false);
    expect(edited.error).toMatch(/didn't start: .*blank screen/);

    // A launch gets the guaranteed version, which is checked the same way.
    const { coder, calls } = agent(true, true);
    const checked: string[] = [];
    const launch = realBuilder({
      agent: () => Promise.resolve(coder),
      model: () => Promise.resolve({} as never),
      repoRoot: '/repo',
      shipped: (dir) => {
        checked.push(dir);
        return Promise.resolve(
          checked.length === 1 ? { ok: false, problem: 'blank screen' } : { ok: true },
        );
      },
      bundle: () => Promise.resolve(),
    });
    const launched = await launch.build(job().job);
    expect(launched.ok).toBe(true);
    expect(calls.map((c) => c.fn)).toEqual(['build', 'template']);
    expect(launched.rescue).toMatchObject({ how: 'template' });
    expect(checked).toHaveLength(2);
  });

  it('the rescue: a simpler version that passed says what it made simpler', async () => {
    const coder = {
      buildGameFromSpec: (options: Record<string, unknown>) => {
        expect(options).toMatchObject({ rescue: 2 });
        return Promise.resolve({
          ...result(true),
          simplified: 'you collect the carrots instead of pecking them.',
          failedWith: ["the game couldn't be won"],
        });
      },
    } as unknown as CoderAgent;
    const builder = realBuilder({
      agent: () => Promise.resolve(coder),
      model: () => Promise.resolve({} as never),
      repoRoot: '/repo',
      shipped: () => Promise.resolve({ ok: true }),
      bundle: () => Promise.resolve(),
    });
    const out = await builder.build(job().job);
    expect(out).toMatchObject({
      ok: true,
      rescue: {
        how: 'simpler',
        note: 'you collect the carrots instead of pecking them.',
        failedWith: ["the game couldn't be won"],
      },
    });
  });

  it('the rescue: when even the simpler version fails, the template game passes instead', async () => {
    const { coder, calls } = agent(false, true);
    const bundled: string[] = [];
    const builder = realBuilder({
      agent: () => Promise.resolve(coder),
      model: () => Promise.resolve({} as never),
      repoRoot: '/repo',
      shipped: () => Promise.resolve({ ok: true }),
      bundle: (gameDir) => {
        bundled.push(gameDir);
        return Promise.resolve();
      },
    });
    const { job: j, stages } = job();
    const out = await builder.build(j);
    expect(out).toMatchObject({ ok: true, rescue: { how: 'template' } });
    expect(calls.map((c) => c.fn)).toEqual(['build', 'template']);
    expect(bundled).toEqual(['/tmp/template']);
    expect(stages).toContain('fixing');
    // A sneak peek or an edit is never swapped for a template.
    const edit = agent(false, true);
    const failing = realBuilder({
      agent: () => Promise.resolve(edit.coder),
      model: () => Promise.resolve({} as never),
      repoRoot: '/repo',
      shipped: () => Promise.resolve({ ok: true }),
      bundle: () => Promise.resolve(),
    });
    const base: GameSource = { manifest: { title: 'Live' } as GameSource['manifest'] };
    expect((await failing.build(job({ kind: 'edit', base, request: 'x' }).job)).ok).toBe(false);
    expect(edit.calls.map((c) => c.fn)).toEqual(['edit']);
  });

  it('a background build of the full idea is a few attempts that stop when stuck', async () => {
    const { coder, calls } = agent();
    const builder = realBuilder({
      agent: () => Promise.resolve(coder),
      model: () => Promise.resolve({} as never),
      repoRoot: '/repo',
      shipped: () => Promise.resolve({ ok: true }),
      bundle: () => Promise.resolve(),
    });
    const base: GameSource = { manifest: { title: 'Live' } as GameSource['manifest'] };
    await builder.build(job({ kind: 'edit', base, request: 'full idea', background: true }).job);
    expect(calls[0]!.options).toMatchObject({ maxAttempts: 3, stopWhenStuck: true });
  });

  it('a rescued launch is recorded, and the background build of its full idea starts', async () => {
    const game = await newGame();
    const inner = fakeBuilder({ referenceRoot: referenceFixture() });
    const rescue = { how: 'simpler' as const, note: 'collect them instead.', failedWith: ['x'] };
    const builder: Builder = {
      name: 'fake',
      async build(job) {
        return { ...(await inner.build(job)), rescue };
      },
    };
    const rescued: string[] = [];
    const runner = new BuildRunner({
      db,
      builder,
      store: localBundleStore(mkdtempSync(join(tmpdir(), 'bundles-'))),
      log: () => {},
      afterRescue: (gameId, r) => {
        rescued.push(`${gameId}: ${r.note}`);
        return Promise.resolve();
      },
    });
    const { build } = await requestBuild(db, runner, { gameId: game.id, kind: 'launch', spec });
    await runner.idle();
    const [row] = await db.select().from(builds).where(eq(builds.id, build!.id));
    expect(row).toMatchObject({ status: 'passed', rescue });
    expect(rescued).toEqual([`${game.id}: collect them instead.`]);
  });

  it('starts building while the art is still being made, and the fake builder waits for it before testing', async () => {
    const game = await newGame();
    const order: string[] = [];
    let finishArt: () => void = () => undefined;
    const inner = fakeBuilder({ referenceRoot: referenceFixture() });
    const builder: Builder = {
      name: 'fake',
      build(job) {
        order.push('started');
        // The art is done only once building has started.
        setTimeout(finishArt, 10);
        return inner.build({
          ...job,
          onProgress: (p) => {
            order.push(p.stage);
            job.onProgress(p);
          },
        });
      },
    };
    const lines: string[] = [];
    const runner = new BuildRunner({
      db,
      builder,
      store: localBundleStore(mkdtempSync(join(tmpdir(), 'bundles-'))),
      log: (line) => lines.push(line),
      made: () =>
        new Promise((resolve) => {
          finishArt = () => {
            order.push('art ready');
            resolve({ models: [] });
          };
        }),
    });
    const { build } = await requestBuild(db, runner, { gameId: game.id, kind: 'launch', spec });
    await runner.idle();
    const [row] = await db.select().from(builds).where(eq(builds.id, build!.id));
    expect(row?.status).toBe('passed');
    expect(order).toEqual(['started', 'building', 'art ready', 'testing', 'packing']);
    expect(lines.some((l) => /art ready: 0 made model\(s\)/.test(l))).toBe(true);
  });

  it('art that fails to make never fails the build', async () => {
    const game = await newGame();
    const { builder, jobs } = spyBuilder(async (job) => {
      expect(await job.art).toEqual({});
      return fakeBuilder({ referenceRoot: referenceFixture() }).build(job);
    });
    const lines: string[] = [];
    const runner = new BuildRunner({
      db,
      builder,
      store: localBundleStore(mkdtempSync(join(tmpdir(), 'bundles-'))),
      log: (line) => lines.push(line),
      made: () => Promise.reject(new Error('the 3D maker is down')),
    });
    const { build } = await requestBuild(db, runner, { gameId: game.id, kind: 'launch', spec });
    await runner.idle();
    const [row] = await db.select().from(builds).where(eq(builds.id, build!.id));
    expect(row?.status).toBe('passed');
    expect(jobs).toHaveLength(1);
    expect(lines.some((l) => l.includes('art failed'))).toBe(true);
  });

  it('runs two builds side by side, so a second kid does not wait for the first', async () => {
    const first = await newGame();
    const second = await newGame();
    let running = 0;
    let most = 0;
    const releases: (() => void)[] = [];
    const inner = fakeBuilder({ referenceRoot: referenceFixture() });
    const builder: Builder = {
      name: 'fake',
      async build(job) {
        running++;
        most = Math.max(most, running);
        await new Promise<void>((resolve) => releases.push(resolve));
        running--;
        return inner.build(job);
      },
    };
    const store = localBundleStore(mkdtempSync(join(tmpdir(), 'bundles-')));
    const runner = new BuildRunner({ db, builder, store, concurrency: 2 });
    await requestBuild(db, runner, { gameId: first.id, kind: 'sneak-peek', spec });
    await requestBuild(db, runner, { gameId: second.id, kind: 'sneak-peek', spec });
    for (let i = 0; i < 50 && releases.length < 2; i++) await new Promise((r) => setTimeout(r, 20));
    expect(releases).toHaveLength(2); // Both started before either finished.
    for (const release of releases) release();
    await runner.idle();
    expect(most).toBe(2);
  });
});

describe('build concurrency setting', () => {
  it('defaults to two builds at once, within 1-4', () => {
    expect(buildConcurrency({})).toBe(2);
    expect(buildConcurrency({ SPARKPLAY_BUILD_CONCURRENCY: '1' })).toBe(1);
    expect(buildConcurrency({ SPARKPLAY_BUILD_CONCURRENCY: '9' })).toBe(4);
    expect(buildConcurrency({ SPARKPLAY_BUILD_CONCURRENCY: 'lots' })).toBe(2);
  });
});
