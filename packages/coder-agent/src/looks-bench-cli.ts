/**
 * `pnpm bench:looks [--only id,id] [--parallel 3] [--model <id>] [--director] [--fresh]`
 *
 * `--fresh` builds the fresh ideas instead (`benchmark/looks/fresh-ideas.json`, games the builder
 * was never tuned on) into `benchmark/looks/fresh/<date>/` and `benchmark/LOOKS-FRESH.md`.
 *
 * Builds the looks benchmark's kid ideas as 3D launches and writes the gallery
 * (benchmark/LOOKS.md and benchmark/looks/<date>/: pictures and results.json). Needs
 * SPARKPLAY_ANTHROPIC_API_KEY or ANTHROPIC_API_KEY. About $0.40-0.80 per game.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { readFileSync } from 'node:fs';
import { GameSpecSchema } from '@sparkplay/spec';
import { FATAL_ERROR, runBenchmark, type IdeaResult } from './bench.js';
import { sandboxQaRunner } from './build-loop.js';
import {
  loadLooksIdeas,
  LOOKS_DIR,
  looksEntry,
  looksMarkdown,
  looksRuns,
  matchFrames,
  savePicture,
  type LooksRun,
} from './looks-bench.js';
import { repoRoot } from './manual.js';
import { gamePicture, judgePictureMatch } from './picture-match.js';
import { DEFAULT_MODEL, modelClient, NO_CREDENTIALS_MESSAGE, openaiImage } from '@sparkplay/model';
import { styleText } from '@sparkplay/spec';
import { makeDesignModels } from './design-models.js';
import { makeLudoModel } from './ludo.js';

const { values } = parseArgs({
  args: process.argv.slice(2).filter((a) => a !== '--'),
  options: {
    only: { type: 'string' },
    parallel: { type: 'string', default: '3' },
    model: { type: 'string', default: DEFAULT_MODEL },
    /** Design each game with the Game Director first (stage 1). */
    director: { type: 'boolean', default: false },
    /** The fresh ideas, kept apart: a looks gain must hold on games it wasn't tuned to. */
    fresh: { type: 'boolean', default: false },
    /**
     * `ludo`: make the design's hero and pieces with Ludo first, as the app does with
     * `SPARKPLAY_CHARACTERS=ludo`, so the score is what a kid gets (needs `--director`;
     * about 15-40 Ludo credits and a few OpenAI pictures per game).
     */
    maker: { type: 'string' },
  },
  strict: true,
});

if (values.maker !== undefined && (values.maker !== 'ludo' || !values.director)) {
  console.error('--maker takes ludo, and needs --director (the pieces come from the design).');
  process.exit(2);
}
const runsDir = values.fresh ? join(LOOKS_DIR, 'fresh') : LOOKS_DIR;
const gallery = values.fresh ? 'benchmark/LOOKS-FRESH.md' : 'benchmark/LOOKS.md';
const all = loadLooksIdeas(join(LOOKS_DIR, values.fresh ? 'fresh-ideas.json' : 'ideas.json'));
const only = values.only?.split(',');
const ideas = only ? all.filter((i) => only.includes(i.id)) : all;
if (ideas.length === 0) {
  console.error('Usage: pnpm bench:looks [--only id,id] [--parallel 3]');
  process.exit(2);
}
const example = GameSpecSchema.parse(
  JSON.parse(readFileSync(join(repoRoot, 'packages/spec/examples/dragon-star-dash.json'), 'utf8')),
);
const previous = looksRuns(runsDir).at(-1);
const date = new Date().toISOString().slice(0, 10);
const folder = `${date}${values.director ? '-director' : ''}${values.maker ? `-${values.maker}` : ''}${previous?.date === date ? `-${Date.now() % 100000}` : ''}`;
const dir = join(runsDir, folder);
const line = (r: IdeaResult) =>
  `${r.outcome.padEnd(8)} ${r.id.padEnd(18)} looks ${String(r.launch?.looks?.score ?? '-').padEnd(3)} $${r.costUsd.toFixed(2)}  ${(r.durationMs / 1000).toFixed(0)}s  ${r.launch?.firstFailure ?? r.error ?? ''}`.slice(
    0,
    200,
  );

let results: IdeaResult[];
try {
  results = await runBenchmark({
    ideas,
    model: modelClient(values.model),
    qa: sandboxQaRunner(),
    stages: ['launch'],
    parallel: Number(values.parallel),
    example,
    director: values.director,
    ...(values.maker && {
      makeModels: (design, spec, id) =>
        makeDesignModels({
          design,
          outDir: join(LOOKS_DIR, 'made', id),
          // Shared across runs, as the app's library is across kids.
          library: { dir: join(LOOKS_DIR, 'library') },
          draw: openaiImage,
          style: styleText(spec.flavor.artStyle?.value),
          makeModel: async ({ picture, id: modelId, outDir, triangles, rig }) =>
            (await makeLudoModel({ picture, id: modelId, outDir, rig, ...(!rig && { triangles }) }))
              .file,
          log: (l) => console.error(`[made ${id}] ${l}`),
        }),
    }),
    onResult: (r) => console.error(line(r)),
  });
} catch (error) {
  const message = (error as Error).message;
  console.error(
    /authentication/i.test(message) ? NO_CREDENTIALS_MESSAGE : `The benchmark stopped: ${message}`,
  );
  process.exit(2);
}
// A run that stopped on a billing or key error still saves the games that finished.
const stopped = results.some((r) => r.outcome === 'error' && FATAL_ERROR.test(r.error ?? ''));
if (stopped) {
  results = results.filter((r) => r.outcome !== 'error');
  console.error(
    `The benchmark stopped: the API refused the key (no credit or a bad key). Saving the ${results.length} games that finished.`,
  );
  if (results.length === 0) process.exit(2);
}
mkdirSync(dir, { recursive: true });
// Games set in a world with a picture (a ready world) are also judged against that picture.
const judge = modelClient(values.model);
const match = async (r: IdeaResult) => {
  const picture = r.launch?.gameDir && gamePicture(r.launch.gameDir);
  const frames = matchFrames(r.launch?.cover);
  if (!picture || frames.length === 0) return {};
  try {
    const m = await judgePictureMatch(judge, picture, frames);
    return { match: m.overall, matchWhy: m.why };
  } catch {
    return {};
  }
};
const run: LooksRun = {
  date,
  ...(values.director && { variant: 'with the Game Director' }),
  entries: await Promise.all(
    results.map(async (r) => {
      const entry = looksEntry(
        ideas.find((i) => i.id === r.id)!,
        r,
      );
      const image = savePicture(r.launch?.cover, dir, r.id);
      return { ...entry, ...(image && { image }), ...(await match(r)) };
    }),
  ),
};
writeFileSync(join(dir, 'results.json'), `${JSON.stringify(run, null, 2)}\n`);
writeFileSync(
  join(repoRoot, gallery),
  looksMarkdown(run, values.fresh ? `fresh/${folder}` : folder, previous),
);
const scored = run.entries.flatMap((e) => (e.score === null ? [] : [e.score]));
console.log(
  `Built ${run.entries.filter((e) => e.outcome === 'pass').length} of ${run.entries.length}; mean looks ${scored.length ? (scored.reduce((a, b) => a + b, 0) / scored.length).toFixed(1) : '-'}; total $${run.entries.reduce((n, e) => n + e.costUsd, 0).toFixed(2)}. Gallery: ${gallery}`,
);
