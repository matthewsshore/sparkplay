import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { FakeModelClient, GeminiBlockedError, type geminiImage } from '@sparkplay/model';
import { describe, expect, it } from 'vitest';
import { checkChange, checkPicture, geminiPictureProvider } from './pictures-gemini.js';
import { worldFromAnswers } from './world-cards.js';

const world = worldFromAnswers({ world: { pick: ['reef'] }, you: { pick: ['mermaid'] } });
const picture = (data: string) => ({
  data: Buffer.from(data).toString('base64'),
  mimeType: 'image/png',
  usage: { inputTokens: 0, outputTokens: 1290, cacheReadTokens: 0, cacheWriteTokens: 0 },
});

describe("a kid's change", () => {
  it('keeps a safe change', async () => {
    const model = new FakeModelClient(() => '{"ok": true, "change": "make it purple"}');
    expect(await checkChange(model, 'make it purple')).toEqual({
      ok: true,
      change: 'make it purple',
    });
  });

  it('turns an unsafe change into a safe version of the idea', async () => {
    const model = new FakeModelClient(() => '{"ok": false, "change": "a friendly little mouse"}');
    expect(await checkChange(model, 'add a famous cartoon mouse')).toEqual({
      ok: false,
      change: 'a friendly little mouse',
    });
  });

  it('removes personal details before anything sees them, and plays safe when unsure', async () => {
    const model = new FakeModelClient(() => 'not json');
    expect(await checkChange(model, 'call me at 555-123-4567')).toEqual({
      ok: false,
      change: 'make it brighter',
    });
    expect(JSON.stringify(model.requests[0]!.messages)).not.toContain('555-123-4567');
  });
});

describe('Gemini pictures', () => {
  it('only shows pictures that pass the check', async () => {
    expect(
      (await checkPicture(new FakeModelClient(() => '{"ok": false, "reason": "text"}'), 'PNG')).ok,
    ).toBe(false);
    expect((await checkPicture(new FakeModelClient(() => 'hmm'), 'PNG')).ok).toBe(false);
    expect(
      (await checkPicture(new FakeModelClient(() => '{"ok": true, "reason": ""}'), 'PNG')).ok,
    ).toBe(true);
  });

  it('draws a round, redraws a picture that fails the check once, and saves what passes', async () => {
    const out = mkdtempSync(join(tmpdir(), 'gemini-'));
    let drawn = 0;
    const draw: typeof geminiImage = () => Promise.resolve(picture(`p${++drawn}`));
    // The second picture drawn fails the check; its redraw passes.
    const checker = new FakeModelClient((_r, call) =>
      call === 1 ? '{"ok": false, "reason": "scary"}' : '{"ok": true}',
    );
    const provider = geminiPictureProvider({ outDir: out, urlPrefix: '/p', checker, draw });
    const pictures = await provider.draw({ world, look: 'stylized', round: 1, count: 2 });
    expect(pictures).toEqual([
      { id: 'round-1-1', url: '/p/round-1-1.png' },
      { id: 'round-1-2', url: '/p/round-1-2.png' },
    ]);
    expect(readFileSync(join(out, 'round-1-2.png'), 'utf8')).toBe('p3');
  });

  it("starts a change from the last round's picture, with the change checked first", async () => {
    const out = mkdtempSync(join(tmpdir(), 'gemini-'));
    writeFileSync(join(out, 'round-1-1.png'), 'OLD');
    const prompts: string[] = [];
    const froms: unknown[] = [];
    const draw: typeof geminiImage = (prompt, options) => {
      prompts.push(prompt);
      froms.push(options?.from);
      return Promise.resolve(picture('new'));
    };
    const checker = new FakeModelClient((r) =>
      r.system.includes('asked to change')
        ? '{"ok": false, "change": "a friendly mouse"}'
        : '{"ok": true}',
    );
    const provider = geminiPictureProvider({ outDir: out, urlPrefix: '/p', checker, draw });
    await provider.draw({ world, look: 'toy', round: 2, count: 1, change: 'add a famous mouse' });
    expect(prompts[0]).toContain('Change from the last picture: a friendly mouse');
    expect(prompts[0]).not.toContain('famous mouse');
    expect(froms[0]).toEqual([
      { data: Buffer.from('OLD').toString('base64'), mimeType: 'image/png' },
    ]);
  });

  it("gives up kindly when nothing passes, and retries when Gemini's filters stop a picture", async () => {
    const out = mkdtempSync(join(tmpdir(), 'gemini-'));
    const never = geminiPictureProvider({
      outDir: out,
      urlPrefix: '/p',
      checker: new FakeModelClient(() => '{"ok": false}'),
      draw: () => Promise.resolve(picture('x')),
    });
    await expect(never.draw({ world, look: 'stylized', round: 1, count: 2 })).rejects.toThrow(
      'Try again',
    );
    let n = 0;
    const blockedOnce = geminiPictureProvider({
      outDir: out,
      urlPrefix: '/p',
      checker: new FakeModelClient(() => '{"ok": true}'),
      draw: () =>
        n++ === 0
          ? Promise.reject(new GeminiBlockedError('SAFETY'))
          : Promise.resolve(picture('y')),
    });
    expect(await blockedOnce.draw({ world, look: 'stylized', round: 1, count: 1 })).toHaveLength(1);
  });
});
