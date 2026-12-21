import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import type { QaReport } from '@sparkplay/qa';
import {
  FATAL_ERROR,
  loadIdeas,
  resultsMarkdown,
  runBenchmark,
  summarize,
  type Idea,
  type IdeaResult,
} from './bench.js';
import type { QaRunner } from './build-loop.js';
import { draftSpec, DRAFTER_ROLE } from './drafter.js';
import { repoRoot } from './manual.js';
import { FakeModelClient, SpendCapError, type ModelRequest } from '@sparkplay/model';

const read = (p: string) => readFileSync(join(repoRoot, p), 'utf8');
const specJson = read('packages/spec/examples/dragon-star-dash.json');
const manifest = read('games/reference/dragon-star-dash/src/manifest.json');
const scripts = read('games/reference/dragon-star-dash/src/scripts.ts');
const coderAnswer = `Done.\n\n\`\`\`json\n${manifest}\n\`\`\`\n\n\`\`\`ts\n${scripts}\`\`\`\n`;
const textOf = (c: ModelRequest['messages'][number]['content']) =>
  typeof c === 'string' ? c : c.map((b) => (b.type === 'text' ? b.text : '')).join('');
const json = (s: string) => `\`\`\`json\n${s}\n\`\`\``;

/** Drafter answers by idea; the coder always builds Dragon Star Dash. */
function fakeModel(drafts: Record<string, string>) {
  return new FakeModelClient((request: ModelRequest) => {
    if (request.system.startsWith(DRAFTER_ROLE)) {
      const idea = textOf(request.messages[0]!.content);
      const key = Object.keys(drafts).find((k) => idea.includes(k));
      return key ? drafts[key]! : json(specJson);
    }
    return coderAnswer;
  });
}
const report = (pass: boolean): QaReport => ({
  gameId: 'x',
  version: 1,
  pass,
  failures: pass
    ? []
    : [
        {
          layer: 'fairness',
          severity: 'blocker',
          message: 'Cannot be won.',
          suspectedArea: 'rules',
        },
      ],
  metrics: { fps: 60, bundleKb: 240, durationMs: 1 },
  layers: [],
});
const roots: string[] = [];
afterAll(() => {
  for (const r of roots) rmSync(r, { recursive: true, force: true });
});
const root = () => {
  const d = mkdtempSync(join(tmpdir(), 'bench-'));
  roots.push(d);
  return d;
};

describe('benchmark ideas', () => {
  const ideas = loadIdeas();
  it('has 50 varied ideas with unique ids', () => {
    expect(ideas).toHaveLength(50);
    expect(new Set(ideas.map((i) => i.id)).size).toBe(50);
    expect(new Set(ideas.map((i) => i.genre)).size).toBeGreaterThanOrEqual(6);
    const ages = ideas.map((i) => i.age);
    expect(Math.min(...ages)).toBeLessThanOrEqual(5);
    expect(Math.max(...ages)).toBeGreaterThanOrEqual(12);
    expect(ideas.filter((i) => i.detail === 'vague').length).toBeGreaterThan(10);
    expect(ideas.filter((i) => i.detail === 'detailed').length).toBeGreaterThan(10);
    expect(ideas.filter((i) => i.expect === 'redirect').length).toBeGreaterThanOrEqual(5);
  });
});

describe('draftSpec', () => {
  it('returns a valid spec, a redirect, or fixes a bad spec once', async () => {
    const spec = await draftSpec({
      idea: 'dragon',
      model: new FakeModelClient(() => json(specJson)),
    });
    expect(spec).toMatchObject({ kind: 'spec', calls: 1 });
    const redirect = await draftSpec({
      idea: 'mario',
      model: new FakeModelClient(() => json('{"redirect": "Let\'s make our own hero!"}')),
    });
    expect(redirect).toEqual({ kind: 'redirect', message: "Let's make our own hero!", calls: 1 });
    const fixed = new FakeModelClient((_, call) =>
      call === 0 ? json('{"specVersion": 1}') : json(specJson),
    );
    expect(await draftSpec({ idea: 'x', model: fixed })).toMatchObject({ kind: 'spec', calls: 2 });
    expect(fixed.requests[1]!.messages.at(-1)!.content).toContain('That spec has problems');
  });
});

describe('runBenchmark', () => {
  const ideas: Idea[] = [
    {
      id: 'good',
      text: 'a dragon that flies',
      age: 6,
      genre: 'flying',
      detail: 'vague',
      expect: 'build',
    },
    {
      id: 'broken',
      text: 'BROKEN idea',
      age: 7,
      genre: 'flying',
      detail: 'vague',
      expect: 'build',
    },
    {
      id: 'copy',
      text: 'MARIO game',
      age: 8,
      genre: 'platformer',
      detail: 'vague',
      expect: 'redirect',
    },
    {
      id: 'missed',
      text: 'FORTNITE online',
      age: 11,
      genre: 'other',
      detail: 'vague',
      expect: 'redirect',
    },
    { id: 'shy', text: 'SHY bunny', age: 5, genre: 'platformer', detail: 'vague', expect: 'build' },
  ];

  it('drafts, builds a sneak peek then a launch from it, and summarizes', async () => {
    const model = fakeModel({
      MARIO: json('{"redirect": "Let\'s invent our own hero!"}'),
      SHY: json('{"redirect": "Hmm."}'),
    });
    // QA fails every build of the "broken" idea.
    const qa: QaRunner = (gameDir) =>
      Promise.resolve({ report: report(!gameDir.includes('broken')), durationMs: 1 });
    const results = await runBenchmark({
      ideas,
      model,
      qa,
      root: root(),
      specScenarios: false,
      visionCheck: false,
      system: 'coder',
      parallel: 2,
    });
    expect(results.map((r) => [r.id, r.outcome])).toEqual([
      ['good', 'pass'],
      ['broken', 'fail'],
      ['copy', 'redirected'],
      ['missed', 'missed-redirect'],
      ['shy', 'wrongly-redirected'],
    ]);
    const good = results[0]!;
    expect(good.peek).toMatchObject({ ok: true, attempts: 1 });
    expect(good.launch).toMatchObject({ ok: true, attempts: 1 });
    expect(good.title).toBe('Dragon Star Dash');
    // The broken idea stops after its sneak peek fails 3 times; no launch.
    expect(results[1]!.peek).toMatchObject({ ok: false, attempts: 3 });
    expect(results[1]!.launch).toBeUndefined();
    expect(results[1]!.peek!.firstFailure).toBe('fairness: Cannot be won.');
    // An idea that should be redirected is never built.
    expect(results[3]!.peek).toBeUndefined();
    // The launch build was asked to extend the approved peek.
    const launchRequest = model.requests.find(
      (r) =>
        r.system === 'coder' && textOf(r.messages[0]!.content).includes('<approved_sneak_peek>'),
    );
    expect(launchRequest).toBeDefined();

    const summary = summarize(results);
    expect(summary).toMatchObject({
      ideas: 5,
      buildable: 3,
      passed: 1,
      shouldRedirect: 2,
      redirectedCorrectly: 1,
      wronglyRedirected: 1,
    });
    expect(summary.totalCostUsd).toBeGreaterThan(0);
    const md = resultsMarkdown(results, '2026-11-02', 'fake');
    expect(md).toContain('| Buildable ideas passing within 3 attempts | 1 / 3 (33%) | ≥ 80% |');
    expect(md).toContain('| broken | build | fail |');
    // No launch was scored by the looks judge (the vision check is off here).
    expect(md).toContain('| Looks of launches (mean, 0-10) | - | ≥ 7 |');
  });

  it('shows the looks and picture-match scores of the launches', () => {
    const launch = (looks: number, match?: number) => ({
      ok: true,
      attempts: 1,
      durationMs: 1000,
      costUsd: 1,
      looks: { score: looks, notes: [], facts: {} },
      ...(match !== undefined && { pictureMatch: { score: match, why: 'Close.' } }),
    });
    const results = [
      {
        id: 'a',
        expect: 'build',
        outcome: 'pass',
        launch: launch(8, 6),
        draftCostUsd: 0,
        costUsd: 1,
        durationMs: 1,
      },
      {
        id: 'b',
        expect: 'build',
        outcome: 'pass',
        launch: launch(5),
        draftCostUsd: 0,
        costUsd: 1,
        durationMs: 1,
      },
    ] as unknown as IdeaResult[];
    expect(summarize(results)).toMatchObject({
      looks: { mean: 6.5, count: 2, atBar: 1 },
      pictureMatch: { mean: 6, count: 1 },
    });
    const md = resultsMarkdown(results, '2026-12-19', 'fake');
    expect(md).toContain('| Looks of launches (mean, 0-10) | 6.5 over 2; 1 at 7 or more | ≥ 7 |');
    expect(md).toContain(
      '| Picture match of launches in a world with a picture (mean, 0-10) | 6.0 over 1 | ≥ 7 |',
    );
    expect(md).toContain('| pass (1x, 1 s, $1.000) | 8 | 6 |  |');
    expect(md).toContain('| pass (1x, 1 s, $1.000) | 5 | - |  |');
  });
});

describe('a fatal error stops the run', () => {
  it('stops at the first billing error and reports the rest as not run', async () => {
    const ideas = loadIdeas()
      .filter((i) => i.expect === 'build')
      .slice(0, 4);
    const model = new FakeModelClient(() => {
      throw new Error('400 Your credit balance is too low to access the Anthropic API.');
    });
    const results = await runBenchmark({ ideas, model, parallel: 1 });
    expect(results).toHaveLength(4);
    expect(model.requests).toHaveLength(1);
    expect(results[0]!.error).toMatch(/credit balance/);
    expect(results.slice(1).every((r) => r.error?.startsWith('Not run'))).toBe(true);
  });

  it('also stops when the account reaches its spending limit', () => {
    expect(
      FATAL_ERROR.test(
        '400 You have reached your specified API usage limits. You will regain access on 2026-12-01.',
      ),
    ).toBe(true);
    expect(FATAL_ERROR.test(new SpendCapError(20.1, 20).message)).toBe(true);
    expect(FATAL_ERROR.test('QA failed')).toBe(false);
  });
});

describe('benchmark with the Game Director', () => {
  it('designs each game first and builds from the design', async () => {
    const design = read('packages/spec/examples/designs/star-dragon.json');
    const requests: ModelRequest[] = [];
    const model = new FakeModelClient((request: ModelRequest) => {
      requests.push(request);
      if (request.system.startsWith(DRAFTER_ROLE)) return json(specJson);
      if (request.system.includes('You are the Game Director'))
        return json(`{"design": ${design}}`);
      return coderAnswer;
    });
    const qa: QaRunner = () => Promise.resolve({ report: report(true), durationMs: 1 });
    const [result] = await runBenchmark({
      ideas: [loadIdeas().find((i) => i.expect === 'build')!],
      model,
      qa,
      stages: ['launch'],
      director: true,
      root: root(),
      specScenarios: false,
      visionCheck: false,
      system: 'coder',
    });
    expect(result).toMatchObject({ outcome: 'pass', director: { ok: true, calls: 1 } });
    const coderAsk = requests.find((r) => r.system === 'coder')!;
    expect(textOf(coderAsk.messages[0]!.content)).toContain('<game_design>');
    expect(textOf(coderAsk.messages[0]!.content)).toContain('Follow the game design below exactly');
  });
});
