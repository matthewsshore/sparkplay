import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { readFileSync, rmSync } from 'node:fs';
import { GameSpecSchema, type GameManifest, type GameSpec } from '@sparkplay/spec';
import { checkTemplate, lintGame, typecheckGame } from '@sparkplay/qa';
import { generateGame } from './coder.js';
import { loadManual, repoRoot } from './manual.js';
import { costOf, FakeModelClient } from '@sparkplay/model';
import { parseAnswer } from './prompt.js';
import { gameId, writeGame } from './writer.js';

const read = (p: string) => readFileSync(join(repoRoot, p), 'utf8');
const spec: GameSpec = GameSpecSchema.parse(
  JSON.parse(read('packages/spec/examples/dragon-star-dash.json')),
);
const dragonManifest = read('games/reference/dragon-star-dash/src/manifest.json');
const dragonScripts = read('games/reference/dragon-star-dash/src/scripts.ts');
const answer = (manifest: string, scripts?: string) =>
  `I kept the clouds slow for young kids.\n\n\`\`\`json\n${manifest}\n\`\`\`\n${scripts ? `\n\`\`\`ts\n${scripts}\`\`\`\n` : ''}`;

const written: string[] = [];
afterAll(() => {
  for (const dir of written) rmSync(dir, { recursive: true, force: true });
});

describe('parseAnswer', () => {
  it('reads the manifest, scripts and notes', () => {
    const parsed = parseAnswer(answer(dragonManifest, dragonScripts));
    expect(parsed.errors).toEqual([]);
    expect((parsed.manifest as { title: string }).title).toBe('Dragon Star Dash');
    expect(parsed.scripts).toContain('sneezeRainbow');
    expect(parsed.notes).toBe('I kept the clouds slow for young kids.');
  });

  it('explains a missing or broken manifest block', () => {
    expect(parseAnswer('no code here').errors[0]).toMatch(/no ```json block/);
    expect(parseAnswer('```json\n{ nope\n```').errors[0]).toMatch(/not valid JSON/);
  });
});

describe('generateGame', () => {
  it('returns a valid manifest and scripts, sending the manual and the spec', async () => {
    const model = new FakeModelClient(() => answer(dragonManifest, dragonScripts));
    const result = await generateGame({ spec, model, mode: 'sneak-peek' });
    expect(result).toMatchObject({ ok: true, calls: 1, errors: [] });
    expect(result.manifest?.title).toBe('Dragon Star Dash');
    const request = model.requests[0]!;
    expect(request.system).toContain('<manual file="rules.md">');
    expect(request.system).toContain('<example game="fox-forest">');
    expect(request.messages[0]!.content).toContain('SNEAK PEEK');
    expect(request.messages[0]!.content).toContain('"Ember"');
  });

  it('sends validation errors back and accepts the fixed manifest', async () => {
    const broken = dragonManifest.replace('"player": "dragon"', '"player": "dragn"');
    const model = new FakeModelClient((_req, call) =>
      call === 0 ? answer(broken, dragonScripts) : answer(dragonManifest, dragonScripts),
    );
    const result = await generateGame({ spec, model });
    expect(result).toMatchObject({ ok: true, calls: 2 });
    const fix = model.requests[1]!.messages.at(-1)!.content;
    expect(fix).toMatch(/player: Unknown entity "dragn"\. Did you mean "dragon"\?/);
    expect(model.requests[1]!.messages.map((m) => m.role)).toEqual(['user', 'assistant', 'user']);
  });

  it('caches the manual for an hour and the growing conversation on every call', async () => {
    const broken = dragonManifest.replace('"player": "dragon"', '"player": "dragn"');
    const model = new FakeModelClient(
      (_req, call) =>
        call === 0 ? answer(broken, dragonScripts) : answer(dragonManifest, dragonScripts),
      { cache: true },
    );
    const first = await generateGame({ spec, model });
    // A QA fix continues the same conversation (as the build loop does).
    const fix = await generateGame({
      spec,
      model,
      continueWith: { messages: first.messages, request: 'QA found a problem; fix it.' },
    });
    for (const request of model.requests)
      expect(request).toMatchObject({ systemCache: '1h', cacheConversation: true });
    // The first call writes the manual (1 hour) and the spec; the fix round reads them.
    const manual = Math.ceil(model.requests[0]!.system.length / 4);
    expect(first.usage.cacheWrite1hTokens).toBe(manual);
    expect(first.usage.cacheReadTokens).toBeGreaterThan(manual);
    // The QA fix reads the whole earlier conversation, the game the coder wrote included.
    expect(fix.usage.cacheReadTokens).toBeGreaterThan(first.usage.cacheReadTokens);
    expect(fix.usage.cacheWrite1hTokens).toBeUndefined();
    expect(fix.usage.inputTokens).toBe(0);
  });

  it('gives up after the fix rounds and reports the remaining errors', async () => {
    const model = new FakeModelClient(() => 'I am not sure.');
    const result = await generateGame({ spec, model, maxFixRounds: 1 });
    expect(result).toMatchObject({ ok: false, calls: 2 });
    expect(result.errors[0]).toMatch(/no ```json block/);
  });
});

describe('writeGame', () => {
  it(
    'writes a game folder that passes static QA checks (template, lint, types)',
    { timeout: 60_000 },
    async () => {
      const parsed = parseAnswer(answer(dragonManifest, dragonScripts));
      const game = writeGame(JSON.parse(dragonManifest) as GameManifest, parsed.scripts, {
        id: `test-${process.pid}`,
      });
      written.push(game.dir);
      expect(checkTemplate(game.dir)).toEqual([]);
      expect(await lintGame(game.dir)).toEqual([]);
      expect(typecheckGame(game.dir)).toEqual([]);
    },
  );

  it('makes ids from titles', () => {
    expect(gameId('Cat vs. Broccoli!')).toBe('cat-vs-broccoli');
  });
});

describe('manual and cost', () => {
  it('loads the manual in reading order with all examples', () => {
    const manual = loadManual();
    expect(manual.indexOf('file="README.md"')).toBeLessThan(manual.indexOf('file="blocks.md"'));
    expect(manual).toContain('<example game="space-pop">');
  });

  it('prices calls', () => {
    const usage = {
      inputTokens: 1_000_000,
      outputTokens: 100_000,
      cacheReadTokens: 0,
      cacheWriteTokens: 0,
    };
    expect(costOf(usage, 'claude-opus-5-5')).toBeCloseTo(4 + 2);
  });
});
