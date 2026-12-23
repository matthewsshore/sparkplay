import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { LUDO_API, makeLudoModel } from './ludo.js';

/** A fake Ludo: jobs finish on their second check; downloads can fail a few times first. */
function fakeLudo(
  options: {
    failDownloads?: number;
    failJob?: string[];
    /** What a failed job says. */
    message?: string;
    failTimes?: number;
    dropPolls?: number;
  } = {},
) {
  let failsLeft = options.failTimes ?? Infinity;
  const calls: {
    url: string;
    body: Record<string, unknown> | undefined;
    auth: string | undefined;
  }[] = [];
  const checks = new Map<string, number>();
  const kinds = new Map<string, string>();
  let failures = options.failDownloads ?? 0;
  let drops = options.dropPolls ?? 0;
  let next = 0;
  const json = (data: unknown, status = 200) =>
    Promise.resolve(new Response(JSON.stringify(data), { status }));
  const fetch = (url: string, init?: RequestInit) => {
    const body =
      typeof init?.body === 'string'
        ? (JSON.parse(init.body) as Record<string, unknown>)
        : undefined;
    const auth = (init?.headers as Record<string, string> | undefined)?.authorization;
    calls.push({ url, body, auth });
    if (url.startsWith('https://files.test/')) {
      if (failures-- > 0) return Promise.reject(new TypeError('fetch failed'));
      return Promise.resolve(new Response(url.slice('https://files.test/'.length)));
    }
    const path = url.slice(LUDO_API.length);
    if (init?.method === 'POST') {
      const id = `job-${++next}`;
      kinds.set(id, path === '/assets/3d-model' ? 'model' : String(body?.preset_id));
      return json({ id, status: 'queued' });
    }
    if (drops-- > 0) return Promise.reject(new TypeError('fetch failed'));
    const id = path.replace('/assets/jobs/', '').split('?')[0]!;
    const n = (checks.get(id) ?? 0) + 1;
    checks.set(id, n);
    if (n < 2) return json({ id, status: 'running' });
    const kind = kinds.get(id)!;
    if (options.failJob?.includes(kind) && failsLeft-- > 0)
      return json({ id, status: 'failed', error: { message: options.message ?? 'no' } });
    return json({
      id,
      status: 'succeeded',
      result:
        kind === 'model'
          ? { model_url: 'https://files.test/model' }
          : { animations: [{ glb_url: `https://files.test/${kind}` }] },
    });
  };
  return { fetch, calls };
}

const read = (files: { model: string; animations: Record<string, string> }) => ({
  model: readFileSync(files.model, 'utf8'),
  animations: Object.fromEntries(
    Object.entries(files.animations).map(([k, f]) => [k, readFileSync(f, 'utf8')]),
  ),
});

describe('making a model with Ludo', () => {
  it('models and rigs a character, animates it with presets and combines the files', async () => {
    const ludo = fakeLudo({ failDownloads: 2, dropPolls: 3 });
    const out = mkdtempSync(join(tmpdir(), 'ludo-'));
    let combined: ReturnType<typeof read> | undefined;
    const counted: number[] = [];
    const made = await makeLudoModel({
      onCredits: (n) => counted.push(n),
      picture: Buffer.from('png'),
      id: 'purple-mermaid',
      outDir: out,
      fetch: ludo.fetch,
      pollMs: 0,
      combine: (files, file) => {
        combined = read(files);
        writeFileSync(file, 'glb');
        return Promise.resolve();
      },
    });
    const posts = ludo.calls.filter((c) => c.body);
    expect(posts[0]).toMatchObject({
      url: `${LUDO_API}/assets/3d-model`,
      body: { image: Buffer.from('png').toString('base64'), model: 'hero', rig: true },
    });
    expect(posts.slice(1).map((c) => [c.body?.preset_id, c.body?.in_place])).toEqual([
      ['idle_loop_quaternius', true],
      ['walk_forward', true],
      ['run_forward', true],
      ['jump_full', undefined],
    ]);
    // Each job carries an id from what it asks for: a retry or a restart gets the same job.
    expect(posts[0]?.body?.request_id).toMatch(/^[0-9a-f]{32}$/);
    expect(new Set(posts.map((p) => p.body?.request_id)).size).toBe(posts.length);
    // The rigged model is what gets animated.
    expect(posts[1]?.body?.model).toBe(Buffer.from('model').toString('base64'));
    expect(ludo.calls.every((c) => c.url.startsWith('https://files.test/') || c.auth)).toBe(true);
    expect(combined).toEqual({
      model: 'model',
      animations: {
        idle: 'idle_loop_quaternius',
        walk: 'walk_forward',
        run: 'run_forward',
        jump: 'jump_full',
      },
    });
    expect(made.file).toBe(join(out, 'purple-mermaid.glb'));
    expect(made.credits).toBe(15 + 1 + 4 * 0.5);
    // Told job by job, so credits already used count even if a later step fails.
    expect(counted).toEqual([16, 0.5, 0.5, 0.5, 0.5]);
  });

  it('makes a thing as a cheap unrigged prop', async () => {
    const ludo = fakeLudo();
    let combined: ReturnType<typeof read> | undefined;
    const made = await makeLudoModel({
      picture: Buffer.from('png'),
      id: 'lollipop-tree',
      outDir: mkdtempSync(join(tmpdir(), 'ludo-')),
      rig: false,
      triangles: 1000,
      fetch: ludo.fetch,
      pollMs: 0,
      combine: (files, file) => {
        combined = read(files);
        writeFileSync(file, 'glb');
        return Promise.resolve();
      },
    });
    const posts = ludo.calls.filter((c) => c.body);
    expect(posts).toHaveLength(1);
    // Made near its budget (a small thing: about 1,000 triangles, Ludo's least).
    expect(posts[0]?.body).toEqual({
      image: Buffer.from('png').toString('base64'),
      model: 'prop',
      target_num_faces: 1000,
      texture_size: 1024,
      request_id: expect.stringMatching(/^[0-9a-f]{32}$/) as string,
    });
    expect(combined).toEqual({ model: 'model', animations: {} });
    expect(made.credits).toBe(4);
  });

  it('gives up on a job by the clock, not by how many times it asked', async () => {
    let polls = 0;
    const fetch = (url: string, init?: RequestInit) => {
      if (init?.method === 'POST')
        return Promise.resolve(new Response(JSON.stringify({ id: 'job-1', status: 'queued' })));
      polls++;
      return Promise.resolve(new Response(JSON.stringify({ id: 'job-1', status: 'running' })));
    };
    await expect(
      makeLudoModel({
        picture: Buffer.from('png'),
        id: 'x',
        outDir: mkdtempSync(join(tmpdir(), 'ludo-')),
        rig: false,
        fetch,
        pollMs: 1,
        timeoutMs: 300,
        combine: () => Promise.resolve(),
      }),
    ).rejects.toThrow('took too long');
    // Far more than the 40 tries that used to be the limit.
    expect(polls).toBeGreaterThan(40);
  });

  it('tries a failed job once more, as a new job', async () => {
    const ludo = fakeLudo({ failJob: ['model'], failTimes: 1 });
    const made = await makeLudoModel({
      picture: Buffer.from('png'),
      id: 'shark',
      outDir: mkdtempSync(join(tmpdir(), 'ludo-')),
      rig: false,
      fetch: ludo.fetch,
      pollMs: 0,
      combine: (_, file) => {
        writeFileSync(file, 'glb');
        return Promise.resolve();
      },
    });
    expect(made.file).toMatch(/shark\.glb$/);
    const ids = ludo.calls.filter((c) => c.body).map((c) => c.body?.request_id);
    expect(ids).toHaveLength(2);
    expect(ids[0]).not.toBe(ids[1]);
  });

  /** Makes one with this fake Ludo; gives the result and which files were put together. */
  const make = async (
    ludo: ReturnType<typeof fakeLudo>,
    more: Partial<Parameters<typeof makeLudoModel>[0]> = {},
  ) => {
    const combined: ReturnType<typeof read>[] = [];
    const made = await makeLudoModel({
      picture: Buffer.from('png'),
      id: 'x',
      outDir: mkdtempSync(join(tmpdir(), 'ludo-')),
      fetch: ludo.fetch,
      pollMs: 0,
      combine: (files, file) => {
        combined.push(read(files));
        writeFileSync(file, 'glb');
        return Promise.resolve();
      },
      ...more,
    });
    const posts = ludo.calls.filter((c) => c.body);
    return { made, combined, posts };
  };

  it("keeps the paid model when Ludo can't animate its body", async () => {
    const ludo = fakeLudo({
      failJob: ['idle_loop_quaternius', 'walk_forward', 'run_forward', 'jump_full'],
      message: '3D model is not supported. Animations need a full humanoid skeleton',
    });
    const { made, combined, posts } = await make(ludo);
    expect(readFileSync(made.file, 'utf8')).toBe('glb');
    expect(made.rigged).toBe(false);
    expect(combined).toEqual([{ model: 'model', animations: {} }]);
    // Asked once each (a body it can't animate stays one), and only what was charged is counted.
    expect(posts).toHaveLength(5);
    expect(made.credits).toBe(16);
  });

  it('keeps its rig when only a run or a jump fails, and not without a walk', async () => {
    const noRun = await make(fakeLudo({ failJob: ['run_forward'] }));
    expect(noRun.made.rigged).toBe(true);
    expect(Object.keys(noRun.combined[0]!.animations).sort()).toEqual(['idle', 'jump', 'walk']);
    const noWalk = await make(fakeLudo({ failJob: ['walk_forward'] }));
    expect(noWalk.made.rigged).toBe(false);
    expect(noWalk.combined[0]!.animations).toEqual({});
  });

  it('makes the model alone when the rig fails with it', async () => {
    const ludo = fakeLudo({ failJob: ['model'], failTimes: 1, message: 'Rigging failed' });
    const { made, posts } = await make(ludo);
    expect(made).toMatchObject({ rigged: false, credits: 15 });
    expect(posts.map((p) => p.body?.rig)).toEqual([true, undefined]);
  });

  it('models a creature without a rig as carefully as a rigged one', async () => {
    const { made, posts } = await make(fakeLudo(), { rig: false, moves: true });
    expect(posts).toHaveLength(1);
    expect(posts[0]!.body).toMatchObject({ model: 'hero' });
    expect(posts[0]!.body).not.toHaveProperty('rig');
    expect(made).toMatchObject({ rigged: false, credits: 15 });
  });

  it('says which job failed when there is no model', async () => {
    await expect(make(fakeLudo({ failJob: ['model'] }))).rejects.toThrow('3d-model failed: no');
  });
});
