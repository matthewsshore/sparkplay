/**
 * `pnpm picture-match --picture <image> --frames <image,image|folder> [--model <id>]`
 *
 * Scores frames of a built game (a rehearsal's walk, QA's screenshots) against the picture of
 * the world the kid picked, 0-10 on layout, things, style, colors and overall
 * (`picture-match.ts`), and prints the JSON. About 2 cents; needs SPARKPLAY_ANTHROPIC_API_KEY
 * (or ANTHROPIC_API_KEY), or an OpenAI key with a `gpt-` model.
 */
import { existsSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { DEFAULT_MODEL, modelClient, NO_CREDENTIALS_MESSAGE } from '@sparkplay/model';
import { judgePictureMatch } from './picture-match.js';

const { values } = parseArgs({
  args: process.argv.slice(2).filter((a) => a !== '--'),
  options: {
    picture: { type: 'string' },
    frames: { type: 'string' },
    model: { type: 'string', default: DEFAULT_MODEL },
  },
  strict: true,
});
if (!values.picture || !values.frames || !existsSync(values.picture)) {
  console.error('Usage: pnpm picture-match --picture <image> --frames <image,image|folder>');
  process.exit(2);
}
const frames = values.frames.split(',').flatMap((f) =>
  existsSync(f) && statSync(f).isDirectory()
    ? readdirSync(f)
        .filter((n) => /\.(png|jpe?g)$/i.test(n))
        .sort()
        .map((n) => join(f, n))
    : [f],
);
try {
  const match = await judgePictureMatch(modelClient(values.model), values.picture, frames);
  console.log(JSON.stringify(match, null, 2));
} catch (error) {
  const message = (error as Error).message;
  console.error(/authentication/i.test(message) ? NO_CREDENTIALS_MESSAGE : message);
  process.exit(2);
}
