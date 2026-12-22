/**
 * Mutations: ways to break a reference game that QA should catch. Each one copies a game,
 * breaks it, and says which QA layer is expected to notice. The catch rate across all of them
 * measures QA (Phase 0 target: 95% or more).
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { QaLayer } from '../report.js';
import { editFile } from './workspace.js';

export interface Mutation {
  id: string;
  description: string;
  /** Reference game to break. */
  game: 'dragon-star-dash' | 'bunny-garden-dash' | 'robo-rush' | 'fox-forest' | 'cat-vs-broccoli';
  /** The layer that should catch it. */
  expectedLayer: QaLayer;
  apply(dir: string): void;
}

type Manifest = {
  rules: Record<string, unknown> & { win: Record<string, unknown> };
  entities: Record<
    string,
    {
      asset?: string;
      size?: { width: number; height: number };
      behaviors: Record<string, unknown>[];
    }
  >;
  scenes: { spawns: Record<string, unknown>[]; [k: string]: unknown }[];
  assets: Record<string, Record<string, unknown>>;
  display?: Record<string, unknown>;
  hooks: Record<string, unknown>[];
  player: string;
};

function editManifest(dir: string, change: (m: Manifest) => void): void {
  const path = join(dir, 'src', 'manifest.json');
  const m = JSON.parse(readFileSync(path, 'utf8')) as Manifest;
  change(m);
  writeFileSync(path, JSON.stringify(m, null, 2));
}

/** Adds a script function to src/scripts.ts and hooks it up (game must have scripts.ts). */
function addScript(dir: string, name: string, body: string, hook: Record<string, unknown>): void {
  editFile(dir, 'src/scripts.ts', (s) =>
    s.replace(
      'export const scripts: Record<string, ScriptFn> = {',
      `export const scripts: Record<string, ScriptFn> = {\n  ${name}: (context) => {\n    ${body}\n  },`,
    ),
  );
  editManifest(dir, (m) => m.hooks.push({ ...hook, script: name }));
}

const behaviorOf = (m: Manifest, entity: string, type: string) =>
  m.entities[entity]!.behaviors.find((b) => b.type === type)!;

export const MUTATIONS: Mutation[] = [
  // ----- Static: template, lockdown, determinism, code -----
  {
    id: 'csp-removed',
    description: 'CSP meta tag removed from index.html',
    game: 'dragon-star-dash',
    expectedLayer: 'static',
    apply: (d) =>
      editFile(d, 'index.html', (s) =>
        s.replace(/<meta\s+http-equiv="Content-Security-Policy"[\s\S]*?\/>/, ''),
      ),
  },
  {
    id: 'test-api-ships',
    description: 'vite.config always enables the test API',
    game: 'dragon-star-dash',
    expectedLayer: 'static',
    apply: (d) =>
      editFile(d, 'vite.config.ts', (s) =>
        s.replace("JSON.stringify(mode === 'test')", 'JSON.stringify(true)'),
      ),
  },
  {
    id: 'math-random',
    description: 'script uses Math.random',
    game: 'dragon-star-dash',
    expectedLayer: 'static',
    apply: (d) =>
      addScript(d, 'roll', 'if (Math.random() > 2) context.addScore(1);', { on: 'update' }),
  },
  {
    id: 'date-now',
    description: 'script uses Date.now',
    game: 'fox-forest',
    expectedLayer: 'static',
    apply: (d) => addScript(d, 'clock', "if (Date.now() < 0) context.say('x');", { on: 'update' }),
  },
  {
    id: 'set-timeout',
    description: 'script uses setTimeout',
    game: 'cat-vs-broccoli',
    expectedLayer: 'static',
    apply: (d) => addScript(d, 'later', "setTimeout(() => context.say('x'), 10);", { on: 'start' }),
  },
  {
    id: 'fetch',
    description: 'script calls fetch',
    game: 'dragon-star-dash',
    expectedLayer: 'static',
    apply: (d) => addScript(d, 'phoneHome', "void fetch('https://example.com');", { on: 'start' }),
  },
  {
    id: 'local-storage',
    description: 'script writes localStorage',
    game: 'fox-forest',
    expectedLayer: 'static',
    apply: (d) => addScript(d, 'remember', "localStorage.setItem('k', 'v');", { on: 'start' }),
  },
  {
    id: 'eval',
    description: 'script uses eval',
    game: 'cat-vs-broccoli',
    expectedLayer: 'static',
    apply: (d) => addScript(d, 'evil', "eval('1');", { on: 'start' }),
  },
  {
    id: 'foreign-import',
    description: 'main.ts imports another package',
    game: 'dragon-star-dash',
    expectedLayer: 'static',
    apply: (d) => editFile(d, 'src/main.ts', (s) => `import 'lodash';\n${s}`),
  },
  {
    id: 'type-error',
    description: 'type error in a script',
    game: 'fox-forest',
    expectedLayer: 'static',
    apply: (d) =>
      editFile(d, 'src/scripts.ts', (s) => `${s}\nexport const oops: number = 'nope';\n`),
  },
  {
    id: 'syntax-error',
    description: 'syntax error in main.ts',
    game: 'dragon-star-dash',
    expectedLayer: 'static',
    apply: (d) => editFile(d, 'src/main.ts', (s) => `${s}\ncreateGame({ parent: 'game',, });\n`),
  },
  {
    id: 'manifest-json',
    description: 'manifest is not valid JSON',
    game: 'bunny-garden-dash',
    expectedLayer: 'static',
    apply: (d) => editFile(d, 'src/manifest.json', (s) => s.slice(0, -10)),
  },
  {
    id: 'manifest-typo',
    description: 'manifest spawns an unknown entity',
    game: 'bunny-garden-dash',
    expectedLayer: 'static',
    apply: (d) => editManifest(d, (m) => (m.scenes[0]!.spawns[2]!.entity = 'hedgehogg')),
  },
  {
    id: 'top-level-let',
    description: 'script keeps state in a module variable',
    game: 'dragon-star-dash',
    expectedLayer: 'static',
    apply: (d) =>
      editFile(
        d,
        'src/scripts.ts',
        (s) => `${s}\nlet counter = 0;\nexport const bump = () => counter++;\n`,
      ),
  },
  {
    id: 'extra-dependency',
    description: 'package.json adds a dependency',
    game: 'robo-rush',
    expectedLayer: 'static',
    apply: (d) =>
      editFile(d, 'package.json', (s) =>
        s.replace(
          '"@sparkplay/sdk": "workspace:*"',
          '"@sparkplay/sdk": "workspace:*", "left-pad": "1.3.0"',
        ),
      ),
  },
  {
    id: 'aliased-math',
    description: 'Math copied into a variable to dodge the rules',
    game: 'cat-vs-broccoli',
    expectedLayer: 'static',
    apply: (d) =>
      editFile(
        d,
        'src/scripts.ts',
        (s) => `${s}\nconst M = Math;\nexport const r = () => M.random();\n`,
      ),
  },

  // ----- Smoke: start-up and runtime errors, input -----
  {
    id: 'no-create-game',
    description: 'main.ts never starts the game',
    game: 'robo-rush',
    expectedLayer: 'smoke',
    apply: (d) =>
      editFile(d, 'src/main.ts', (s) => s.replace(/createGame\(\{[^)]*\}\);/, 'void createGame;')),
  },
  {
    id: 'crash-at-start',
    description: 'main.ts throws before starting',
    game: 'bunny-garden-dash',
    expectedLayer: 'smoke',
    apply: (d) => editFile(d, 'src/main.ts', (s) => `throw new Error('boom');\n${s}`),
  },
  {
    id: 'crash-in-update',
    description: 'script throws every update',
    game: 'dragon-star-dash',
    expectedLayer: 'smoke',
    apply: (d) => addScript(d, 'broken', "throw new Error('update broke');", { on: 'update' }),
  },
  {
    id: 'crash-on-start',
    description: 'script throws when the scene starts',
    game: 'fox-forest',
    expectedLayer: 'smoke',
    apply: (d) => addScript(d, 'broken', "throw new Error('start broke');", { on: 'start' }),
  },
  {
    id: 'frozen-player',
    description: 'player movement speed set to 0',
    game: 'bunny-garden-dash',
    expectedLayer: 'smoke',
    apply: (d) => editManifest(d, (m) => (behaviorOf(m, 'bunny', 'top-down').speed = 0)),
  },
  {
    id: 'bad-api-call',
    description: 'script calls the SDK with bad values',
    game: 'cat-vs-broccoli',
    expectedLayer: 'smoke',
    apply: (d) => addScript(d, 'bad', 'context.addScore(0.5);', { on: 'every', seconds: 1 }),
  },

  // ----- Play: needs playing to find -----
  {
    id: 'spawn-flood',
    description: 'script spawns 20 entities every step',
    game: 'dragon-star-dash',
    expectedLayer: 'play',
    apply: (d) =>
      addScript(d, 'flood', "for (let i = 0; i < 20; i++) context.spawn('rainbow', 360, 640);", {
        on: 'update',
      }),
  },
  {
    id: 'crash-on-collect',
    description: 'script throws when a star is collected',
    game: 'dragon-star-dash',
    expectedLayer: 'play',
    apply: (d) =>
      addScript(d, 'brokenCollect', "throw new Error('collect broke');", {
        on: 'collect',
        entity: 'star',
      }),
  },
  {
    id: 'crash-on-odd-input',
    description: 'script throws only for down+left',
    game: 'dragon-star-dash',
    expectedLayer: 'play',
    apply: (d) =>
      addScript(
        d,
        'odd',
        "if (context.input.isDown('down') && context.input.isDown('left')) throw new Error('odd');",
        { on: 'update' },
      ),
  },
  {
    id: 'crash-on-stomp',
    description: 'script throws when a slime is stomped',
    game: 'fox-forest',
    expectedLayer: 'play',
    apply: (d) =>
      editFile(d, 'src/scripts.ts', (s) =>
        s.replace("context.say('Boing!', 1);", "throw new Error('stomp broke');"),
      ),
  },
  {
    id: 'crash-late',
    description: 'script throws after 20 seconds',
    game: 'cat-vs-broccoli',
    expectedLayer: 'play',
    apply: (d) =>
      addScript(d, 'late', "if (context.sceneTime > 20) throw new Error('late');", {
        on: 'update',
      }),
  },

  // ----- Fairness: winnable, losable, not over in seconds -----
  {
    id: 'win-impossible',
    description: 'win needs 999 stars but the spawner is gone',
    game: 'dragon-star-dash',
    expectedLayer: 'fairness',
    apply: (d) =>
      editManifest(d, (m) => {
        m.rules.win = { type: 'collect', entity: 'star', count: 999 };
        m.scenes[0]!.spawns = m.scenes[0]!.spawns.filter((s) => s.entity !== 'star-spawner');
      }),
  },
  {
    id: 'goal-in-the-sky',
    description: 'the flag floats out of reach',
    game: 'fox-forest',
    expectedLayer: 'fairness',
    apply: (d) =>
      editManifest(d, (m) => {
        const flag = m.scenes[0]!.spawns.find((s) => s.entity === 'flag')!;
        flag.y = 250;
      }),
  },
  {
    id: 'instant-loss',
    description: 'one life and a hazard on the spawn point',
    game: 'bunny-garden-dash',
    expectedLayer: 'fairness',
    apply: (d) =>
      editManifest(d, (m) => {
        m.rules.lives = 1;
        m.scenes[0]!.spawns.push({ place: 'at', entity: 'hedgehog', x: 360, y: 1120 });
      }),
  },
  {
    id: 'five-second-game',
    description: 'time limit of 5 seconds',
    game: 'dragon-star-dash',
    expectedLayer: 'fairness',
    apply: (d) => editManifest(d, (m) => (m.rules.timeLimit = 5)),
  },
  {
    id: 'weak-jump',
    description: 'the robot can barely jump',
    game: 'robo-rush',
    expectedLayer: 'fairness',
    apply: (d) =>
      editManifest(d, (m) => (behaviorOf(m, 'robot', 'auto-runner').jumpStrength = 150)),
  },
  {
    id: 'rocket-broccoli',
    description: 'broccoli chase at 900 px/s',
    game: 'cat-vs-broccoli',
    expectedLayer: 'fairness',
    apply: (d) => editManifest(d, (m) => (behaviorOf(m, 'broccoli', 'chase').speed = 900)),
  },
  {
    id: 'win-at-start',
    description: 'the game is won the moment it starts',
    game: 'bunny-garden-dash',
    expectedLayer: 'fairness',
    apply: (d) =>
      editManifest(d, (m) => (m.rules.win = { type: 'collect', entity: 'carrot', count: 1 })),
  },

  // ----- Spec match: looks wrong -----
  {
    id: 'invisible-player',
    description: 'the player has no picture',
    game: 'dragon-star-dash',
    expectedLayer: 'spec-match',
    apply: (d) => editManifest(d, (m) => delete m.entities.dragon!.asset),
  },
  {
    id: 'blank-screen',
    description: 'everything drawn in the background color',
    game: 'bunny-garden-dash',
    expectedLayer: 'spec-match',
    apply: (d) => {
      // Shapes only: its pictures would show whatever the placeholders' color.
      editFile(d, 'src/asset-pack.json', () => '{}');
      editManifest(d, (m) => {
        for (const slot of Object.values(m.assets)) {
          if (slot.kind !== 'sfx' && slot.kind !== 'music')
            slot.placeholder = { shape: 'rect', color: '#2f6b3a' };
        }
      });
    },
  },
];
