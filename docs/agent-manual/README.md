# Sparkplay agent manual

This manual is everything the coder agent knows about building Sparkplay games.
If it isn't written here, assume it doesn't exist. Keep it in sync with the SDK:
any change to a public SDK API updates this manual in the same task.

> Status: early. The SDK loads and runs a manifest (scenes, entities, fixed-step loop), but
> behaviors don't do anything yet. Building blocks, rules and annotated examples are added as
> the SDK grows (see `TASKS.md`).

## Game folder layout

Every game is a folder (reference games live in `games/reference/<name>`):

```
index.html        Page with a <div id="game"> and <script type="module" src="/src/main.ts">
src/manifest.json The game manifest
src/main.ts       Entry point: createGame with the manifest and any script functions
vite.config.ts    Copy from games/reference/blank unchanged
tsconfig.json     Copy from games/reference/blank unchanged
package.json      Depends on "@sparkplay/sdk": "workspace:*"
```

Games import **only** from `@sparkplay/sdk`. Never import `phaser` or any other package directly.

Run a game locally with `pnpm dev --game <name>`.

## Game manifest

A game is described by a **manifest** (JSON) plus a few small script functions. The full
format is in [`packages/spec/README.md`](../../packages/spec/README.md#game-manifest-manifestversion-1),
and `packages/spec/examples/manifests/` has three complete manifests.

Rules for writing one:

- Art and sound come only from named **asset slots** in `assets`. Never write file paths.
- Build entities from SDK **behaviors** (`flying`, `collectible`, `hazard`, `patrol`, ...).
  The player has exactly one movement behavior; no other entity has one.
- Spawn the player exactly once per scene with `"place": "at"`.
- Make sure every scene can be won: its win target must be spawned or created by a spawner.
- Put logic the behaviors don't cover in script functions and connect them with `hooks`.
- Validate with `validateGameManifest` from `@sparkplay/spec`. Each error names the path, the
  problem and the fix (often "Did you mean ...?"). Fix shape errors first; reference errors
  appear once the shape is valid.

## API reference

### `createGame(options): SparkGame`

Validates the manifest, then starts the game inside the page: it loads the first scene,
spawns its entities and runs the game loop at a fixed 60 steps per second.

| Option     | Type                         | Default        | Notes                                            |
| ---------- | ---------------------------- | -------------- | ------------------------------------------------ |
| `parent`   | `string \| HTMLElement`      | required       | Element or element id to mount into              |
| `manifest` | manifest object              | required       | Usually `import manifest from './manifest.json'` |
| `scripts`  | `Record<string, ScriptFn>`   | `{}`           | Script functions named in the manifest's `hooks` |
| `seed`     | whole number 0 to 4294967295 | picked per run | Fix it to replay a run exactly                   |

The display size and background color come from the manifest's `display` (default 720 x 1280,
9:16 portrait). The canvas keeps its logical size and scales to fit the screen, centered.

Errors are thrown before anything starts:

- An invalid manifest throws a `ManifestError`. Its `errors` list has one line per problem, the
  same lines `validateGameManifest` gives (see [Game manifest](#game-manifest)).
- A hook that names a script you didn't pass throws, e.g.
  `The manifest's hooks use script functions that weren't provided: "sneezeRainbow". Pass them to createGame, e.g. createGame({ ..., scripts: { sneezeRainbow } }).`
- Bad options throw an `Error` naming the option, e.g.
  `createGame: "seed" must be a whole number between 0 and 4294967295, got -1.`

Returns a `SparkGame`:

- `seed`: the seed this run uses.
- `destroy()`: stops the game and removes its canvas.

### Script functions

A script is a plain function `(context) => void`, registered by name in `scripts` and called
by the manifest's `hooks`. So far the context is read-only:

| Field       | Meaning                               |
| ----------- | ------------------------------------- |
| `sceneId`   | Id of the current scene               |
| `time`      | Game seconds since the game started   |
| `sceneTime` | Game seconds since this scene started |

Hooks that fire so far: `start` (scene start), `update` (every step) and `every` (each
`seconds`). `collide`, `collect`, `life-lost`, `win` and `lose` fire once their blocks exist.
What scripts can change is coming with the script API.

### How the game runs

- The game advances in fixed steps of 1/60 second of game time, whatever the frame rate.
  Very long frames (e.g. a tab in the background) are cut to 250 ms so the game doesn't jump.
- Positions are entity centers in world pixels; velocities are pixels per second.
- Entities without a `size` are 64 x 64. Entities without an `asset` are invisible.
- `scatter` spawns use the seeded random numbers, so a seed always gives the same layout.
- Until real art exists, each entity is drawn as a rectangle in its slot's placeholder color.

### Example

```ts
import { createGame } from '@sparkplay/sdk';
import manifest from './manifest.json';

createGame({
  parent: 'game',
  manifest,
  scripts: {
    sneezeRainbow: (context) => {
      // Custom logic for the "collect" hook in the manifest.
    },
  },
});
```

See `games/reference/blank` for the complete minimal game. Add `"resolveJsonModule": true` to
the game's `tsconfig.json` (already set in the blank game) to import `manifest.json`.
