import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import type { QaFailure, QaReport } from '@sparkplay/qa';
import { GameSpecSchema, type GameSpec } from '@sparkplay/spec';
import { buildGameFromSpec, type QaRunner } from './build-loop.js';
import { repoRoot } from './manual.js';
import { FakeModelClient } from './model.js';
import { MAX_QA_FAILURES, qaFixRequestText } from './prompt.js';

const read = (p: string) => readFileSync(join(repoRoot, p), 'utf8');
const spec: GameSpec = GameSpecSchema.parse(
  JSON.parse(read('packages/spec/examples/dragon-star-dash.json')),
);
const manifest = read('games/reference/dragon-star-dash/src/manifest.json');
const scripts = read('games/reference/dragon-star-dash/src/scripts.ts');
const goodAnswer = `Here it is.\n\n\`\`\`json\n${manifest}\n\`\`\`\n\n\`\`\`ts\n${scripts}\`\`\`\n`;
const badAnswer = 'Here it is.\n\n```json\n{ "title": "Oops" }\n```\n';

const failure = (message: string, severity: QaFailure['severity'] = 'blocker'): QaFailure => ({
  layer: 'play',
  severity,
  message,
  suspectedArea: 'manifest.rules',
});
const report = (failures: QaFailure[]): QaReport => ({
  gameId: 'dragon-star-dash',
  version: 1,
  pass: !failures.some((f) => f.severity !== 'minor'),
  failures,
  metrics: { fps: 60, bundleKb: 240, durationMs: 1000 },
  layers: [],
});
/** A QA runner that returns the given reports in order (the last one repeats). */
const fakeQa = (reports: QaReport[]): QaRunner & { runs: string[] } => {
  const runs: string[] = [];
  const runner = (gameDir: string) => {
    runs.push(gameDir);
    return Promise.resolve({
      report: reports[Math.min(runs.length - 1, reports.length - 1)],
      durationMs: 5,
    });
  };
  return Object.assign(runner, { runs });
};

const roots: string[] = [];
const tempRoot = () => {
  const dir = mkdtempSync(join(tmpdir(), 'build-loop-'));
  roots.push(dir);
  return dir;
};
afterAll(() => {
  for (const dir of roots) rmSync(dir, { recursive: true, force: true });
});

describe('buildGameFromSpec', () => {
  it('stops after the first attempt that passes QA and logs cost and time', async () => {
    const model = new FakeModelClient(() => goodAnswer);
    const qa = fakeQa([report([])]);
    const root = tempRoot();
    const result = await buildGameFromSpec({
      spec,
      model,
      qa,
      root,
      system: 'manual',
      specScenarios: false,
    });
    expect(result.ok).toBe(true);
    expect(result.attempts).toHaveLength(1);
    expect(result.attempts[0]).toMatchObject({
      attempt: 1,
      request: 'build',
      coder: { ok: true, calls: 1 },
      qa: { pass: true, failures: 0 },
    });
    expect(result.attempts[0]!.coder.costUsd).toBeGreaterThan(0);
    expect(existsSync(join(result.gameDir!, 'src', 'manifest.json'))).toBe(true);
    const log = JSON.parse(readFileSync(result.logPath, 'utf8')) as {
      ok: boolean;
      attempts: unknown[];
      totals: { costUsd: number; durationMs: number };
    };
    expect(log.ok).toBe(true);
    expect(log.attempts).toHaveLength(1);
    expect(log.totals.costUsd).toBeCloseTo(result.attempts[0]!.coder.costUsd);
  });

  it('sends the QA report back and retries until QA passes', async () => {
    const model = new FakeModelClient(() => goodAnswer);
    const qa = fakeQa([report([failure('The bot could never reach the goal.')]), report([])]);
    const result = await buildGameFromSpec({
      spec,
      model,
      qa,
      root: tempRoot(),
      system: 'm',
      specScenarios: false,
    });
    expect(result.ok).toBe(true);
    expect(result.attempts.map((a) => a.request)).toEqual(['build', 'fix-qa']);
    const fix = model.requests[1]!.messages.at(-1)!.content;
    expect(fix).toContain('<qa_failures>');
    expect(fix).toContain('The bot could never reach the goal.');
    // The fix continues the same conversation (the coder sees its own earlier answer).
    expect(model.requests[1]!.messages).toHaveLength(3);
    // Each attempt keeps its own report.
    expect(existsSync(result.attempts[0]!.qa!.reportPath!)).toBe(true);
  });

  it('gives up after 3 attempts', async () => {
    const model = new FakeModelClient(() => goodAnswer);
    const qa = fakeQa([report([failure('Crashes on start.')])]);
    const result = await buildGameFromSpec({
      spec,
      model,
      qa,
      root: tempRoot(),
      system: 'm',
      specScenarios: false,
    });
    expect(result.ok).toBe(false);
    expect(result.attempts).toHaveLength(3);
    expect(qa.runs).toHaveLength(3);
    expect(result.report?.failures[0]?.message).toBe('Crashes on start.');
  });

  it('skips QA when the coder could not produce a valid manifest', async () => {
    // Attempt 1: three invalid answers (1 + 2 fix rounds). Attempt 2: a good one.
    const model = new FakeModelClient((_, call) => (call < 3 ? badAnswer : goodAnswer));
    const qa = fakeQa([report([])]);
    const result = await buildGameFromSpec({
      spec,
      model,
      qa,
      root: tempRoot(),
      system: 'm',
      specScenarios: false,
    });
    expect(result.ok).toBe(true);
    expect(result.attempts.map((a) => a.request)).toEqual(['build', 'fix-invalid']);
    expect(result.attempts[0]!.qa).toBeUndefined();
    expect(result.attempts[0]!.coder.errors.length).toBeGreaterThan(0);
    expect(qa.runs).toHaveLength(1);
  });

  it('treats a QA crash as a failed attempt', async () => {
    const model = new FakeModelClient(() => goodAnswer);
    const qa: QaRunner = () =>
      Promise.resolve({ report: undefined, problem: 'QA timed out.', durationMs: 1 });
    const result = await buildGameFromSpec({
      spec,
      model,
      qa,
      root: tempRoot(),
      system: 'm',
      maxAttempts: 1,
      specScenarios: false,
    });
    expect(result.ok).toBe(false);
    expect(result.attempts[0]!.qa).toMatchObject({ pass: false, problem: 'QA timed out.' });
  });
});

describe('spec scenarios in the build loop', () => {
  const dir = 'games/reference/dragon-star-dash/scenarios';
  const handWritten = readdirSync(join(repoRoot, dir))
    .sort()
    .map((f) => JSON.parse(read(`${dir}/${f}`)) as unknown);
  const scenarioAnswer = `\`\`\`json\n${JSON.stringify(handWritten)}\n\`\`\`\n`;

  it('the QA agent writes them once, in its own conversation, and every attempt runs them', async () => {
    const model = new FakeModelClient(() => goodAnswer);
    const qaModel = new FakeModelClient(() => scenarioAnswer);
    const seen: string[][] = [];
    const qa: QaRunner = (gameDir) => {
      seen.push(readdirSync(join(gameDir, 'scenarios')).sort());
      return Promise.resolve({
        report: report(seen.length === 1 ? [failure('Stars do not score.')] : []),
        durationMs: 1,
      });
    };
    const result = await buildGameFromSpec({
      spec,
      model,
      qaModel,
      qa,
      root: tempRoot(),
      system: 'coder manual',
    });
    expect(result.ok).toBe(true);
    // Written once (attempt 1), reused on attempt 2 because the entity ids didn't change.
    expect(qaModel.requests).toHaveLength(1);
    expect(result.attempts[0]!.scenarios).toMatchObject({ ok: true, count: 3, calls: 1 });
    expect(result.attempts[1]!.scenarios).toBeUndefined();
    expect(seen).toEqual([
      ['spec-1.json', 'spec-2.json', 'spec-3.json'],
      ['spec-1.json', 'spec-2.json', 'spec-3.json'],
    ]);
    // Separate prompt and context: the writer never sees the coder's system prompt or answers.
    const writerRequest = qaModel.requests[0]!;
    expect(writerRequest.system).not.toContain('coder manual');
    expect(writerRequest.messages).toHaveLength(1);
    expect(writerRequest.messages[0]!.content).not.toContain('Here it is.');
    // Its cost counts toward the build.
    const coderCost = result.attempts.reduce((sum, a) => sum + a.coder.costUsd, 0);
    expect(result.totals.costUsd).toBeCloseTo(coderCost + result.attempts[0]!.scenarios!.costUsd);
  });

  it('a writer that fails does not block the build', async () => {
    const model = new FakeModelClient(() => goodAnswer);
    const qaModel = new FakeModelClient(() => 'I cannot.');
    const result = await buildGameFromSpec({
      spec,
      model,
      qaModel,
      qa: fakeQa([report([])]),
      root: tempRoot(),
      system: 'm',
    });
    expect(result.ok).toBe(true);
    expect(result.attempts[0]!.scenarios).toMatchObject({ ok: false, count: 0 });
  });
});

describe('qaFixRequestText', () => {
  it('lists blockers first and caps the list', () => {
    const failures = [
      failure('a minor thing', 'minor'),
      ...Array.from({ length: 20 }, (_, i) => failure(`major ${i}`, 'major')),
      failure('the blocker'),
    ];
    const text = qaFixRequestText(report(failures));
    const lines = text.split('\n').filter((l) => l.startsWith('- '));
    expect(lines[0]).toContain('the blocker');
    expect(lines).toHaveLength(MAX_QA_FAILURES + 1);
    expect(lines.at(-1)).toContain('and 10 more');
  });
});
