import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import type { QaReport } from '@sparkplay/qa';
import { GameManifestSchema, GameSpecSchema, type GameManifest } from '@sparkplay/spec';
import type { QaRunner } from './build-loop.js';
import {
  checkEdit,
  editGame,
  editRequestText,
  lockedChanges,
  MAX_EDIT_OPS,
  parseEditAnswer,
  type LaunchedGame,
} from './edit.js';
import { repoRoot } from './manual.js';
import { FakeModelClient } from '@sparkplay/model';

const read = (p: string) => readFileSync(join(repoRoot, p), 'utf8');
const dragonDir = join(repoRoot, 'games/reference/dragon-star-dash');
const manifest: GameManifest = GameManifestSchema.parse(
  JSON.parse(read('games/reference/dragon-star-dash/src/manifest.json')),
);
const scripts = read('games/reference/dragon-star-dash/src/scripts.ts');
const launched: LaunchedGame = { manifest, scripts, dir: dragonDir };
const patchAnswer = (ops: unknown, extra = '') =>
  `Now you have 5 lives!\n\n\`\`\`json\n${JSON.stringify(ops)}\n\`\`\`\n${extra}`;
const fiveLives = [{ op: 'replace', path: '/rules/lives', value: 5 }];

const report = (pass: boolean): QaReport => ({
  gameId: 'x',
  version: 1,
  pass,
  failures: pass
    ? []
    : [{ layer: 'smoke', severity: 'blocker', message: 'Crashed.', suspectedArea: 'scripts' }],
  metrics: { fps: 60, bundleKb: 240, durationMs: 1 },
  layers: [],
});
const qaReturning = (...passes: boolean[]): QaRunner & { dirs: string[] } => {
  const dirs: string[] = [];
  const run = (gameDir: string) => {
    dirs.push(gameDir);
    return Promise.resolve({
      report: report(passes[Math.min(dirs.length, passes.length) - 1]!),
      durationMs: 1,
    });
  };
  return Object.assign(run, { dirs });
};
const roots: string[] = [];
const tempRoot = () => {
  const d = mkdtempSync(join(tmpdir(), 'edit-'));
  roots.push(d);
  return d;
};
afterAll(() => {
  for (const d of roots) rmSync(d, { recursive: true, force: true });
});

describe('lockedChanges', () => {
  const edit = (f: (m: GameManifest) => void) => {
    const m = structuredClone(manifest);
    f(m);
    return lockedChanges(manifest, m);
  };

  it('allows counts, looks and new things that use the same mechanics', () => {
    expect(edit((m) => (m.rules.lives = 5))).toEqual([]);
    expect(edit((m) => (m.title = 'Dragon Star Dash 2'))).toEqual([]);
    expect(edit((m) => (m.entities.moon = structuredClone(m.entities.star!)))).toEqual([]);
  });

  it('flags changes to the locked core', () => {
    expect(edit((m) => (m.controls = 'drag'))).toEqual(['The controls must stay "tap".']);
    expect(edit((m) => (m.player = 'star'))[0]).toMatch(/player must stay "dragon"/);
    expect(edit((m) => (m.rules.win = { type: 'survive', seconds: 60 }))[0]).toMatch(
      /How you win is locked \(collect\)/,
    );
    expect(edit((m) => delete m.rules.lives)).toEqual([
      'The game must keep lives (the count can change).',
    ]);
    expect(edit((m) => (m.rules.timeLimit = 60))).toEqual(["Don't add a time limit."]);
    expect(
      edit((m) => {
        const dragon = m.entities.dragon!;
        dragon.behaviors = dragon.behaviors.map((b) =>
          b.type === 'flying' ? { type: 'top-down' } : b,
        );
      }),
    ).toEqual(['The player must keep moving with "flying".']);
  });
});

describe('parseEditAnswer and checkEdit', () => {
  it('reads a patch, optional scripts and the note for the kid', () => {
    const parsed = parseEditAnswer(
      patchAnswer(fiveLives, '```ts\nexport const scripts = {};\n```'),
    );
    expect(parsed.errors).toEqual([]);
    expect(parsed.patch).toEqual(fiveLives);
    expect(parsed.scripts).toContain('export const scripts');
    expect(parsed.notes).toBe('Now you have 5 lives!');
    expect(checkEdit(launched, parsed)).toMatchObject({
      errors: [],
      manifest: { rules: { lives: 5 } },
    });
  });

  it('explains bad patches', () => {
    expect(parseEditAnswer('no blocks').errors[0]).toMatch(/exactly one ```json block/);
    expect(
      checkEdit(
        launched,
        parseEditAnswer(patchAnswer([{ op: 'replace', path: '/nope', value: 1 }])),
      ).errors[0],
    ).toMatch(/Patch op 0/);
    expect(
      checkEdit(
        launched,
        parseEditAnswer(patchAnswer([{ op: 'replace', path: '/rules/lives', value: 99 }])),
      ).errors[0],
    ).toMatch(/lives/);
    const big = Array.from({ length: MAX_EDIT_OPS + 1 }, () => fiveLives[0]);
    expect(checkEdit(launched, parseEditAnswer(patchAnswer(big))).errors[0]).toMatch(/at most 40/);
  });

  it('shows the coder the launched files and the locked rules', () => {
    const text = editRequestText(launched, 'more lives please');
    expect(text).toContain('<edit_request>\nmore lives please');
    expect(text).toContain('"lives": 3');
    expect(text).toContain('<scripts file="src/scripts.ts">');
    expect(text).toContain('these are locked');
  });
});

describe('editGame', () => {
  it('applies a small patch, keeps the scripts, re-runs the launched scenarios and passes QA', async () => {
    const model = new FakeModelClient(() => patchAnswer(fiveLives));
    const qa = qaReturning(true);
    const result = await editGame({
      game: launched,
      request: 'I want 5 lives',
      model,
      qa,
      root: tempRoot(),
      system: 'manual',
    });
    expect(result.ok).toBe(true);
    expect(result.patch).toEqual(fiveLives);
    expect(result.manifest?.rules.lives).toBe(5);
    expect(result.scriptsChanged).toBe(false);
    expect(result.notes).toBe('Now you have 5 lives!');
    expect(readFileSync(join(result.gameDir!, 'src/scripts.ts'), 'utf8')).toBe(scripts);
    expect(readdirSync(join(result.gameDir!, 'scenarios')).sort()).toEqual(
      readdirSync(join(dragonDir, 'scenarios')).sort(),
    );
    expect(result.attempts).toHaveLength(1);
    expect(result.attempts[0]).toMatchObject({ attempt: 1, request: 'edit', qa: { pass: true } });
    expect(result.totals.costUsd).toBeGreaterThan(0);
    // The launched game is untouched.
    expect(read('games/reference/dragon-star-dash/src/manifest.json')).toContain('"lives": 3');
  });

  it('sends locked-core violations back before running QA', async () => {
    const model = new FakeModelClient((_, call) =>
      call === 0
        ? patchAnswer([{ op: 'replace', path: '/controls', value: 'drag' }])
        : patchAnswer(fiveLives),
    );
    const qa = qaReturning(true);
    const result = await editGame({
      game: launched,
      request: 'x',
      model,
      qa,
      root: tempRoot(),
      system: 'm',
    });
    expect(result.ok).toBe(true);
    expect(result.attempts[0]!.coder.calls).toBe(2);
    expect(model.requests[1]!.messages.at(-1)!.content).toContain('The controls must stay "tap".');
    // Each round caches the manual for an hour and the conversation so far.
    for (const request of model.requests)
      expect(request).toMatchObject({ systemCache: '1h', cacheConversation: true });
    expect(qa.dirs).toHaveLength(1);
  });

  it('fixes with the QA report, as a complete patch against the launched manifest', async () => {
    const model = new FakeModelClient(() => patchAnswer(fiveLives));
    const result = await editGame({
      game: launched,
      request: 'x',
      model,
      qa: qaReturning(false, true),
      root: tempRoot(),
      system: 'm',
    });
    expect(result.ok).toBe(true);
    expect(result.attempts.map((a) => a.request)).toEqual(['edit', 'fix-qa']);
    expect(model.requests[1]!.messages.at(-1)!.content).toContain(
      'complete patch against the launched manifest',
    );
  });

  it('keeps the launched game when the coder cannot make a valid edit', async () => {
    const model = new FakeModelClient(() => 'Sorry.');
    const qa = qaReturning(true);
    const result = await editGame({
      game: launched,
      request: 'x',
      model,
      qa,
      root: tempRoot(),
      system: 'm',
    });
    expect(result.ok).toBe(false);
    expect(result.gameDir).toBeUndefined();
    expect(result.attempts).toHaveLength(1);
    expect(result.attempts[0]!.coder.calls).toBe(3);
    expect(qa.dirs).toHaveLength(0);
  });

  it('rewrites the spec scenarios when the spec changed', async () => {
    const spec = GameSpecSchema.parse(
      JSON.parse(read('packages/spec/examples/dragon-star-dash.json')),
    );
    const dir = 'games/reference/dragon-star-dash/scenarios';
    const list = readdirSync(join(repoRoot, dir)).map(
      (f) => JSON.parse(read(`${dir}/${f}`)) as unknown,
    );
    const qaModel = new FakeModelClient(() => `\`\`\`json\n${JSON.stringify(list)}\n\`\`\``);
    const result = await editGame({
      game: launched,
      request: 'x',
      model: new FakeModelClient(() => patchAnswer(fiveLives)),
      qaModel,
      spec,
      qa: qaReturning(true),
      root: tempRoot(),
      system: 'm',
    });
    expect(result.ok).toBe(true);
    expect(qaModel.requests).toHaveLength(1);
    expect(existsSync(join(result.gameDir!, 'scenarios', 'spec-1.json'))).toBe(true);
  });
});
