import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { GameSpecSchema } from '@sparkplay/spec';
import {
  judgeSpecMatch,
  loadCheckpoints,
  LOOKS_ROLE,
  SPEC_MATCH_ROLE,
  type VisionModel,
} from './judge.js';

const root = join(import.meta.dirname, '..', '..', '..', '..');
const spec = GameSpecSchema.parse(
  JSON.parse(readFileSync(join(root, 'packages/spec/examples/dragon-star-dash.json'), 'utf8')),
);
const work = mkdtempSync(join(tmpdir(), 'judge-'));
// A 1x1 PNG is enough for the judge's plumbing.
const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);
const checkpoints = ['start', 'playing'].map((name) => {
  const file = join(work, `${name}.png`);
  writeFileSync(file, png);
  return { name, file };
});
writeFileSync(join(work, 'checkpoints.json'), JSON.stringify(checkpoints));

const fake = (text: string): VisionModel & { requests: unknown[] } => {
  const requests: unknown[] = [];
  return {
    requests,
    generate(request) {
      requests.push(request);
      return Promise.resolve({ text });
    },
  };
};

describe('judgeSpecMatch', () => {
  it('sends the spec and every checkpoint image to the model', async () => {
    const model = fake('```json\n{"pass": true, "problems": []}\n```');
    const result = await judgeSpecMatch({ spec, checkpoints: loadCheckpoints(work), model });
    expect(result).toMatchObject({ failures: [], answered: true });
    const request = model.requests[0] as {
      system: string;
      messages: { content: { type: string; text?: string; data?: string }[] }[];
    };
    expect(request.system).toBe(SPEC_MATCH_ROLE);
    const content = request.messages[0]!.content;
    expect(content[0]!.text).toContain('Dragon Star Dash');
    expect(content.filter((b) => b.type === 'image')).toHaveLength(2);
    expect(content.find((b) => b.type === 'image')!.data).toBe(png.toString('base64'));
  });

  it('turns problems into spec-match failures with their screenshot', async () => {
    const model = fake(
      'The play screen is empty.\n```json\n{"pass": false, "problems": [{"severity": "blocker", "checkpoint": "playing", "message": "Nothing is drawn."}, {"severity": "weird", "message": "Odd colours."}]}\n```',
    );
    const { failures } = await judgeSpecMatch({ spec, checkpoints, model });
    expect(failures).toEqual([
      {
        layer: 'spec-match',
        severity: 'blocker',
        message: 'At "playing": Nothing is drawn.',
        suspectedArea: 'src/manifest.json (assets, layout)',
        screenshots: [checkpoints[1]!.file],
      },
      expect.objectContaining({ severity: 'minor', message: 'Odd colours.' }),
    ]);
  });

  it("doesn't fail a game when the verdict is unreadable or there is nothing to judge", async () => {
    const unreadable = await judgeSpecMatch({ spec, checkpoints, model: fake('Looks fine!') });
    expect(unreadable.answered).toBe(false);
    expect(unreadable.failures.every((f) => f.severity === 'minor')).toBe(true);
    const none = await judgeSpecMatch({ spec, checkpoints: [], model: fake('') });
    expect(none).toMatchObject({ failures: [], answered: false });
  });

  it('scores the look when asked, without ever failing the game for it', async () => {
    const answer = (looks: unknown) =>
      fake(`\`\`\`json\n${JSON.stringify({ pass: true, problems: [], looks })}\n\`\`\``);
    const model = answer({
      score: 3.6,
      notes: ['Add scenery.', 7, '', 'Spread the stars.', 'a', 'b'],
    });
    const result = await judgeSpecMatch({ spec, checkpoints, model, looks: true });
    expect(result.looks).toEqual({ score: 4, notes: ['Add scenery.', 'Spread the stars.', 'a'] });
    expect(result.failures).toEqual([]);
    expect((model.requests[0] as { system: string }).system).toContain(LOOKS_ROLE);
    const told = answer({ score: 5 });
    await judgeSpecMatch({
      spec,
      checkpoints,
      model: told,
      looks: true,
      libraryWords: ['cat', 'tree'],
    });
    expect((told.requests[0] as { system: string }).system).toContain(
      'only has models for these words: cat, tree',
    );
    // Out of range, missing, or not asked for.
    expect(
      (await judgeSpecMatch({ spec, checkpoints, model: answer({ score: 14 }), looks: true }))
        .looks,
    ).toEqual({ score: 10, notes: [] });
    expect(
      (await judgeSpecMatch({ spec, checkpoints, model: answer(undefined), looks: true })).looks,
    ).toBeUndefined();
    const plain = answer({ score: 2 });
    expect((await judgeSpecMatch({ spec, checkpoints, model: plain })).looks).toBeUndefined();
    expect((plain.requests[0] as { system: string }).system).not.toContain(LOOKS_ROLE);
  });

  it('tells the model not to flag placeholder shapes', () => {
    expect(SPEC_MATCH_ROLE).toContain("Don't flag simple placeholder art");
  });
});

describe('the vision judge knows how checkpoints are taken', () => {
  it('explains the separate end run and the following camera', () => {
    expect(SPEC_MATCH_ROLE).toContain('a score of 0 there is normal');
    expect(SPEC_MATCH_ROLE).toContain('The camera follows the player');
    expect(SPEC_MATCH_ROLE).toContain('pencil outlines');
  });

  it('tells the judge 3D models come from a fixed library', () => {
    expect(SPEC_MATCH_ROLE).toMatch(/ready-made models from a fixed library/);
    expect(SPEC_MATCH_ROLE).toMatch(/a person for a dinosaur/);
  });
});
