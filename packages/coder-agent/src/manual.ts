/**
 * The coder agent's knowledge: the agent manual plus the reference games as worked examples.
 * The coder only knows what is in here (CLAUDE.md: "the coder agent only knows what the manual
 * says").
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export const repoRoot = join(import.meta.dirname, '..', '..', '..');

const MANUAL_ORDER = [
  'README.md',
  'rules.md',
  'manifest-guide.md',
  'blocks.md',
  'api.md',
  'examples.md',
];

/** Concatenates the manual (in reading order) and every reference game's manifest and scripts. */
export function loadManual(root = repoRoot): string {
  const dir = join(root, 'docs', 'agent-manual');
  const parts = MANUAL_ORDER.map(
    (f) => `<manual file="${f}">\n${readFileSync(join(dir, f), 'utf8')}\n</manual>`,
  );
  const games = join(root, 'games', 'reference');
  for (const game of readdirSync(games, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort()) {
    const manifest = join(games, game, 'src', 'manifest.json');
    if (!existsSync(manifest)) continue;
    let text = `<example game="${game}">\n<file path="src/manifest.json">\n${readFileSync(manifest, 'utf8')}</file>\n`;
    const scripts = join(games, game, 'src', 'scripts.ts');
    if (existsSync(scripts))
      text += `<file path="src/scripts.ts">\n${readFileSync(scripts, 'utf8')}</file>\n`;
    parts.push(`${text}</example>`);
  }
  const small = join(dir, 'examples');
  for (const file of readdirSync(small)
    .filter((f) => f.endsWith('.json'))
    .sort()) {
    parts.push(
      `<example game="${file.replace('.json', '')}">\n<file path="src/manifest.json">\n${readFileSync(join(small, file), 'utf8')}</file>\n</example>`,
    );
  }
  return parts.join('\n\n');
}
