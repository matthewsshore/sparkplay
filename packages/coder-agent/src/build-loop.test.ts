import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import type { QaFailure, QaReport } from '@sparkplay/qa';
import { GameSpecSchema, type GameDesign, type GameManifest, type GameSpec } from '@sparkplay/spec';
import {
  buildGameFromSpec,
  type BuildArt,
  type QaRunner,
  type TimelineEvent,
} from './build-loop.js';
import { loadAttemptCode, rewriteAttempt } from './attempt-code.js';
import { deliveredScores } from './delivered.js';
import { repoRoot } from './manual.js';
import { FakeModelClient } from '@sparkplay/model';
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

  it('makes the art alongside coding, and the timeline shows it ready before QA starts', async () => {
    const order: string[] = [];
    // The art is still being made when coding starts; it's done only after the coder answers.
    let finishArt: () => void = () => undefined;
    const art = new Promise<BuildArt>((resolve) => {
      finishArt = () => {
        order.push('art made');
        resolve({});
      };
    });
    const model = new FakeModelClient(() => {
      order.push('coded');
      setTimeout(finishArt, 20);
      return goodAnswer;
    });
    const qa = fakeQa([report([])]);
    const runQa: QaRunner = (gameDir, workDir) => {
      order.push('QA');
      return qa(gameDir, workDir);
    };
    const result = await buildGameFromSpec({
      spec,
      model,
      qa: runQa,
      root: tempRoot(),
      system: 'manual',
      specScenarios: false,
      art,
    });
    expect(result.ok).toBe(true);
    expect(order).toEqual(['coded', 'art made', 'QA']);
    const log = JSON.parse(readFileSync(result.logPath, 'utf8')) as { timeline: TimelineEvent[] };
    expect(log.timeline).toEqual(result.timeline);
    const at = (event: TimelineEvent['event']) =>
      log.timeline.find((e) => e.event === event)?.atMs ?? Number.NaN;
    expect(log.timeline.map((e) => e.event)).toEqual([
      'coding started',
      'coding finished',
      'art ready',
      'QA started',
      'QA finished',
    ]);
    // Coding didn't wait for the art; QA did.
    expect(at('coding started')).toBeLessThan(at('art ready'));
    expect(at('art ready')).toBeLessThanOrEqual(at('QA started'));
    expect(log.timeline.find((e) => e.event === 'art ready')?.waitedMs).toBeGreaterThan(0);
  });

  it('art that fails to make leaves the usual look, and the build still runs', async () => {
    const result = await buildGameFromSpec({
      spec,
      model: new FakeModelClient(() => goodAnswer),
      qa: fakeQa([report([])]),
      root: tempRoot(),
      system: 'manual',
      specScenarios: false,
      art: Promise.reject(new Error('the 3D maker is down')),
    });
    expect(result.ok).toBe(true);
    expect(result.timeline.map((e) => e.event)).toContain('art ready');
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

  it('the rescue: when every attempt fails, it makes the failing part simpler until it works', async () => {
    const simpler = `Simpler: you collect the stars instead of zapping them.\n\n${goodAnswer}`;
    const model = new FakeModelClient((request) =>
      JSON.stringify(request.messages.at(-1)!.content).includes('Make it simpler')
        ? simpler
        : goodAnswer,
    );
    const stuck = report([failure("Even with cheats the game couldn't be won.")]);
    const qa = fakeQa([stuck, stuck, stuck, report([])]);
    const result = await buildGameFromSpec({
      spec,
      model,
      qa,
      root: tempRoot(),
      system: 'm',
      visionCheck: false,
      specScenarios: false,
      rescue: 2,
    });
    expect(result.ok).toBe(true);
    expect(result.attempts.map((a) => a.request)).toEqual([
      'build',
      'fix-qa',
      'fix-qa',
      'simplify',
    ]);
    expect(result.simplified).toBe('you collect the stars instead of zapping them.');
    expect(result.failedWith).toEqual(["Even with cheats the game couldn't be won."]);
    // The simpler game isn't tested against the full idea's scenarios.
    expect(
      readdirSync(join(result.gameDir!, 'scenarios')).filter((f) => f.startsWith('spec-')),
    ).toEqual([]);
  });

  it('without a rescue, a failing build stays failed', async () => {
    const qa = fakeQa([report([failure('Crashes on start.')])]);
    const result = await buildGameFromSpec({
      spec,
      model: new FakeModelClient(() => goodAnswer),
      qa,
      root: tempRoot(),
      system: 'm',
      specScenarios: false,
    });
    expect(result.ok).toBe(false);
    expect(result.simplified).toBeUndefined();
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

  it("keeps each attempt's game code, so a failure can be rebuilt exactly and replayed", async () => {
    const model = new FakeModelClient((_, call) => (call < 3 ? badAnswer : goodAnswer));
    const qa = fakeQa([report([failure('The hero falls through the floor')]), report([])]);
    const root = tempRoot();
    const result = await buildGameFromSpec({
      spec,
      model,
      qa,
      root,
      system: 'm',
      specScenarios: false,
    });
    const builds = join(root, '.builds', result.gameId);
    // An invalid answer keeps what the coder said; a game keeps its manifest and scripts.
    expect(loadAttemptCode(join(builds, 'attempt-1')).answer).toContain('Oops');
    const kept = loadAttemptCode(join(builds, 'attempt-2'));
    expect(kept.manifest?.title).toBe((JSON.parse(manifest) as GameManifest).title);
    expect(kept.scripts).toBe(scripts);
    expect(kept.write).toEqual({});
    // Rebuilt, it is the same game QA saw.
    const again = rewriteAttempt(join(builds, 'attempt-2'), { id: 'again', root });
    for (const file of ['manifest.json', 'scripts.ts', 'main.ts'])
      expect(readFileSync(join(again.dir, 'src', file), 'utf8')).toBe(
        readFileSync(join(qa.runs[0]!, 'src', file), 'utf8'),
      );
    expect(() => rewriteAttempt(join(builds, 'attempt-1'), { id: 'x', root })).toThrow(/answer/);
  });

  describe('keeps the best attempt', () => {
    const layer = (name: QaReport['layers'][number]['layer'], pass: boolean) => ({
      layer: name,
      ran: true,
      pass,
      durationMs: 1,
    });
    /** Built and played, but the bot couldn't win: static and smoke passed, play failed. */
    const played = {
      ...report([failure('The bot could not reach the goal.', 'major')]),
      layers: [layer('static', true), layer('smoke', true), layer('play', false)],
    };
    /** A fix that broke the build: a TypeScript error stops QA at the static layer. */
    const broken = {
      ...report([
        {
          layer: 'static' as const,
          severity: 'blocker' as const,
          message: "scripts.ts(12,3): error TS2304: Cannot find name 'zap'.",
          suspectedArea: 'scripts.ts',
        },
      ]),
      layers: [layer('static', false)],
    };
    /** Each answer's scripts say which call wrote them. */
    const numbered = () =>
      new FakeModelClient(
        (_, call) =>
          `Here it is.\n\n\`\`\`json\n${manifest}\n\`\`\`\n\n\`\`\`ts\n${scripts}// call ${call}\n\`\`\`\n`,
      );

    it('a fix that breaks the build does not cost the attempt that got further', async () => {
      const qa = fakeQa([played, broken, broken]);
      const result = await buildGameFromSpec({
        spec,
        model: numbered(),
        qa,
        root: tempRoot(),
        system: 'm',
        specScenarios: false,
      });
      expect(result.ok).toBe(false);
      expect(result.attempts).toHaveLength(3);
      expect(result.keptAttempt).toBe(1);
      // The first attempt's game, report and conversation come back, not the broken last fix.
      expect(result.scripts).toContain('// call 0');
      expect(readFileSync(join(result.gameDir!, 'src', 'scripts.ts'), 'utf8')).toContain(
        '// call 0',
      );
      expect(result.report).toBe(played);
      expect(JSON.stringify(result.messages.at(-1)!.content)).toContain('// call 0');
      const log = JSON.parse(readFileSync(result.logPath, 'utf8')) as { keptAttempt?: number };
      expect(log.keptAttempt).toBe(1);
    });

    it('keeps the latest attempt that got furthest, and nothing when the last one did', async () => {
      const later = await buildGameFromSpec({
        spec,
        model: numbered(),
        qa: fakeQa([broken, played, broken]),
        root: tempRoot(),
        system: 'm',
        specScenarios: false,
      });
      expect(later.keptAttempt).toBe(2);
      expect(later.scripts).toContain('// call 1');

      const last = await buildGameFromSpec({
        spec,
        model: numbered(),
        qa: fakeQa([played, broken, played]),
        root: tempRoot(),
        system: 'm',
        specScenarios: false,
      });
      expect(last.keptAttempt).toBeUndefined();
      expect(last.scripts).toContain('// call 2');
    });

    it('the rescue simplifies the attempt that got furthest, not a broken last fix', async () => {
      const model = numbered();
      const result = await buildGameFromSpec({
        spec,
        model,
        qa: fakeQa([played, broken, broken, report([])]),
        root: tempRoot(),
        system: 'm',
        visionCheck: false,
        specScenarios: false,
        rescue: 1,
      });
      expect(result.ok).toBe(true);
      expect(result.attempts.map((a) => a.request)).toEqual([
        'build',
        'fix-qa',
        'fix-qa',
        'simplify',
      ]);
      expect(result.failedWith).toEqual(['The bot could not reach the goal.']);
      // The simplify request continues the first attempt's conversation.
      const ask = model.requests[3]!.messages;
      expect(ask).toHaveLength(3);
      expect(JSON.stringify(ask[1]!.content)).toContain('// call 0');
      expect(JSON.stringify(ask[2]!.content)).toContain('The bot could not reach the goal.');
      expect(JSON.stringify(ask[2]!.content)).not.toContain('TS2304');
      // A rescue that passed is the game returned.
      expect(result.keptAttempt).toBeUndefined();
      expect(result.scripts).toContain('// call 3');
    });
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

describe('vision check in the build loop', () => {
  it("judges QA's checkpoints outside the sandbox and feeds problems back to the coder", async () => {
    const png = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
      'base64',
    );
    // QA (in the sandbox) saves checkpoints; the vision model sees them afterwards.
    const qa: QaRunner = (_gameDir, workDir) => {
      const file = join(workDir, 'start.png');
      writeFileSync(file, png);
      writeFileSync(join(workDir, 'checkpoints.json'), JSON.stringify([{ name: 'start', file }]));
      return Promise.resolve({ report: report([]), durationMs: 1 });
    };
    const verdicts = [
      '```json\n{"pass": false, "problems": [{"severity": "blocker", "checkpoint": "start", "message": "The screen is empty."}]}\n```',
      '```json\n{"pass": true, "problems": []}\n```',
    ];
    const qaModel = new FakeModelClient((_, call) => verdicts[Math.min(call, 1)]!);
    const model = new FakeModelClient(() => goodAnswer);
    const result = await buildGameFromSpec({
      spec,
      model,
      qaModel,
      qa,
      root: tempRoot(),
      system: 'm',
      specScenarios: false,
    });
    expect(result.ok).toBe(true);
    expect(result.attempts).toHaveLength(2);
    expect(result.attempts[0]!.qa).toMatchObject({ pass: false, vision: { failures: 1 } });
    expect(model.requests[1]!.messages.at(-1)!.content).toContain('The screen is empty.');
    // The vision call carried the image.
    const content = qaModel.requests[0]!.messages[0]!.content;
    expect(Array.isArray(content) && content.some((b) => b.type === 'image')).toBe(true);
  });
});

describe('looks check in the build loop', () => {
  const png = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
    'base64',
  );
  /** QA that saves a checkpoint and returns the given reports in order. */
  const shotQa = (reports: QaReport[]): QaRunner => {
    let runs = 0;
    return (_gameDir, workDir) => {
      const file = join(workDir, 'checkpoints', 'playing.png');
      mkdirSync(join(workDir, 'checkpoints'), { recursive: true });
      writeFileSync(file, png);
      writeFileSync(join(workDir, 'checkpoints.json'), JSON.stringify([{ name: 'playing', file }]));
      return Promise.resolve({
        report: reports[Math.min(runs++, reports.length - 1)],
        durationMs: 1,
      });
    };
  };
  const verdict = (score: number, notes: string[] = []) =>
    `\`\`\`json\n${JSON.stringify({ pass: true, problems: [], looks: { score, notes } })}\n\`\`\``;
  const judge = (...scores: number[]) =>
    new FakeModelClient((_, call) =>
      verdict(scores[Math.min(call, scores.length - 1)]!, [
        'Add consoles and crates near the walls.',
      ]),
    );
  const build = (qaModel: FakeModelClient, qa: QaRunner, extra: object = {}) =>
    buildGameFromSpec({
      spec,
      model: new FakeModelClient(() => goodAnswer),
      qaModel,
      qa,
      root: tempRoot(),
      system: 'm',
      specScenarios: false,
      ...extra,
    });

  it('a new build of the same game clears older attempts', async () => {
    const root = tempRoot();
    const once = (reports: QaReport[]) =>
      buildGameFromSpec({
        spec,
        model: new FakeModelClient(() => goodAnswer),
        qaModel: judge(8),
        qa: shotQa(reports),
        root,
        id: 'same-game',
        system: 'm',
        specScenarios: false,
      });
    await once([report([failure('x')]), report([failure('x')]), report([])]);
    await once([report([])]);
    expect(
      readdirSync(join(root, '.builds', 'same-game')).filter((n) => n.startsWith('attempt-')),
    ).toEqual(['attempt-1']);
  });

  it('gives a working launch that looks bare one attempt to look better', async () => {
    const model = new FakeModelClient(() => goodAnswer);
    const qaModel = judge(3, 8);
    const result = await buildGameFromSpec({
      spec,
      model,
      qaModel,
      qa: shotQa([report([])]),
      root: tempRoot(),
      system: 'm',
      specScenarios: false,
    });
    expect(result.ok).toBe(true);
    expect(result.attempts.map((a) => a.request)).toEqual(['build', 'improve-looks']);
    expect(result.attempts[0]!.qa?.looks).toMatchObject({ score: 3 });
    expect(result.attempts[1]!.qa?.looks).toMatchObject({ score: 8 });
    expect(result.attempts[1]!.keptEarlier).toBeUndefined();
    const ask = model.requests[1]!.messages.at(-1)!.content as string;
    expect(ask).toContain('passed QA');
    expect(ask).toContain('Add consoles and crates near the walls.');
    // The judge was asked about the look.
    expect(qaModel.requests[0]!.system).toContain('LOOKS');
  });

  it('scores a passing launch set in a world with a picture against that picture', async () => {
    // The game was dressed from a world's picture (`<game>/look/picture.png`).
    const qa = shotQa([report([])]);
    const withPicture: QaRunner = (gameDir, workDir) => {
      mkdirSync(join(gameDir, 'look'), { recursive: true });
      writeFileSync(join(gameDir, 'look', 'picture.png'), png);
      return qa(gameDir, workDir);
    };
    const qaModel = new FakeModelClient((request) =>
      request.system?.startsWith('You judge how closely')
        ? '{"layout":5,"things":6,"style":7,"colors":8,"overall":6,"why":"Same hills, no river."}'
        : verdict(8),
    );
    const result = await build(qaModel, withPicture, { pictureMatch: true });
    expect(result.ok).toBe(true);
    expect(result.attempts[0]!.qa?.pictureMatch).toMatchObject({
      overall: 6,
      layout: 5,
      why: 'Same hills, no river.',
    });
    // The picture and QA's frame went to the judge.
    expect(qaModel.requests).toHaveLength(2);
    expect(deliveredScores(result)).toEqual({
      looks: 8,
      pictureMatch: 6,
      pictureMatchWhy: 'Same hills, no river.',
    });
    // Off (the default), and for a game with no picture, the judge isn't asked.
    const off = new FakeModelClient(() => verdict(8));
    await build(off, withPicture);
    await build(off, shotQa([report([])]), { pictureMatch: true });
    expect(off.requests).toHaveLength(2);
  });

  it('keeps the working game when the looks attempt breaks it or looks worse', async () => {
    const broke = await build(
      judge(3),
      shotQa([report([]), report([failure('Crashes on start.')])]),
    );
    expect(broke.ok).toBe(true);
    expect(broke.report?.pass).toBe(true);
    expect(broke.attempts).toHaveLength(2);
    expect(broke.attempts[1]!.keptEarlier).toBe(true);
    // The broken attempt's screenshots can't become the game's cover.
    const buildDir = dirname(dirname(broke.attempts[1]!.qa!.reportPath!));
    expect(existsSync(join(buildDir, 'attempt-2', 'checkpoints'))).toBe(false);
    expect(existsSync(join(buildDir, 'attempt-2', 'checkpoints-rejected'))).toBe(true);

    const worse = await build(judge(4, 2), shotQa([report([])]));
    expect(worse.ok).toBe(true);
    expect(worse.attempts[1]!.keptEarlier).toBe(true);
  });

  it('asks once, even after the last fix attempt, never for sneak peeks or good looks', async () => {
    const once = await build(judge(3, 4), shotQa([report([])]));
    expect(once.attempts.map((a) => a.request)).toEqual(['build', 'improve-looks']);
    expect(once.attempts[1]!.keptEarlier).toBeUndefined();
    // The looks attempt is extra: a game that needed all three fix attempts still gets it.
    const last = await build(
      judge(3, 3, 3, 8),
      shotQa([report([failure('x')]), report([failure('x')]), report([])]),
    );
    expect(last.ok).toBe(true);
    expect(last.attempts.map((a) => a.request)).toEqual([
      'build',
      'fix-qa',
      'fix-qa',
      'improve-looks',
    ]);
    const good = await build(judge(7), shotQa([report([])]));
    expect(good.attempts).toHaveLength(1);
    const peekJudge = judge(2);
    const peek = await build(peekJudge, shotQa([report([])]), { mode: 'sneak-peek' });
    expect(peek.attempts).toHaveLength(1);
    expect(peekJudge.requests[0]!.system).not.toContain('LOOKS');
  });
});

describe('building from a Game Director design', () => {
  it("asks the coder to follow the design and QA's writer to test its promises", async () => {
    const design = JSON.parse(
      read('packages/spec/examples/designs/star-dragon.json'),
    ) as GameDesign;
    const model = new FakeModelClient(() => goodAnswer);
    const qaModel = new FakeModelClient(() => '```json\n[]\n```');
    const result = await buildGameFromSpec({
      spec,
      design,
      model,
      qaModel,
      qa: fakeQa([report([])]),
      root: tempRoot(),
      system: 'm',
      visionCheck: false,
    });
    expect(result.ok).toBe(true);
    expect(model.requests[0]!.messages[0]!.content).toContain('<game_design>');
    const writerAsk = qaModel.requests[0]!.messages[0]!.content as string;
    // Only promises QA can't check in plain code get a written test.
    expect(writerAsk).toContain('A fireball that hits a bird removes it.');
    expect(writerAsk).not.toContain('Touching storm-cloud costs a life');
    expect(writerAsk).not.toContain('- Collecting 20 star wins the game.');
    // The checkable ones go to QA with the game.
    const kept = JSON.parse(readFileSync(join(result.gameDir!, 'promises.json'), 'utf8')) as {
      text: string;
    }[];
    expect(kept.map((p) => p.text)).toEqual([
      'Collecting 20 star wins the game.',
      'Touching storm-cloud costs a life.',
      'Losing all 3 lives ends the game.',
    ]);
  });
});

describe('sneak-peek and launch builds', () => {
  it('a sneak peek is asked for as one scene and runs with the sneak-peek limits', async () => {
    const model = new FakeModelClient(() => goodAnswer);
    const result = await buildGameFromSpec({
      spec,
      model,
      mode: 'sneak-peek',
      qa: fakeQa([report([])]),
      root: tempRoot(),
      system: 'm',
      specScenarios: false,
    });
    expect(result.ok).toBe(true);
    expect(model.requests[0]!.messages[0]!.content).toContain('SNEAK PEEK');
    expect(readFileSync(join(result.gameDir!, 'src/main.ts'), 'utf8')).toContain('sneakPeek: {}');
  });

  it('a launch build extends the approved peek and must keep its locked core', async () => {
    const approvedPeek = { manifest: JSON.parse(manifest) as GameManifest, scripts };
    const drag = manifest.replace('"controls": "tap"', '"controls": "drag"');
    const model = new FakeModelClient((_, call) =>
      call === 0 ? goodAnswer.replace(manifest, drag) : goodAnswer,
    );
    const result = await buildGameFromSpec({
      spec,
      model,
      approvedPeek,
      qa: fakeQa([report([])]),
      root: tempRoot(),
      system: 'm',
      specScenarios: false,
    });
    expect(result.ok).toBe(true);
    const first = model.requests[0]!.messages[0]!.content as string;
    expect(first).toContain('extends the sneak peek below');
    expect(first).toContain('<approved_sneak_peek>');
    // Changing the controls went back as a problem within the same attempt.
    expect(result.attempts[0]!.coder.calls).toBe(2);
    expect(model.requests[1]!.messages.at(-1)!.content).toContain(
      'Keep the approved sneak peek: The controls must stay "tap".',
    );
    expect(readFileSync(join(result.gameDir!, 'src/main.ts'), 'utf8')).not.toContain('sneakPeek');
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

describe("the QA fix request keeps the kid's rules", () => {
  it('names what must stay and says to change only what failed', () => {
    const text = qaFixRequestText({
      pass: false,
      failures: [
        { layer: 'fairness', severity: 'major', message: 'Too hard', suspectedArea: 'rules' },
      ],
    } as unknown as Parameters<typeof qaFixRequestText>[0]);
    expect(text).toContain('Keep everything the spec asks for');
    expect(text).toContain('number of lives');
    expect(text).toContain('change only what these failures need');
    expect(text).toContain('[major] fairness (rules): Too hard');
  });
});
