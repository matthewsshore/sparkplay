/**
 * A design's hero and pieces made with a 3D maker, the way the web app makes them for a kid
 * (`startPieces` and the hero in `apps/web/src/kid/made.ts`): each is drawn, then made into a
 * model, unless the shared library or the model packs already have it. The looks benchmark
 * uses this (`pnpm bench:looks --maker ludo`) so it scores what a kid really gets.
 */
import type { GameDesign } from '@sparkplay/spec';
import { MODEL_KINDS, type MadeModel } from './models.js';
import { makeWorldThings, type Draw, type WorldLibrary, type WorldThing } from './world-look.js';

/** The design's things that are the game's pieces (as in the app's `piecesOf`). */
const PIECE_ROLES = new Set(['collectible', 'enemy', 'hazard', 'power-up', 'goal', 'helper']);

const plain = (id: string) => id.replace(/-/g, ' ').toLowerCase().trim();
const wordsOf = (s: string) => s.toLowerCase().match(/[a-z]+/g) ?? [];

/** What gets drawn and made: the hero first, then the pieces. */
export function designPieces(design: GameDesign): WorldThing[] {
  const hero: WorldThing = {
    name: plain(design.hero.id),
    description: `${design.hero.description}; the game's hero, a whole character standing`,
  };
  const pieces = design.things
    .filter((t) => PIECE_ROLES.has(t.role))
    .map((t) => ({ name: plain(t.id), description: t.description }));
  return [hero, ...pieces].filter((p, i, all) => all.findIndex((o) => o.name === p.name) === i);
}

export interface MakeModel {
  (input: {
    picture: Buffer;
    id: string;
    outDir: string;
    triangles: number;
    /** The hero: rigged and animated (idle, walk, run, jump). */
    rig: boolean;
  }): Promise<string>;
}

/** Makes what the library and packs lack; the models a build should use for this design. */
export async function makeDesignModels(options: {
  design: GameDesign;
  outDir: string;
  library: WorldLibrary;
  draw: Draw;
  makeModel: MakeModel;
  style?: string;
  log?: (line: string) => void;
}): Promise<MadeModel[]> {
  const pieces = designPieces(options.design);
  const made = await makeWorldThings({
    things: [],
    pieces,
    outDir: options.outDir,
    library: options.library,
    draw: options.draw,
    // The kid's hero is always their own (as in the app), never a pack stand-in.
    ownMade: [pieces[0]!.name],
    // The hero is the first piece (`piece-1`): it is rigged; the rest are props.
    makeModel: (input) => options.makeModel({ ...input, rig: input.id === 'piece-1' }),
    ...(options.style && { style: options.style }),
    ...(options.log && { log: options.log }),
  });
  const models: MadeModel[] = [];
  made.forEach((thing, i) => {
    if (!thing.file) return;
    if (i === 0)
      models.push({
        id: 'made-hero',
        file: thing.file,
        kinds: ['hero'],
        words: wordsOf(options.design.hero.description),
        player: true,
      });
    else
      models.push({
        id: `made-piece-${i}`,
        file: thing.file,
        kinds: [...MODEL_KINDS],
        words: wordsOf(thing.name),
      });
  });
  return models;
}
