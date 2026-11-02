/**
 * Writes a coder result as a runnable game folder, from the blank reference game's template.
 * Generated games live in games/generated/<id> (git-ignored), at the same depth as reference
 * games, with a node_modules link to the SDK so they build without an install.
 */
import { copyFileSync, mkdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import type { GameManifest } from '@sparkplay/spec';
import { repoRoot } from './manual.js';

const TEMPLATE = join(repoRoot, 'games', 'reference', 'blank');

export interface WrittenGame {
  dir: string;
  id: string;
}

/** Kebab-case id from a title, e.g. "Dragon Star Dash" -> "dragon-star-dash". */
export function gameId(title: string): string {
  return (
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40) || 'game'
  );
}

export function writeGame(
  manifest: GameManifest,
  scripts: string | undefined,
  options: { id?: string; root?: string; assets?: Record<string, string> } = {},
): WrittenGame {
  const id = options.id ?? gameId(manifest.title);
  const dir = join(options.root ?? join(repoRoot, 'games', 'generated'), id);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(join(dir, 'src'), { recursive: true });
  for (const file of ['index.html', 'vite.config.ts', 'tsconfig.json'])
    copyFileSync(join(TEMPLATE, file), join(dir, file));
  writeFileSync(
    join(dir, 'package.json'),
    `${JSON.stringify(
      {
        name: `@sparkplay/game-${id}`,
        version: '0.0.0',
        private: true,
        type: 'module',
        scripts: {
          build: 'vite build',
          'build:test': 'vite build --mode test --outDir dist-test',
          typecheck: 'tsc -p tsconfig.json --noEmit',
        },
        dependencies: { '@sparkplay/sdk': 'workspace:*' },
      },
      null,
      2,
    )}\n`,
  );
  writeFileSync(join(dir, 'src', 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
  writeFileSync(
    join(dir, 'src', 'asset-pack.json'),
    `${JSON.stringify(options.assets ?? {}, null, 2)}\n`,
  );
  if (scripts) writeFileSync(join(dir, 'src', 'scripts.ts'), scripts);
  writeFileSync(
    join(dir, 'src', 'main.ts'),
    scripts
      ? "import { createGame } from '@sparkplay/sdk';\nimport assets from './asset-pack.json';\nimport manifest from './manifest.json';\nimport { scripts } from './scripts';\n\ncreateGame({ parent: 'game', manifest, assets, scripts });\n"
      : "import { createGame } from '@sparkplay/sdk';\nimport assets from './asset-pack.json';\nimport manifest from './manifest.json';\n\ncreateGame({ parent: 'game', manifest, assets });\n",
  );
  // Link the SDK so the game builds without `pnpm install`.
  mkdirSync(join(dir, 'node_modules', '@sparkplay'), { recursive: true });
  const sdk = join(repoRoot, 'packages', 'sdk');
  symlinkSync(
    relative(join(dir, 'node_modules', '@sparkplay'), sdk),
    join(dir, 'node_modules', '@sparkplay', 'sdk'),
  );
  return { dir, id };
}
