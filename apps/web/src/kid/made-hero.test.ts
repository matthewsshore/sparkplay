import { existsSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import type { HeroDrawing } from './made-hero';

process.env.SPARKPLAY_MADE_DIR = mkdtempSync(join(tmpdir(), 'made-'));
let made: typeof import('./made-hero');
beforeAll(async () => {
  made = await import('./made-hero');
});

const GAME = '00000000-0000-4000-8000-000000000001';

/** A fake drawing: pictures are tiny files; the model is a file named after the picture. */
function fakeDrawing(options: { model?: boolean } = {}): HeroDrawing & { asked: string[] } {
  const asked: string[] = [];
  return {
    asked,
    draw(input) {
      asked.push(`${input.description}|${input.change ?? ''}`);
      return Promise.resolve(
        Array.from({ length: input.count }, (_, i) => {
          const id = `hero-${input.round}-${i + 1}`;
          writeFileSync(join(input.outDir, `${id}.png`), id);
          return { id, url: `${input.urlPrefix}/${id}.png` };
        }),
      );
    },
    ...(options.model && {
      makeModel: ({ picture, outDir }: { picture: string; outDir: string }) => {
        const file = join(outDir, 'hero.glb');
        writeFileSync(file, picture);
        return Promise.resolve(file);
      },
    }),
  };
}

describe('"Make my own" hero', () => {
  it('describes, draws, changes, picks, makes the character, and hands it to the build', async () => {
    const drawing = fakeDrawing({ model: true });
    made.startMakingHero(GAME);
    expect(made.readMadeHero(GAME)).toMatchObject({ status: 'describing' });
    expect(made.pickingHero(made.readMadeHero(GAME))).toBe(true);

    made.describeHero(GAME, 'a mermaid with purple hair', drawing);
    expect(made.readMadeHero(GAME)!.status).toBe('drawing');
    await made.madeHeroJob(GAME);
    expect(made.readMadeHero(GAME)).toMatchObject({
      status: 'pictures',
      rounds: [{ pictures: [{ id: 'hero-1-1', url: `/made/${GAME}/hero-1-1.png` }, {}, {}] }],
    });

    expect(made.changeHero(GAME, 'a gold crown', drawing)).toBeUndefined();
    await made.madeHeroJob(GAME);
    expect(drawing.asked).toEqual([
      'a mermaid with purple hair|',
      'a mermaid with purple hair|a gold crown',
    ]);
    expect(made.readMadeHero(GAME)!.rounds).toHaveLength(2);

    expect(made.chooseHero(GAME, 'nope', drawing)).toMatch(/isn't here/);
    expect(made.chooseHero(GAME, 'hero-2-3', drawing)).toBeUndefined();
    expect(made.readMadeHero(GAME)).toMatchObject({ status: 'making', chosen: 'hero-2-3' });
    expect(made.pickingHero(made.readMadeHero(GAME))).toBe(false);

    // The build waits for the character, then gets it as the player.
    const models = await made.madeModelsFor(GAME);
    expect(models).toEqual([
      {
        id: 'made-hero',
        file: join(made.MADE_DIR, GAME, 'hero.glb'),
        kinds: ['hero'],
        words: ['a', 'mermaid', 'with', 'purple', 'hair'],
        player: true,
      },
    ]);
  });

  it('without a 3D maker the hero is ready at once and the build uses a library model', async () => {
    const drawing = fakeDrawing();
    made.startMakingHero(GAME);
    made.describeHero(GAME, 'a robot dog', drawing);
    await made.madeHeroJob(GAME);
    made.chooseHero(GAME, 'hero-1-1', drawing);
    expect(made.readMadeHero(GAME)).toMatchObject({ status: 'ready', chosen: 'hero-1-1' });
    expect(await made.madeModelsFor(GAME)).toEqual([]);
  });

  it('stops after five rounds, and going back removes it', async () => {
    const drawing = fakeDrawing();
    made.startMakingHero(GAME);
    made.describeHero(GAME, 'a cloud cat', drawing);
    await made.madeHeroJob(GAME);
    for (let i = 0; i < 4; i++) {
      made.changeHero(GAME, `change ${i}`, drawing);
      await made.madeHeroJob(GAME);
    }
    expect(made.changeHero(GAME, 'one more', drawing)).toMatch(/all the changes/);
    made.cancelMadeHero(GAME);
    expect(made.readMadeHero(GAME)).toBeUndefined();
    expect(existsSync(join(made.MADE_DIR, GAME))).toBe(false);
  });

  it('a drawing that fails says so and can be tried again', async () => {
    made.startMakingHero(GAME);
    made.describeHero(GAME, 'a dragon', {
      draw: () => Promise.reject(new Error('No picture passed the safety checks. Try again!')),
    });
    await made.madeHeroJob(GAME);
    expect(made.readMadeHero(GAME)).toMatchObject({
      status: 'failed',
      error: 'No picture passed the safety checks. Try again!',
    });
    expect(made.pickingHero(made.readMadeHero(GAME))).toBe(true);
  });
});
