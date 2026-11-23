/**
 * Pictures from a world's picture rounds: /world-pictures/<world id>/round-<n>-<i>.png. Addressed
 * by the world's unguessable id and never changed once drawn (a new round gets new files).
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { WORLD_PICTURES_DIR } from '@/worlds/worlds';

const ID = /^[0-9a-f-]{36}$/i;
const FILE = /^round-\d{1,2}-\d{1,2}\.png$/;

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string; file: string }> },
) {
  const { id, file } = await context.params;
  const path = join(WORLD_PICTURES_DIR, id, file);
  if (!ID.test(id) || !FILE.test(file) || !existsSync(path))
    return new Response('Not found', { status: 404 });
  return new Response(readFileSync(path), {
    headers: {
      'Content-Type': 'image/png',
      'Cache-Control': 'private, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
