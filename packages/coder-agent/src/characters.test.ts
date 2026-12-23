import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { makeCharacter, TRIPO_API } from './characters.js';

/** A fake Tripo: tasks finish on their second check; downloads can fail a few times first. */
function fakeTripo(options: { failDownloads?: number; failTask?: string } = {}) {
  const calls: { url: string; body?: unknown }[] = [];
  const checks = new Map<string, number>();
  let failures = options.failDownloads ?? 0;
  let next = 0;
  const ok = (data: unknown) => Promise.resolve(new Response(JSON.stringify({ code: 0, data })));
  const fetch = (url: string, init?: RequestInit) => {
    const body = typeof init?.body === 'string' ? (JSON.parse(init.body) as unknown) : init?.body;
    calls.push({ url, body });
    if (url.startsWith('https://files.test/')) {
      if (failures-- > 0) return Promise.reject(new TypeError('fetch failed'));
      return Promise.resolve(new Response(url.slice('https://files.test/'.length)));
    }
    const path = url.slice(TRIPO_API.length);
    if (path === '/upload') return ok({ image_token: 'img-1' });
    if (path === '/task') {
      const type = (body as { type: string }).type;
      const id = `${type}-${++next}`;
      return ok({ task_id: id });
    }
    const id = path.replace('/task/', '');
    const n = (checks.get(id) ?? 0) + 1;
    checks.set(id, n);
    if (n < 2) return ok({ task_id: id, status: 'running' });
    if (options.failTask && id.startsWith(options.failTask))
      return ok({ task_id: id, status: 'failed' });
    return ok({
      task_id: id,
      status: 'success',
      consumed_credit: id.startsWith('image_to_model')
        ? 30
        : id.startsWith('animate_rig')
          ? 25
          : 10,
      output: { model: `https://files.test/${id}` },
    });
  };
  return { fetch, calls };
}

describe('making a character from a picture', () => {
  it('models, rigs and animates it with Tripo, then combines the files into one', async () => {
    const tripo = fakeTripo({ failDownloads: 2 });
    const out = mkdtempSync(join(tmpdir(), 'made-'));
    let combined: { model: string; animations: Record<string, string> } | undefined;
    const made = await makeCharacter({
      picture: Buffer.from('png'),
      id: 'purple-mermaid',
      outDir: out,
      animations: ['idle', 'walk'],
      fetch: tripo.fetch,
      pollMs: 0,
      combine: (files, file) => {
        combined = {
          model: readFileSync(files.model, 'utf8'),
          animations: Object.fromEntries(
            Object.entries(files.animations).map(([k, f]) => [k, readFileSync(f, 'utf8')]),
          ),
        };
        writeFileSync(file, 'glb');
        return Promise.resolve();
      },
    });
    const tasks = tripo.calls
      .filter((c) => c.url === `${TRIPO_API}/task`)
      .map((c) => c.body as { type: string; original_model_task_id?: string; animation?: string });
    expect(tasks.map((t) => t.type)).toEqual([
      'image_to_model',
      'animate_rig',
      'animate_retarget',
      'animate_retarget',
    ]);
    expect(tasks[0]).toMatchObject({ file: { type: 'png', file_token: 'img-1' } });
    expect(tasks[1]!.original_model_task_id).toBe('image_to_model-1');
    expect(tasks.slice(2).map((t) => t.animation)).toEqual(['preset:idle', 'preset:walk']);
    // Two dropped downloads were tried again.
    expect(combined).toEqual({
      model: 'image_to_model-1',
      animations: { idle: 'animate_retarget-3', walk: 'animate_retarget-4' },
    });
    expect(made).toMatchObject({ credits: 75, rigged: true });
    expect(made.file).toBe(join(out, 'purple-mermaid.glb'));
  });

  /** A run where one kind of task fails. */
  const failing = (failTask: string, onCredits?: (n: number) => void) =>
    makeCharacter({
      ...(onCredits && { onCredits }),
      picture: Buffer.from('png'),
      id: 'x',
      outDir: mkdtempSync(join(tmpdir(), 'made-')),
      fetch: fakeTripo({ failTask }).fetch,
      pollMs: 0,
      combine: (files, file) => {
        writeFileSync(
          file,
          `${readFileSync(files.model, 'utf8')} ${Object.keys(files.animations).length}`,
        );
        return Promise.resolve();
      },
    });

  it('keeps the paid model when the rig or an animation fails', async () => {
    for (const [task, credits] of [
      ['animate_rig', 30],
      ['animate_retarget', 55],
    ] as const) {
      const counted: number[] = [];
      const made = await failing(task, (n) => counted.push(n));
      expect(counted.reduce((a, b) => a + b, 0)).toBe(credits);
      expect(made).toMatchObject({ rigged: false, credits });
      expect(readFileSync(made.file, 'utf8')).toBe('image_to_model-1 0');
    }
  });

  it('says plainly when Tripo makes no model', async () => {
    await expect(failing('image_to_model')).rejects.toThrow('Tripo image_to_model ended "failed"');
  });
});
