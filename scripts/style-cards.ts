/**
 * `pnpm style-cards [--only cartoon,toy,flat]`: the picture on each look's card ("What should it look
 * like?"): the same little scene (a fox on a path by a cottage) drawn in each look's own sentence
 * (`ART_STYLES` in `packages/spec`), checked like every picture kids see, into
 * `apps/web/public/cards/style--<id>.jpg`. Run after changing a look. About $0.04 a card; needs the
 * OpenAI key (`OPENAI_API_KEY`, or a network secret for api.openai.com).
 */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import sharp from 'sharp';

const root = join(import.meta.dirname, '..');
const { values } = parseArgs({
  args: process.argv.slice(2).filter((a) => a !== '--'),
  options: { only: { type: 'string' } },
});

interface Picture {
  data: string;
}
const { ART_STYLES } = (await import(join(root, 'packages/spec/dist/index.js'))) as {
  ART_STYLES: readonly { id: string; label: string; prompt: string }[];
};
const { openaiImage, OpenAIModelClient, OPENAI_CHECK_MODEL } = (await import(
  join(root, 'packages/model/dist/model.js')
)) as {
  openaiImage: (prompt: string) => Promise<Picture>;
  OpenAIModelClient: new (model: string) => unknown;
  OPENAI_CHECK_MODEL: string;
};
const { checkPicture } = (await import(join(root, 'packages/pixel/dist/pictures-openai.js'))) as {
  checkPicture: (checker: unknown, picture: string) => Promise<{ ok: boolean; reason?: string }>;
};

/** The scene every card shows, so the cards differ only in their look. */
export const CARD_SCENE =
  'A square picture of a little orange fox standing on a grassy path beside a small cottage and a tree, on a bright sunny day. No text.';

const only = values.only?.split(',');
const checker = new OpenAIModelClient(OPENAI_CHECK_MODEL);
const outDir = join(root, 'apps/web/public/cards');
mkdirSync(outDir, { recursive: true });
let failed = false;
for (const style of ART_STYLES.filter((s) => !only || only.includes(s.id))) {
  const picture = await openaiImage(`${style.prompt} ${CARD_SCENE}`);
  const verdict = await checkPicture(checker, picture.data);
  if (!verdict.ok) {
    console.error(`${style.id}: the picture didn't pass the checks (${verdict.reason ?? ''}).`);
    failed = true;
    continue;
  }
  const file = join(outDir, `style--${style.id}.jpg`);
  await sharp(Buffer.from(picture.data, 'base64'))
    .resize(384, 384, { fit: 'cover' })
    .jpeg({ quality: 82 })
    .toFile(file);
  console.log(`${style.label}: ${file}`);
}
process.exit(failed ? 1 : 0);
