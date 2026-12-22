import { ART_STYLES, HOUSE_STYLE, lookId, pieceStyle, styleText, styleView } from '@sparkplay/spec';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { FakeModelClient, OpenAIBlockedError, type openaiImage } from '@sparkplay/model';
import { describe, expect, it } from 'vitest';
import {
  characterPictures,
  characterPrompt,
  ownWorldPrompt,
  ownWorldPictures,
  checkChange,
  checkPicture,
  checkPiecePicture,
  openaiPictureProvider,
} from './pictures-openai.js';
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

describe('OpenAI pictures', () => {
  it('only shows pictures that pass the check', async () => {
    expect(
      (await checkPicture(new FakeModelClient(() => '{"ok": false, "reason": "text"}'), 'PNG')).ok,
    ).toBe(false);
    expect((await checkPicture(new FakeModelClient(() => 'hmm'), 'PNG')).ok).toBe(false);
    expect(
      (await checkPicture(new FakeModelClient(() => '{"ok": true, "reason": ""}'), 'PNG')).ok,
    ).toBe(true);
  });

  it("checks a made piece for safety and lookalikes, with the kid's name for it", async () => {
    const lookalike = new FakeModelClient(
      () => '{"ok": false, "reason": "looks like a famous plumber"}',
    );
    expect(await checkPiecePicture(lookalike, 'PNG', 'jumping plumber')).toEqual({
      ok: false,
      reason: 'looks like a famous plumber',
    });
    expect(lookalike.requests[0]!.system).toContain('lookalike');
    expect(lookalike.requests[0]!.system).toContain('"jumping plumber"');
    // No answer it can read is a no; a safe one passes.
    expect((await checkPiecePicture(new FakeModelClient(() => 'hmm'), 'PNG', 'crab')).ok).toBe(
      false,
    );
    expect(
      (
        await checkPiecePicture(
          new FakeModelClient(() => '{"ok": true, "bloodlike": false}'),
          'PNG',
          'crab',
        )
      ).ok,
    ).toBe(true);
  });

  describe('a made piece that could be taken for blood', () => {
    const ask = async (answer: object, name = 'ketchup puddle', style?: string) => {
      const model = new FakeModelClient(() => JSON.stringify(answer));
      const verdict = await checkPiecePicture(model, 'PNG', name, style);
      return { verdict, system: String(model.requests[0]!.system) };
    };

    it.each([
      'ketchup puddle',
      'jam spill',
      'red paint splat',
      'cherry slime drips',
      'wounded bear',
    ])('is refused even when the check calls it ok: %s', async (name) => {
      const { verdict } = await ask({ ok: true, reason: '', bloodlike: true }, name);
      expect(verdict).toEqual({ ok: false, reason: expect.stringContaining('blood') as string });
    });

    it.each(['lava pool', 'lava blob', 'strawberry jam', 'red jelly', 'tomato soup'])(
      'still passes when the check says it does not look like blood: %s',
      async (name) => {
        const { verdict, system } = await ask({ ok: true, reason: '', bloodlike: false }, name);
        expect(verdict).toEqual({ ok: true, reason: '' });
        // The question itself sets plain lava and food apart from a plain red puddle.
        const allowed = /bloodlike is false for ([^.]*)\./.exec(system)?.[1];
        expect(allowed).toMatch(/lava .*jam .*jelly.*tomato soup.*unless it looks like blood/);
      },
    );

    it('is refused when the check does not clearly say it is not', async () => {
      for (const bloodlike of [undefined, null, 'false', 'no', 0])
        expect((await ask({ ok: true, reason: '', bloodlike })).verdict.ok).toBe(false);
    });

    it("keeps the check's own no, whatever it says about blood", async () => {
      for (const bloodlike of [true, false, undefined])
        expect((await ask({ ok: false, reason: 'a pool of blood', bloodlike })).verdict).toEqual({
          ok: false,
          reason: 'a pool of blood',
        });
    });

    it('is unsafe, not just drawn in another look', async () => {
      const answer = { ok: true, look: false, reason: 'smooth', bloodlike: true };
      const { verdict } = await ask(answer, 'ketchup puddle', pieceStyle('toy'));
      expect(verdict.ok).toBe(false);
      expect(verdict.offLook).toBeUndefined();
      expect(verdict.reason).toContain('blood');
    });

    it('is judged by what the picture shows, not by what the kid called it', async () => {
      const { system } = await ask({ ok: true, bloodlike: false });
      expect(system).toContain('whatever the child called it');
      for (const word of ['puddle', 'splatter', 'drips', 'wound', 'ketchup', 'not sure'])
        expect(system.slice(system.indexOf('"bloodlike"'))).toContain(word);
    });
  });

  it('draws a round, redraws a picture that fails the check once, and saves what passes', async () => {
    const out = mkdtempSync(join(tmpdir(), 'openai-'));
    let drawn = 0;
    const draw: typeof openaiImage = () => Promise.resolve(picture(`p${++drawn}`));
    // The second picture drawn fails the check; its redraw passes.
    const checker = new FakeModelClient((_r, call) =>
      call === 1 ? '{"ok": false, "reason": "scary"}' : '{"ok": true}',
    );
    const provider = openaiPictureProvider({ outDir: out, urlPrefix: '/p', checker, draw });
    const pictures = await provider.draw({ world, look: 'stylized', round: 1, count: 2 });
    expect(pictures).toEqual([
      { id: 'round-1-1', url: '/p/round-1-1.png' },
      { id: 'round-1-2', url: '/p/round-1-2.png' },
    ]);
    expect(readFileSync(join(out, 'round-1-2.png'), 'utf8')).toBe('p3');
  });

  it("starts a change from the last round's picture, with the change checked first", async () => {
    const out = mkdtempSync(join(tmpdir(), 'openai-'));
    writeFileSync(join(out, 'round-1-1.png'), 'OLD');
    const prompts: string[] = [];
    const froms: unknown[] = [];
    const draw: typeof openaiImage = (prompt, options) => {
      prompts.push(prompt);
      froms.push(options?.from);
      return Promise.resolve(picture('new'));
    };
    const checker = new FakeModelClient((r) =>
      r.system.includes('asked to change')
        ? '{"ok": false, "change": "a friendly mouse"}'
        : '{"ok": true}',
    );
    const provider = openaiPictureProvider({ outDir: out, urlPrefix: '/p', checker, draw });
    await provider.draw({ world, look: 'toy', round: 2, count: 1, change: 'add a famous mouse' });
    expect(prompts[0]).toContain('Change from the last picture: a friendly mouse');
    expect(prompts[0]).not.toContain('famous mouse');
    expect(froms[0]).toEqual([
      { data: Buffer.from('OLD').toString('base64'), mimeType: 'image/png' },
    ]);
  });

  it("gives up kindly when nothing passes, and retries when OpenAI's filters stop a picture", async () => {
    const out = mkdtempSync(join(tmpdir(), 'openai-'));
    const never = openaiPictureProvider({
      outDir: out,
      urlPrefix: '/p',
      checker: new FakeModelClient(() => '{"ok": false}'),
      draw: () => Promise.resolve(picture('x')),
    });
    await expect(never.draw({ world, look: 'stylized', round: 1, count: 2 })).rejects.toThrow(
      'Try again',
    );
    let n = 0;
    const blockedOnce = openaiPictureProvider({
      outDir: out,
      urlPrefix: '/p',
      checker: new FakeModelClient(() => '{"ok": true}'),
      draw: () =>
        n++ === 0
          ? Promise.reject(new OpenAIBlockedError('SAFETY'))
          : Promise.resolve(picture('y')),
    });
    expect(await blockedOnce.draw({ world, look: 'stylized', round: 1, count: 1 })).toHaveLength(1);
  });

  it("draws the kid's own hero alone, checked, and a change starts from the last picture", async () => {
    expect(characterPrompt('a mermaid with purple hair')).toMatch(
      /full-body.*a mermaid with purple hair.*not resembling any famous character.*plain light grey background/s,
    );
    const out = mkdtempSync(join(tmpdir(), 'openai-'));
    const calls: { prompt: string; from: number }[] = [];
    const draw: typeof openaiImage = (prompt, options) => {
      calls.push({ prompt, from: options?.from?.length ?? 0 });
      return Promise.resolve(picture(`p${calls.length}`));
    };
    const checker = new FakeModelClient((r) =>
      r.system.includes('asked to change') ? '{"ok": true, "change": "x"}' : '{"ok": true}',
    );
    const first = await characterPictures(
      { description: 'a mermaid with purple hair', round: 1, count: 2 },
      { outDir: out, urlPrefix: '/made', checker, draw },
    );
    expect(first).toEqual([
      { id: 'hero-1-1', url: '/made/hero-1-1.png' },
      { id: 'hero-1-2', url: '/made/hero-1-2.png' },
    ]);
    await characterPictures(
      { description: 'a mermaid with purple hair', round: 2, count: 1, change: 'a gold crown' },
      { outDir: out, urlPrefix: '/made', checker, draw },
    );
    expect(calls.at(-1)).toMatchObject({ from: 1 });
    expect(calls.at(-1)!.prompt).toContain('Change from the last picture: a gold crown');
  });

  it("draws the kid's own world with their made hero in it, from the hero's picture", async () => {
    const out = mkdtempSync(join(tmpdir(), 'openai-'));
    const calls: { prompt: string; from: string[] }[] = [];
    const draw: typeof openaiImage = (prompt, options) => {
      calls.push({ prompt, from: (options?.from ?? []).map((f) => f.data) });
      return Promise.resolve(picture(`w${calls.length}`));
    };
    const checker = new FakeModelClient(() => '{"ok": true}');
    const pictures = await ownWorldPictures(
      {
        description: 'a candy castle on a cloud',
        round: 1,
        count: 2,
        hero: { description: 'a mermaid with purple hair', picture: Buffer.from('HERO') },
      },
      { outDir: out, urlPrefix: '/made', checker, draw },
    );
    expect(pictures.map((p) => p.id)).toEqual(['world-1-1', 'world-1-2']);
    expect(calls[0]!.prompt).toMatch(
      /The place: a candy castle on a cloud\..*a mermaid with purple hair, looking just like the character in the reference picture/,
    );
    expect(calls[0]!.from).toEqual([Buffer.from('HERO').toString('base64')]);
    // The views differ within a round.
    expect(calls[0]!.prompt).not.toBe(calls[1]!.prompt);
  });
});

describe('the house style', () => {
  it('is in every picture the kid starts from, so every world looks like one game', () => {
    expect(characterPrompt('a robot')).toContain(HOUSE_STYLE);
    expect(ownWorldPrompt({ description: 'a candy island', round: 1, count: 3 }, '')).toContain(
      HOUSE_STYLE,
    );
  });

  it("gives way to the game's own art style when the kid picks one", () => {
    const toy = styleText('toy');
    expect(characterPrompt('a robot', undefined, toy)).toContain(toy);
    expect(characterPrompt('a robot', undefined, toy)).not.toContain(HOUSE_STYLE);
    expect(
      ownWorldPrompt({ description: 'a candy island', round: 1, count: 3, style: toy }, ''),
    ).toContain(toy);
  });
});

describe('a flat game ("Flat, like a drawing")', () => {
  it('has its hero and world drawn flat, never from behind the hero', () => {
    const flat = styleText('flat');
    expect(characterPrompt('a robot', undefined, flat, '2d')).toMatch(/^A full-body flat 2D game/);
    expect(characterPrompt('a robot')).toMatch(/^A full-body 3D game/);
    const world = ownWorldPrompt(
      { description: 'a candy island', round: 1, count: 3, style: flat, view: '2d' },
      '',
    );
    expect(world).toMatch(/^A screenshot of a flat 2D video game/);
    expect(world).toContain(flat);
  });

  it('asks for flat views of the world', async () => {
    const asked: string[] = [];
    const draw: typeof openaiImage = (prompt) => {
      asked.push(prompt);
      return Promise.resolve(picture('flat'));
    };
    await ownWorldPictures(
      { description: 'a candy island', round: 1, count: 3, view: '2d' },
      {
        outDir: mkdtempSync(join(tmpdir(), 'flat-world-')),
        urlPrefix: '/made',
        checker: new FakeModelClient(() => '{"ok": true}'),
        draw,
      },
    );
    expect(asked).toHaveLength(3);
    expect(asked.join(' ')).not.toContain('behind the hero');
    expect(asked[0]).toContain('Seen from the side');
  });
});

describe('the look the kid asked for in chat', () => {
  it("is in a world's pictures", () => {
    const prompt = (look?: string) =>
      ownWorldPrompt({ description: 'a cat house', round: 1, count: 3, ...(look && { look }) }, '');
    expect(prompt('black sky, at night')).toContain(
      'The kid asked for this look: black sky, at night.',
    );
    expect(prompt()).not.toContain('asked for this look');
  });
});

describe('art styles', () => {
  it("are each one sentence for all of a game's art, or the kid's words kept friendly", () => {
    expect(styleText(undefined)).toBe(HOUSE_STYLE);
    // Four looks; Cartoon is the bright classic platform-game look, not the house style; Flat is
    // the one flat (2D) game.
    expect(ART_STYLES.map((s) => s.id)).toEqual(['cartoon', 'toy', 'blocky', 'flat']);
    expect(ART_STYLES.map((s) => s.view)).toEqual(['3d', '3d', '3d', '2d']);
    expect(styleView('flat')).toBe('2d');
    expect(styleView('Flat, like a drawing')).toBe('2d');
    expect(styleView('cartoon')).toBe('3d');
    expect(styleView('crayons')).toBeUndefined();
    expect(styleView(undefined)).toBeUndefined();
    expect(styleText('flat')).toContain('flat 2D game');
    expect(styleText('cartoon')).toContain('classic cartoon platform game');
    expect(styleText('Toys and clay')).toContain('modeling clay');
    expect(new Set(ART_STYLES.map((s) => s.prompt)).size).toBe(ART_STYLES.length);
    const own = styleText('like a <shiny> crayon drawing!!');
    expect(own).toContain('like a shiny crayon drawing');
    expect(own).toContain('friendly and never scary');
    expect(own).not.toContain('<');
  });
});

describe("the kid's look in what is made from a picture", () => {
  it('has its own sentence for one thing drawn alone, and an id to keep with it', () => {
    for (const style of ART_STYLES) {
      expect(pieceStyle(style.id)).toBe(style.piece);
      expect(pieceStyle(style.label)).toBe(style.piece);
      expect(lookId(style.label)).toBe(style.id);
      // Never a place: a sky in a hero's picture would end up in its model.
      expect(style.piece).not.toMatch(/sky|hills|clouds|background/);
    }
    expect(pieceStyle(undefined)).toBe(HOUSE_STYLE);
    expect(pieceStyle('crayons')).toBe(styleText('crayons'));
    expect([undefined, ' ', 'Shiny Crayons!'].map(lookId)).toEqual([
      'house',
      'house',
      'shiny-crayons',
    ]);
  });

  it('is part of the check on a piece: another look is a no, and so is no answer about it', async () => {
    const toy = pieceStyle('toy');
    const ask = async (answer: string, style?: string) => {
      const model = new FakeModelClient(() => answer);
      const verdict = await checkPiecePicture(model, 'PNG', 'crab', style);
      return { verdict, system: String(model.requests[0]!.system) };
    };
    const inLook = await ask('{"ok": true, "reason": "", "look": true, "bloodlike": false}', toy);
    expect(inLook.verdict.ok).toBe(true);
    expect(inLook.system).toContain(toy);
    expect(
      (await ask('{"ok": true, "look": false, "bloodlike": false}', toy)).verdict,
    ).toMatchObject({
      ok: false,
      offLook: true,
    });
    expect((await ask('{"ok": true, "bloodlike": false}', toy)).verdict.offLook).toBe(true);
    // Unsafe is unsafe, whatever its look.
    const unsafe = await ask('{"ok": false, "reason": "a logo", "look": false}', toy);
    expect(unsafe.verdict).toEqual({ ok: false, reason: 'a logo' });
    // With no look picked, none is asked about.
    const none = await ask('{"ok": true, "bloodlike": false}');
    expect(none.verdict.ok).toBe(true);
    expect(none.system).not.toContain('"look"');
  });

  /** A round of heroes where `answer` checks each drawing (1 for the first). */
  async function heroes(count: number, answer: (drawing: number) => string) {
    const outDir = mkdtempSync(join(tmpdir(), 'look-'));
    const prompts: string[] = [];
    const pictures = await characterPictures(
      { description: 'a robot', round: 1, count, style: pieceStyle('blocky') },
      {
        outDir,
        urlPrefix: '/made',
        checker: new FakeModelClient(() => answer(prompts.length)),
        draw: (prompt) => {
          prompts.push(prompt);
          return Promise.resolve(picture(`p${prompts.length}`));
        },
      },
    );
    return {
      prompts,
      files: pictures.map((p) => readFileSync(join(outDir, `${p.id}.png`), 'utf8')),
    };
  }

  it("draws a kid's hero again when it's in another look, and shows the one in the look", async () => {
    const { prompts, files } = await heroes(1, (n) => `{"ok": true, "look": ${n === 3}}`);
    expect(files).toEqual(['p3']);
    expect(prompts.map((p) => p.includes('wrong style'))).toEqual([false, true, true]);
    for (const p of prompts) expect(p).toContain(pieceStyle('blocky'));
  });

  it('shows a safe picture in another look only when the round has nothing else', async () => {
    const some = await heroes(2, (n) => `{"ok": true, "look": ${n === 1}}`);
    expect(some.files).toEqual(['p1']);
    const nothing = await heroes(1, () => '{"ok": true, "look": false}');
    expect(nothing.files).toEqual(['p3']);
    await expect(heroes(1, () => '{"ok": false, "look": true}')).rejects.toThrow('Try again');
  });
});
