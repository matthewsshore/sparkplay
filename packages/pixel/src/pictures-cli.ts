/**
 * `pnpm pictures [--world <file.json>] [--count 3] [--change "make it night"] [--check]`: draws a
 * picture round of a world with OpenAI's image model (the picture provider being tested for
 * picture-first worlds, with its safety checks) into `benchmark/pictures/<date>/<world id>/`, to compare with the world player's
 * own pictures. `--change` draws a second round from the first with that change. `--check` only
 * makes one tiny call to see that the OpenAI key works. Costs about $0.04 a picture plus the
 * checks; needs the OpenAI key (`OPENAI_API_KEY`, or a network secret for api.openai.com).
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import {
  costOf,
  OPENAI_IMAGE_MODEL,
  OPENAI_CHECK_MODEL,
  OpenAIModelClient,
  openaiImage,
  trackCost,
} from '@sparkplay/model';
import { validateWorld } from '@sparkplay/spec';
import { openaiPictureProvider } from './pictures-openai.js';
import { lookOf } from './pictures.js';

const repoRoot = join(import.meta.dirname, '..', '..', '..');
const { values } = parseArgs({
  args: process.argv.slice(2).filter((a) => a !== '--'),
  options: {
    world: { type: 'string', default: join(repoRoot, 'benchmark/worlds/mermaid-reef.json') },
    count: { type: 'string', default: '3' },
    change: { type: 'string' },
    check: { type: 'boolean', default: false },
  },
});

const checker = trackCost(new OpenAIModelClient(OPENAI_CHECK_MODEL));
if (values.check) {
  try {
    const r = await checker.generate({
      system: 'Answer with one word.',
      messages: [{ role: 'user', content: 'Say ok.' }],
      maxTokens: 50,
      effort: 'low',
    });
    console.log(`OpenAI answered "${r.text.trim()}" (${r.model}). The key works.`);
    process.exit(0);
  } catch (error) {
    console.error(`OpenAI didn't answer: ${(error as Error).message}`);
    process.exit(2);
  }
}

const result = validateWorld(JSON.parse(readFileSync(values.world, 'utf8')));
if (!result.ok) {
  console.error(`That world doesn't fit the format: ${result.errors.join('; ')}`);
  process.exit(2);
}
const world = result.value;
const date = new Date().toISOString().slice(0, 10);
const outDir = join(repoRoot, 'benchmark', 'pictures', date, world.id);
let pictureCost = 0;
const provider = openaiPictureProvider({
  outDir,
  urlPrefix: '.',
  checker,
  draw: async (prompt, options) => {
    const picture = await openaiImage(prompt, options);
    pictureCost += costOf(picture.usage, OPENAI_IMAGE_MODEL);
    return picture;
  },
});
const count = Number(values.count);
const look = lookOf(world);
const first = await provider.draw({ world, look, round: 1, count });
console.log(`Round 1: ${first.map((p) => p.id).join(', ')}`);
if (values.change) {
  const second = await provider.draw({ world, look, round: 2, count, change: values.change });
  console.log(`Round 2 ("${values.change}"): ${second.map((p) => p.id).join(', ')}`);
}
console.log(
  `Pictures in ${outDir}. Cost: $${(pictureCost + checker.costUsd).toFixed(3)} ($${pictureCost.toFixed(3)} pictures, $${checker.costUsd.toFixed(3)} safety checks).`,
);
