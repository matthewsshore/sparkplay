/**
 * QA layer 1, static: type-check, game lint rules (determinism + lockdown + SDK-only imports),
 * the game template (vite config, CSP, asset pack wiring, dependencies), and a production
 * build (must succeed, must not contain the test API, must stay under the size limit).
 */
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, relative } from 'node:path';
import { gzipSync } from 'node:zlib';
import { ESLint } from 'eslint';
import tseslint from 'typescript-eslint';
import { GAME_CSP } from '@sparkplay/sdk/headless';
import { GAME_LINT_RULES } from '../game-lint-rules.js';
import type { QaFailure } from '../report.js';
import type { Layer, QaContext } from './layer.js';

/** Largest allowed game bundle (all JS, gzip): games are ~242 KB with the custom Phaser build. */
export const BUNDLE_LIMIT_KB = 300;
/**
 * The SDK's ground physics (Rapier, WebAssembly inlined): loaded only by games with a shaped
 * ground, counted on its own. TASKS: serve it as one shared, cached file instead.
 */
export const ENGINE_CHUNK = /^rapier-[\w-]+\.js$/;
export const ENGINE_LIMIT_KB = 2000;
/** Strings that only exist in the test API (must never ship). */
const TEST_API_MARKERS = ['__spark', 'getInputLog'];

const fail = (
  severity: QaFailure['severity'],
  message: string,
  suspectedArea: string,
): QaFailure => ({
  layer: 'static',
  severity,
  message,
  suspectedArea,
});

function read(dir: string, file: string): string | undefined {
  const path = join(dir, file);
  return existsSync(path) ? readFileSync(path, 'utf8') : undefined;
}

/** Template files every game must keep as given. */
export function checkTemplate(gameDir: string): QaFailure[] {
  const failures: QaFailure[] = [];
  const vite = read(gameDir, 'vite.config.ts');
  if (!vite)
    failures.push(
      fail(
        'blocker',
        'vite.config.ts is missing. Copy it from games/reference/blank.',
        'vite.config.ts',
      ),
    );
  else if (!vite.includes("__SPARK_TEST__: JSON.stringify(mode === 'test')")) {
    failures.push(
      fail(
        'blocker',
        "vite.config.ts must define __SPARK_TEST__ as JSON.stringify(mode === 'test'), or the test API may ship. Copy it from games/reference/blank.",
        'vite.config.ts',
      ),
    );
  }
  if (vite && !vite.includes('__SPARK_VIEW__: JSON.stringify(gameView())')) {
    failures.push(
      fail(
        'major',
        'vite.config.ts must define __SPARK_VIEW__ from the manifest, or the game ships both the 2D and 3D drawing layers. Copy it from games/reference/blank.',
        'vite.config.ts',
      ),
    );
  }
  const html = read(gameDir, 'index.html');
  if (!html) failures.push(fail('blocker', 'index.html is missing.', 'index.html'));
  else if (!html.includes(`content="${GAME_CSP}"`)) {
    failures.push(
      fail(
        'blocker',
        'index.html must carry the game Content-Security-Policy meta tag unchanged (network lockdown).',
        'index.html',
      ),
    );
  }
  const main = read(gameDir, 'src/main.ts');
  if (!main) failures.push(fail('blocker', 'src/main.ts is missing.', 'src/main.ts'));
  else {
    if (
      !/import assets from '\.\/asset-pack\.json'/.test(main) ||
      !/\bassets\b[,\s}]/.test(main.split('createGame(')[1] ?? '')
    ) {
      failures.push(
        fail(
          'major',
          "src/main.ts must import assets from './asset-pack.json' and pass them to createGame.",
          'src/main.ts',
        ),
      );
    }
    if (!main.includes('createGame('))
      failures.push(fail('blocker', 'src/main.ts never calls createGame.', 'src/main.ts'));
  }
  if (!existsSync(join(gameDir, 'src', 'asset-pack.json'))) {
    failures.push(
      fail('major', 'src/asset-pack.json is missing (it can be {}).', 'src/asset-pack.json'),
    );
  }
  const pkg = read(gameDir, 'package.json');
  if (pkg) {
    const deps = Object.keys(
      (JSON.parse(pkg) as { dependencies?: Record<string, string> }).dependencies ?? {},
    );
    const extra = deps.filter((d) => d !== '@sparkplay/sdk');
    if (extra.length > 0) {
      failures.push(
        fail(
          'blocker',
          `Games may only depend on @sparkplay/sdk; remove ${extra.join(', ')}.`,
          'package.json',
        ),
      );
    }
  }
  return failures;
}

/** Runs the game lint rules on the game's source (not its tests). */
export async function lintGame(gameDir: string): Promise<QaFailure[]> {
  const eslint = new ESLint({
    cwd: gameDir,
    overrideConfigFile: true,
    overrideConfig: [
      { ignores: ['**/*.test.ts', 'node_modules/**', 'dist/**', 'dist-test/**', '.qa/**'] },
      {
        files: ['**/*.ts', '**/*.js'],
        languageOptions: { parser: tseslint.parser, parserOptions: { sourceType: 'module' } },
        rules: GAME_LINT_RULES,
      },
    ],
  });
  const results = await eslint.lintFiles(['src']);
  return results.flatMap((r) =>
    r.messages.map((m) => fail('blocker', m.message, `${relative(gameDir, r.filePath)}:${m.line}`)),
  );
}

/** Type-checks the game with its own tsconfig. */
export function typecheckGame(gameDir: string): QaFailure[] {
  if (!existsSync(join(gameDir, 'tsconfig.json'))) {
    return [
      fail(
        'major',
        'tsconfig.json is missing. Copy it from games/reference/blank.',
        'tsconfig.json',
      ),
    ];
  }
  const tsc = createRequire(import.meta.url).resolve('typescript/bin/tsc');
  const result = spawnSync(
    process.execPath,
    [tsc, '-p', 'tsconfig.json', '--noEmit', '--pretty', 'false'],
    {
      cwd: gameDir,
      encoding: 'utf8',
    },
  );
  if (result.status === 0) return [];
  return result.stdout
    .split('\n')
    .filter((l) => /error TS\d+/.test(l))
    .slice(0, 20)
    .map((line) => {
      const area = /^([^(]+)\((\d+),/.exec(line);
      return fail(
        'major',
        line.replace(/^[^:]+:\s*/, ''),
        area ? `${area[1]!}:${area[2]!}` : 'typescript',
      );
    });
}

/** Builds the game for production into the work folder and checks the bundle. */
export async function buildGame(context: QaContext): Promise<QaFailure[]> {
  const outDir = join(context.workDir, 'build');
  try {
    const { build } = await import('vite');
    await build({
      root: context.gameDir,
      configFile: join(context.gameDir, 'vite.config.ts'),
      mode: 'production',
      logLevel: 'silent',
      build: { outDir, emptyOutDir: true },
    });
  } catch (error) {
    return [
      fail(
        'blocker',
        `The game doesn't build: ${(error as Error).message.split('\n')[0]!}`,
        'build',
      ),
    ];
  }
  const assets = join(outDir, 'assets');
  const js = existsSync(assets) ? readdirSync(assets).filter((f) => f.endsWith('.js')) : [];
  const engine = js.filter((f) => ENGINE_CHUNK.test(f));
  const gameJs = js.filter((f) => !ENGINE_CHUNK.test(f));
  const code = gameJs.map((f) => readFileSync(join(assets, f)));
  const gzipKb = code.reduce((sum, c) => sum + gzipSync(c).length, 0) / 1024;
  context.metrics.bundleKb = Math.round(gzipKb);
  const engineKb =
    engine.reduce((sum, f) => sum + gzipSync(readFileSync(join(assets, f))).length, 0) / 1024;
  if (engine.length) context.metrics.engineKb = Math.round(engineKb);
  const failures: QaFailure[] = [];
  if (engineKb > ENGINE_LIMIT_KB)
    failures.push(
      fail(
        'major',
        `The ground physics is ${Math.round(engineKb)} KB gzipped; the limit is ${ENGINE_LIMIT_KB} KB.`,
        'bundle',
      ),
    );
  const text = code.map((c) => c.toString('utf8')).join('\n');
  for (const marker of TEST_API_MARKERS) {
    if (text.includes(marker)) {
      failures.push(
        fail(
          'blocker',
          `The production build contains the test API ("${marker}"). Check vite.config.ts.`,
          'vite.config.ts',
        ),
      );
      break;
    }
  }
  if (gzipKb > BUNDLE_LIMIT_KB) {
    failures.push(
      fail(
        'major',
        `The bundle is ${Math.round(gzipKb)} KB gzipped; the limit is ${BUNDLE_LIMIT_KB} KB.`,
        'bundle',
      ),
    );
  }
  return failures;
}

export const staticLayer: Layer = {
  name: 'static',
  async run(context) {
    const failures = [
      ...checkTemplate(context.gameDir),
      ...(await lintGame(context.gameDir)),
      ...typecheckGame(context.gameDir),
    ];
    // Only build when the source is sound; a build of broken code says nothing new.
    if (!failures.some((f) => f.severity === 'blocker'))
      failures.push(...(await buildGame(context)));
    const engine = context.metrics.engineKb;
    return {
      failures,
      note: `bundle ${context.metrics.bundleKb} KB gzip${engine ? ` (+ ground physics ${engine} KB)` : ''}`,
    };
  },
};
