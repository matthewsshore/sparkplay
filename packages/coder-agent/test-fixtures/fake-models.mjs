/**
 * Fake models for the build worker's tests (`WorkerModel` points here): free and instant.
 * `goodModel` answers every request with the dragon-star-dash reference game, `badModel` with a
 * manifest that isn't valid (the build loop then skips QA).
 */
import { readFileSync } from 'node:fs';
import { FakeModelClient } from '@sparkplay/model';

const repo = new URL('../../../', import.meta.url);
const read = (path) => readFileSync(new URL(path, repo), 'utf8');

export function goodModel() {
  const manifest = read('games/reference/dragon-star-dash/src/manifest.json');
  const scripts = read('games/reference/dragon-star-dash/src/scripts.ts');
  return new FakeModelClient(
    () => `Here it is.\n\n\`\`\`json\n${manifest}\n\`\`\`\n\n\`\`\`ts\n${scripts}\`\`\`\n`,
  );
}

export function badModel() {
  return new FakeModelClient(() => 'Here it is.\n\n```json\n{ "title": "Oops" }\n```\n');
}
