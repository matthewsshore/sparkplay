/**
 * Pictures of heroes and worlds kids made ("Make my own"): /made/<game id>/<hero|world>-<round>-<i>.png, and
 * the picked hero cut out for the title card (hero-cutout-hero-<round>-<i>.png). Addressed
 * by the game's unguessable id and never changed once drawn (a new round gets new files).
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { MADE_DIR } from '@/kid/made';

const ID = /^[0-9a-f-]{36}$/i;
const FILE = /^((hero|world)-\d{1,2}-\d{1,2}\.(png|jpg)|hero-cutout-hero-\d{1,2}-\d{1,2}\.png)$/;

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string; file: string }> },
) {
  const { id, file } = await context.params;
  const path = join(MADE_DIR, id, file);
  if (!ID.test(id) || !FILE.test(file) || !existsSync(path))
    return new Response('Not found', { status: 404 });
  return new Response(readFileSync(path), {
    headers: {
      'Content-Type': file.endsWith('.jpg') ? 'image/jpeg' : 'image/png',
      'Cache-Control': 'private, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
