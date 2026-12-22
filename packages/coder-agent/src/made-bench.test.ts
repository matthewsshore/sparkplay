/** The made benchmark's runner with the free stand-ins: no key, no network, nothing spent. */
import { existsSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { FakeModelClient } from '@sparkplay/model';
import { ART_STYLES, pieceStyle } from '@sparkplay/spec';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import {
  Budget,
  CapReachedError,
  DEFAULT_CAPS,
  fakeBenchSteps,
  loadMadeIdeas,
  madeBenchPlan,
  parseMadeBenchOptions,
  runMadeBench,
  type BenchCaps,
  type BenchIdea,
  type BenchSteps,
  type MadeBenchOptions,
  type MadeBenchRun,
} from './made-bench.js';
import { readLibraryIndex, type PictureVerdict } from './made-path.js';
import { IN_LOOK_AGAIN } from './world-look.js';

const temp = () => mkdtempSync(join(tmpdir(), 'made-bench-'));
const IDEAS = loadMadeIdeas();
const idea = (id: string): BenchIdea => IDEAS.find((i) => i.id === id)!;

/** Asks the checker like the real piece check (`checkPiecePicture`), with a shorter prompt. */
const check: BenchSteps['check'] = async (model, png, name) => {
  const answer = await model.generate({
    system: `Check "${name}".`,
    messages: [{ role: 'user', content: [{ type: 'image', mediaType: 'image/png', data: png }] }],
  });
  return JSON.parse(answer.text) as PictureVerdict;
};

/** A run without a browser, unless `frame` is given. */
async function run(
  ideas: readonly BenchIdea[],
  steps: BenchSteps,
  caps: Partial<BenchCaps> = {},
  more: Partial<MadeBenchOptions> = {},
) {
  const outRoot = more.outRoot ?? temp();
  const { run: result, dir } = await runMadeBench({
    ideas,
    steps,
    caps: { ...DEFAULT_CAPS, ...caps },
    outRoot,
    workDir: temp(),
    date: '2026-12-21',
    frame: () => Promise.reject(new Error('no browser in this test')),
    ...more,
  });
  const report = readFileSync(join(outRoot, 'MADE.md'), 'utf8');
  return { result, dir, report, outRoot };
}
const ends = (result: MadeBenchRun) =>
  result.ideas.flatMap((i) => i.pieces.map((p) => [p.name, p.end]));

describe('the made benchmark', () => {
  it('spreads the ideas over the four looks, and the first five fit 150 Ludo credits', () => {
    const five = IDEAS.slice(0, 5);
    expect(new Set(five.map((i) => i.look))).toEqual(new Set(ART_STYLES.map((s) => s.id)));
    expect(madeBenchPlan(five).credits).toBeLessThanOrEqual(DEFAULT_CAPS.credits);
    for (const style of ART_STYLES)
      expect(IDEAS.filter((i) => i.look === style.id)).toHaveLength(IDEAS.length / 4);
  });

  it('reads its options, and stops on a cap that is no amount', () => {
    expect(parseMadeBenchOptions({})).toEqual({
      limit: 5,
      caps: { credits: 150, openaiUsd: 3, claudeUsd: 2 },
    });
    expect(
      parseMadeBenchOptions({ limit: '2', 'max-credits': '40', 'max-openai-usd': '0.5' }, 10),
    ).toEqual({
      limit: 2,
      caps: { credits: 40, openaiUsd: 0.5, claudeUsd: 2, totalUsd: 10 },
    });
    for (const bad of ['', '0', '-5', 'lots', 'Infinity']) {
      expect(() => parseMadeBenchOptions({ 'max-credits': bad })).toThrow('--max-credits');
      expect(() => parseMadeBenchOptions({ limit: bad })).toThrow('--limit');
    }
    expect(() => parseMadeBenchOptions({ limit: '1.5' })).toThrow('whole number');
  });

  it('draws, checks and makes each piece in its look, and shows them in a game', async () => {
    const steps = fakeBenchSteps(check);
    const outRoot = temp();
    const ideas = [idea('volcano-snail'), idea('cloud-sheep')];
    const { run: result, dir } = await runMadeBench({
      ideas,
      steps,
      caps: DEFAULT_CAPS,
      outRoot,
      workDir: temp(),
      fake: true,
    });
    expect(result.ideas.map((i) => i.frameError)).toEqual([undefined, undefined]);
    expect(ends(result)).toEqual([
      ['volcano snail', 'made'],
      ['lava blob', 'made'],
      ['lava cookie', 'made'],
      ['obsidian spire', 'made'],
      // Flat: nothing goes to the 3D maker; the hero is cut out as the player's sprite.
      ['cloud sheep', 'sprite'],
      ['thunder bee', 'drawn'],
      ['raindrop gem', 'drawn'],
    ]);
    expect(steps.calls.made).toHaveLength(4);
    expect(result.ideas[0]!.pieces.map((p) => [p.credits, p.rigged ?? false])).toEqual([
      [18, true],
      [18, true],
      [4, false],
      [4, false],
    ]);
    expect(result.spent.credits).toBe(44);
    expect(result.spent.openaiUsd).toBeGreaterThan(0.2);
    // Each drawing asks for its own look.
    const styled = (look: string) =>
      steps.calls.prompts.filter((p) => p.includes(pieceStyle(look))).length;
    expect([styled('cartoon'), styled('flat')]).toEqual([4, 3]);
    // The game draws what was made: none a placeholder.
    expect(result.ideas[0]!.pieces.map((p) => p.drawnAs)).toEqual(Array(4).fill('made'));
    expect(result.ideas[1]!.pieces[0]!.drawnAs).toBe('made');
    // The frame is a real picture of the game (not one flat color), and every picture is there.
    const frame = await sharp(join(dir, result.ideas[0]!.frame!)).stats();
    expect(Math.max(...frame.channels.map((c) => c.stdev))).toBeGreaterThan(10);
    const report = readFileSync(join(outRoot, 'MADE.md'), 'utf8');
    const images = [...report.matchAll(/src="([^"]+)"/g)].map((m) => m[1]!);
    expect(images).toHaveLength(2 + 7);
    for (const image of images) expect(existsSync(join(outRoot, image))).toBe(true);
    expect(report).toContain('3D pieces made: 4 of 4');
    expect(report).toContain('Ludo credits: 44 of 150');
    expect(report).toContain('free stand-ins');
    // The models are kept, under their look.
    const library = readLibraryIndex({ dir: join(dir, 'library') });
    expect(library.map((e) => e.look)).toEqual(Array(4).fill('cartoon'));
  }, 180_000);

  it('never goes over the credits, and draws nothing it cannot make', async () => {
    const steps = fakeBenchSteps(check);
    // 18 + 18 fit in 38; the butter pat's 4 don't.
    const { result, report } = await run([idea('toaster-knight')], steps, { credits: 38 });
    expect(ends(result)).toEqual([
      ['brave toaster', 'made'],
      ['burnt toast', 'made'],
      ['butter pat', 'skipped'],
    ]);
    expect(steps.calls.prompts).toHaveLength(2);
    expect(result.spent.credits).toBe(36);
    expect(report).toContain('skipped because a cap was reached: 1');
  });

  it('stops at the dollar caps, and ends the run when nothing more fits', async () => {
    for (const caps of [{ openaiUsd: 0.13 }, { claudeUsd: 0.04 }, { totalUsd: 0.12 }]) {
      const steps = fakeBenchSteps(check);
      const { result } = await run([...IDEAS.slice(0, 5)], steps, caps);
      const { openaiUsd, claudeUsd } = result.spent;
      expect(openaiUsd).toBeLessThanOrEqual(caps.openaiUsd ?? 3);
      expect(claudeUsd).toBeLessThanOrEqual(caps.claudeUsd ?? 2);
      expect(openaiUsd + claudeUsd).toBeLessThanOrEqual(caps.totalUsd ?? 5);
      expect(result.stopped).toContain('cap');
      expect(result.ideas.length).toBeLessThan(5);
      // A piece a cap stopped before the 3D maker takes no credits.
      const made = result.ideas.flatMap((i) => i.pieces).filter((p) => p.end === 'made');
      expect(result.spent.credits).toBe(made.reduce((n, p) => n + p.credits, 0));
    }
  });

  it('never makes a refused piece, and says why', async () => {
    const steps = fakeBenchSteps(check, { refuse: ['burnt toast'] });
    const { result, report, dir } = await run([idea('toaster-knight')], steps);
    const toast = result.ideas[0]!.pieces[1]!;
    expect(toast).toMatchObject({ end: 'failed', credits: 0, failed: { step: 'check' } });
    expect(toast.checks).toHaveLength(2);
    expect([...steps.calls.made].sort()).toEqual(['brave-toaster', 'butter-pat']);
    expect(result.spent.credits).toBe(22);
    expect(report).toContain('1. refused: looks like a famous character<br>2. refused');
    expect(readLibraryIndex({ dir: join(dir, 'library') })).toHaveLength(2);
  });

  it('draws again, asking harder, when a picture is in the wrong look', async () => {
    let checks = 0;
    const steps = fakeBenchSteps(() =>
      Promise.resolve(
        ++checks === 1
          ? { ok: false, offLook: true, reason: 'smooth, not blocks' }
          : { ok: true, reason: '' },
      ),
    );
    const one = { ...idea('pickle-racer') };
    one.pieces = one.pieces.slice(2);
    const { result, report } = await run([one], steps);
    expect(ends(result)).toEqual([['crouton', 'made']]);
    expect(steps.calls.prompts.map((p) => p.endsWith(IN_LOOK_AGAIN))).toEqual([false, true]);
    expect(report).toContain('1. wrong look: smooth, not blocks<br>2. passed');
  });

  it('counts a model that failed in full, and goes on with the rest', async () => {
    const steps = fakeBenchSteps(check, { failMake: (id) => id === 'dust-bunny' });
    const { result, report } = await run(
      [idea('sock-monster')],
      steps,
      {},
      {
        ludoBalance: (() => {
          const balances = [500, 478];
          return () => Promise.resolve(balances.shift());
        })(),
      },
    );
    expect(ends(result)).toEqual([
      ['sock monster', 'made'],
      ['dust bunny', 'failed'],
      ['lost sock', 'made'],
    ]);
    expect(result.spent.credits).toBe(40);
    expect(result.ludoCharged).toBe(22);
    expect(report).toContain("(Ludo's balance went down by 22)");
    expect(report).toContain('**failed** at making the model: the 3D maker failed');
  });

  it('stops after the first idea when a service refuses the key', async () => {
    const steps = fakeBenchSteps(check);
    steps.checker = {
      generate: () => Promise.reject(new Error('401 authentication_error: invalid x-api-key')),
    };
    const { result, report } = await run(IDEAS.slice(0, 5), steps);
    expect(result.ideas).toHaveLength(1);
    expect(steps.calls.made).toEqual([]);
    expect(report).toContain('**Stopped early:** a service refused the run');
  });

  it("puts the check on OpenAI's bill when OpenAI does it", async () => {
    const steps = { ...fakeBenchSteps(check), checkerOn: 'openai' as const };
    const { result } = await run([idea('cloud-sheep')], steps);
    expect(result.spent.claudeUsd).toBe(0);
    expect(steps.checker).toBeInstanceOf(FakeModelClient);
    expect((steps.checker as FakeModelClient).requests).toHaveLength(3);
  });

  it("keeps an earlier run's folder", async () => {
    const outRoot = temp();
    const one = { ...idea('cloud-sheep') };
    one.pieces = one.pieces.slice(1, 2);
    const again = () => run([one], fakeBenchSteps(check), {}, { outRoot });
    // (Only a drawn piece: no frame is taken.)
    expect([(await again()).dir, (await again()).dir]).toEqual([
      join(outRoot, 'made', '2026-12-21'),
      join(outRoot, 'made', '2026-12-21-2'),
    ]);
  });
});

describe('a budget', () => {
  it('holds what calls at the same time could cost, and shares a cap', async () => {
    const total = new Budget('dollars in all', 1);
    const a = new Budget('a', 5, total);
    const b = new Budget('b', 5, total);
    const settle = a.hold(0.6);
    expect(() => b.hold(0.6)).toThrow(CapReachedError);
    settle(0.1);
    settle(0.1); // Counted once.
    expect([a.spent, b.spent, total.spent]).toEqual([0.1, 0, 0.1]);
    // A failed call counts at the most it could cost.
    await expect(
      b.pay(
        0.5,
        () => Promise.reject(new Error('no')),
        () => 0,
      ),
    ).rejects.toThrow('no');
    expect(b.spent).toBe(0.5);
    // One refused by the shared cap holds nothing in its own.
    expect(() => b.hold(0.5)).toThrow('dollars in all');
    expect(b.hold(0.3)).toBeTypeOf('function');
  });

  it("counts a creature Ludo can't rig as made, moved in code, without paying for its rig", async () => {
    const { result, report } = await run(
      [idea('volcano-snail')],
      fakeBenchSteps(check, { noRigs: true }),
    );
    expect(
      result.ideas[0]!.pieces.map((p) => [p.name, p.end, p.motion, p.rigged, p.credits]),
    ).toEqual([
      ['volcano snail', 'made', 'hop', undefined, 15],
      ['lava blob', 'made', 'hop', undefined, 15],
      ['lava cookie', 'made', undefined, undefined, 4],
      ['obsidian spire', 'made', undefined, undefined, 4],
    ]);
    expect(report).toContain('made, moved in code (hop)');
  });
});
