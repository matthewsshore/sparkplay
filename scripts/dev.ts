/**
 * `pnpm dev --game <name>`: run one game in the browser with a Vite dev server.
 *
 * <name> is a folder in games/reference (e.g. `blank`), or a path to any game folder
 * that contains an index.html and a vite.config.ts.
 */
import { existsSync, readdirSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { createServer } from 'vite';

const repoRoot = resolve(import.meta.dirname, '..');
const referenceDir = join(repoRoot, 'games', 'reference');

function isGameDir(dir: string): boolean {
  return existsSync(join(dir, 'index.html')) && existsSync(join(dir, 'vite.config.ts'));
}

function listReferenceGames(): string[] {
  return readdirSync(referenceDir)
    .filter((name) => statSync(join(referenceDir, name)).isDirectory())
    .filter((name) => isGameDir(join(referenceDir, name)))
    .sort();
}

function fail(message: string): never {
  console.error(`\n${message}\n`);
  console.error('Usage: pnpm dev --game <name|path> [--port <port>]');
  console.error(`Reference games: ${listReferenceGames().join(', ') || '(none yet)'}\n`);
  process.exit(1);
}

const { values } = parseArgs({
  // pnpm forwards a literal "--" when called as `pnpm dev -- --game x`; ignore it.
  args: process.argv.slice(2).filter((arg) => arg !== '--'),
  options: {
    game: { type: 'string', short: 'g' },
    port: { type: 'string', short: 'p' },
  },
  strict: true,
});

if (!values.game) fail('Missing --game.');

const candidates = [join(referenceDir, values.game), resolve(process.cwd(), values.game)];
const gameDir = candidates.find(isGameDir);
if (!gameDir) fail(`No game found for "${values.game}".`);

const port = values.port === undefined ? undefined : Number(values.port);
if (port !== undefined && !Number.isInteger(port)) fail(`--port must be a number.`);

const server = await createServer({
  root: gameDir,
  configFile: join(gameDir, 'vite.config.ts'),
  server: port === undefined ? {} : { port },
});
await server.listen();
console.log(`\nSparkplay: running ${relative(repoRoot, gameDir)}`);
server.printUrls();
