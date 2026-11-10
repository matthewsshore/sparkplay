import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { GameSpecSchema } from '@sparkplay/spec';
import { judgeSpecMatch, loadCheckpoints, SPEC_MATCH_ROLE, type VisionModel } from './judge.js';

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
