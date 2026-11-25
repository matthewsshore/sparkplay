/**
 * The picture-match judge: how close a built game is to the picture of the world the kid picked
 * (TASKS 12). Claude looks at the picture and frames of the game (from QA's play, or from
 * walking the hero around) and scores 0-10 on layout (the shape of the land, paths, water,
 * heights), things (the same objects), style (the same look and materials), colors, and overall
 * ("would the kid recognize their world?"). Every change to how worlds are built is measured
 * with it: `pnpm bench:looks` scores games set in a ready world against that world's picture,
 * and `pnpm picture-match` scores any frames (a rehearsal's) against a picture. About 2 cents.
 *
 * The picture a game was dressed from is kept beside it, not shipped in it
 * (`<game>/look/picture.*`, written by `attachWorldLook`).
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import type { ModelClient } from '@sparkplay/model';

export const MATCH_PARTS = ['layout', 'things', 'style', 'colors', 'overall'] as const;
export type MatchPart = (typeof MATCH_PARTS)[number];

export type PictureMatch = Record<MatchPart, number> & {
  /** One sentence: what matches and what doesn't. */
  why: string;
};

export const PICTURE_MATCH_SYSTEM =
  'You judge how closely a 3D game for kids matches the picture of the world the kid picked. The kid will compare them with their own eyes. Be strict and consistent: 10 means the game looks like the picture brought to life; 5 means the same idea with a different shape or look; 0 means nothing in common.';

const QUESTION = `The first image is the world the kid picked. The others are frames from the game built from it (the kid's hero may differ, and the game's buttons and score are drawn on top). Score 0-10 how close the game is to the picture on each of:
- layout: the shape of the land, paths, water and heights
- things: the same objects present (trees, houses, bridges...)
- style: the same look and materials
- colors: the same palette and light
- overall: would the kid recognize their world?
Reply with JSON only: {"layout":n,"things":n,"style":n,"colors":n,"overall":n,"why":"one sentence"}`;

const mediaType = (file: string): 'image/png' | 'image/jpeg' =>
  extname(file).toLowerCase() === '.png' ? 'image/png' : 'image/jpeg';

/** Reads the judge's answer; a score it left out (or an answer that isn't JSON) counts as 0. */
export function parsePictureMatch(text: string): PictureMatch {
  const number = (part: MatchPart) => {
    const m = new RegExp(`"${part}"\\s*:\\s*(\\d+(?:\\.\\d+)?)`).exec(text);
    return m ? Math.max(0, Math.min(10, Number(m[1]))) : 0;
  };
  const why = /"why"\s*:\s*"((?:[^"\\]|\\.)*)/.exec(text)?.[1] ?? '';
  return {
    ...(Object.fromEntries(MATCH_PARTS.map((p) => [p, number(p)])) as Record<MatchPart, number>),
    why,
  };
}

/** Scores frames of a game (image files) against the picture (an image file). */
export async function judgePictureMatch(
  model: ModelClient,
  picture: string,
  frames: readonly string[],
): Promise<PictureMatch> {
  if (frames.length === 0) throw new Error('The picture-match judge needs at least one frame.');
  const image = (file: string) => ({
    type: 'image' as const,
    mediaType: mediaType(file),
    data: readFileSync(file).toString('base64'),
  });
  const response = await model.generate({
    system: PICTURE_MATCH_SYSTEM,
    messages: [
      {
        role: 'user',
        content: [{ type: 'text', text: QUESTION }, image(picture), ...frames.map(image)],
      },
    ],
    maxTokens: 400,
    effort: 'low',
  });
  return parsePictureMatch(response.text);
}

/** The picture a written game was dressed from, if it has one (`<game>/look/picture.*`). */
export function gamePicture(gameDir: string): string | undefined {
  const dir = join(gameDir, 'look');
  if (!existsSync(dir)) return undefined;
  const file = readdirSync(dir).find((f) => /^picture\.(png|jpe?g)$/i.test(f));
  return file && join(dir, file);
}
