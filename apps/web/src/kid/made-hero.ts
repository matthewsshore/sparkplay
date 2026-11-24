/**
 * "Make my own" hero (kid-test critical path, step 3): the kid says or types their hero, Pixel
 * checks the words (the guided "something else" path), then draws a round of pictures of it; the
 * kid picks one or asks for a change, and the picked picture becomes an animated 3D character in
 * the background (`makeCharacter` in `@sparkplay/coder-agent`) while the kid carries on. Builds
 * wait for it (`madeModelsFor`) and put it in the game as the player.
 *
 * Each game's made hero lives in `<dir>/<game id>/`: `hero.json` (where it's at), the pictures
 * (`hero-<round>-<i>.png`, served by /made/<game id>/...) and the model (`hero.glb`).
 *
 * Pictures come from OpenAI with `SPARKPLAY_PICTURES=openai` (and its key), checked by Claude when
 * a Claude key is set (else OpenAI's mid model); otherwise from the dev pictures (the hero cards'
 * model pictures, free). The 3D character is made with Tripo with `SPARKPLAY_CHARACTERS=tripo`
 * (about 95 credits each); otherwise the build uses a library model for the kid's words.
 */
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type * as CoderAgentModule from '@sparkplay/coder-agent';
import type { MadeModel } from '@sparkplay/coder-agent';
import type { WorldPicture } from '@sparkplay/pixel';
import { APP_DIR } from '@/db/client';
import { singleton } from '@/singleton';

export const MADE_DIR = process.env.SPARKPLAY_MADE_DIR ?? join(APP_DIR, '.data', 'made');
/** Pictures per round, and at most this many rounds (like world pictures). */
export const HERO_PICTURES = 3;
export const MAX_HERO_ROUNDS = 5;

export type MadeHeroStatus = 'describing' | 'drawing' | 'pictures' | 'making' | 'ready' | 'failed';

export interface MadeHero {
  status: MadeHeroStatus;
  /** The kid's words for their hero (checked by Pixel, personal details removed). */
  description?: string;
  rounds: { pictures: WorldPicture[]; change?: string }[];
  /** The picked picture's id. */
  chosen?: string;
  /** The 3D model, once made. */
  model?: string;
  error?: string;
}

const coderAgent = (): Promise<typeof CoderAgentModule> =>
  import(/* turbopackIgnore: true */ '@sparkplay/coder-agent');
const dirOf = (gameId: string) => join(MADE_DIR, gameId);
const jobs = () => singleton('made-hero-jobs', () => new Map<string, Promise<void>>());

export function readMadeHero(gameId: string): MadeHero | undefined {
  const file = join(dirOf(gameId), 'hero.json');
  return existsSync(file) ? (JSON.parse(readFileSync(file, 'utf8')) as MadeHero) : undefined;
}

function save(gameId: string, hero: MadeHero): MadeHero {
  mkdirSync(dirOf(gameId), { recursive: true });
  writeFileSync(join(dirOf(gameId), 'hero.json'), `${JSON.stringify(hero, null, 2)}\n`);
  return hero;
}

/** The hero screen shows while the kid describes, waits for or picks pictures. */
export function pickingHero(hero: MadeHero | undefined): boolean {
  return !!hero && !hero.chosen && hero.status !== 'ready';
}

function runJob(gameId: string, job: () => Promise<void>) {
  const running = jobs();
  if (running.has(gameId)) return;
  const promise = job()
    .catch((error: unknown) => {
      console.error(`[made-hero] ${gameId}:`, error);
      const hero = readMadeHero(gameId);
      if (hero)
        save(gameId, {
          ...hero,
          status: 'failed',
          error: (error instanceof Error ? error.message : String(error)).slice(0, 300),
        });
    })
    .finally(() => running.delete(gameId));
  running.set(gameId, promise);
}

/** Waits for a game's background job (builds and tests). */
export async function madeHeroJob(gameId: string): Promise<void> {
  await jobs().get(gameId);
}

/** "Make my own" tapped: ask the kid about their hero. */
export function startMakingHero(gameId: string): MadeHero {
  rmSync(dirOf(gameId), { recursive: true, force: true });
  return save(gameId, { status: 'describing', rounds: [] });
}

/** Back to the ready-made heroes. */
export function cancelMadeHero(gameId: string): void {
  rmSync(dirOf(gameId), { recursive: true, force: true });
}

export interface HeroDrawing {
  /** Draws a round (real pictures or dev ones). */
  draw(input: {
    description: string;
    round: number;
    count: number;
    change?: string;
    outDir: string;
    urlPrefix: string;
  }): Promise<WorldPicture[]>;
  /** Makes the 3D model from the picked picture, or undefined to use a library model. */
  makeModel?: (input: { picture: string; outDir: string }) => Promise<string>;
}

/** The kid's words passed Pixel's check: draw the first round. */
export function describeHero(gameId: string, description: string, drawing: HeroDrawing): void {
  save(gameId, { status: 'drawing', description, rounds: [] });
  drawRound(gameId, drawing);
}

/** The kid asked for a change: draw another round from the last one. */
export function changeHero(gameId: string, change: string, drawing: HeroDrawing): string | void {
  const hero = readMadeHero(gameId);
  if (!hero?.description || hero.status !== 'pictures') return 'Wait for the pictures first!';
  if (hero.rounds.length >= MAX_HERO_ROUNDS) return "That's all the changes for now. Pick one!";
  save(gameId, { ...hero, status: 'drawing' });
  drawRound(gameId, drawing, change.trim().slice(0, 120));
}

function drawRound(gameId: string, drawing: HeroDrawing, change?: string) {
  runJob(gameId, async () => {
    const hero = readMadeHero(gameId)!;
    const round = hero.rounds.length + 1;
    const pictures = await drawing.draw({
      description: hero.description!,
      round,
      count: HERO_PICTURES,
      ...(change && { change }),
      outDir: dirOf(gameId),
      urlPrefix: `/made/${gameId}`,
    });
    save(gameId, {
      ...readMadeHero(gameId)!,
      status: 'pictures',
      rounds: [...hero.rounds, { pictures, ...(change && { change }) }],
    });
  });
}

/** The kid picked a picture: make the 3D character in the background. */
export function chooseHero(gameId: string, pictureId: string, drawing: HeroDrawing): string | void {
  const hero = readMadeHero(gameId);
  const picture = hero?.rounds.flatMap((r) => r.pictures).find((p) => p.id === pictureId);
  if (!hero || !picture) return "That picture isn't here any more. Pick another!";
  if (!drawing.makeModel) {
    save(gameId, { ...hero, chosen: pictureId, status: 'ready' });
    return;
  }
  save(gameId, { ...hero, chosen: pictureId, status: 'making' });
  const make = drawing.makeModel;
  runJob(gameId, async () => {
    const model = await make({
      picture: join(dirOf(gameId), `${pictureId}.png`),
      outDir: dirOf(gameId),
    });
    save(gameId, { ...readMadeHero(gameId)!, status: 'ready', model });
  });
}

/**
 * The models made for a game, for its build: the kid's hero once it's made (waiting for it if
 * it's still being made). A hero that failed to make is left out (the build uses a library model).
 */
export async function madeModelsFor(gameId: string): Promise<MadeModel[]> {
  await madeHeroJob(gameId);
  const hero = readMadeHero(gameId);
  if (hero?.status !== 'ready' || !hero.model || !existsSync(hero.model)) return [];
  const words = (hero.description ?? '').toLowerCase().match(/[a-z]+/g) ?? [];
  return [{ id: 'made-hero', file: hero.model, kinds: ['hero'], words, player: true }];
}

/** The real drawing (OpenAI pictures, Tripo models) or the free dev one, from the environment. */
export function heroDrawing(env: Record<string, string | undefined> = process.env): HeroDrawing {
  const real = env.SPARKPLAY_PICTURES === 'openai';
  const tripo = env.SPARKPLAY_CHARACTERS === 'tripo';
  return {
    async draw(input) {
      if (!real) return devPictures(input);
      const pixel = await import('@sparkplay/pixel');
      const model = await import('@sparkplay/model');
      // Claude checks pictures when it can (the model Pixel uses with kids).
      const checker =
        env.SPARKPLAY_ANTHROPIC_API_KEY || env.ANTHROPIC_API_KEY
          ? new model.AnthropicModelClient()
          : new model.OpenAIModelClient('gpt-6.1-terra');
      return pixel.characterPictures(input, {
        outDir: input.outDir,
        urlPrefix: input.urlPrefix,
        checker,
      });
    },
    ...(tripo && {
      async makeModel({ picture, outDir }: { picture: string; outDir: string }) {
        const made = await (
          await coderAgent()
        ).makeCharacter({ picture: readFileSync(picture), id: 'hero', outDir });
        console.log(`[made-hero] made a character: ${made.credits} credits, ${made.seconds} s`);
        return made.file;
      },
    }),
  };
}

/** Free pictures for development and tests: the hero cards' model pictures. */
function devPictures(input: { round: number; count: number; outDir: string; urlPrefix: string }) {
  const cards = [
    'kenney-cube-pets--animal-fox',
    'kenney-cube-pets--animal-bunny',
    'generated--mermaid',
  ];
  mkdirSync(input.outDir, { recursive: true });
  return Promise.resolve(
    cards.slice(0, input.count).map((card, i) => {
      const id = `hero-${input.round}-${i + 1}`;
      copyFileSync(
        join(APP_DIR, 'public', 'cards', `${card}.png`),
        join(input.outDir, `${id}.png`),
      );
      return { id, url: `${input.urlPrefix}/${id}.png` };
    }),
  );
}
