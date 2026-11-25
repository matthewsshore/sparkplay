# API reference

Games call `createGame` once and write small script functions. Everything else is the manifest
(see `manifest-guide.md` and `blocks.md`).

## `createGame(options): SparkGame`

Validates the manifest, then starts the game inside the page: it loads the first scene,
spawns its entities and runs the game loop at a fixed 60 steps per second.

| Option           | Type                          | Default        | Notes                                                                           |
| ---------------- | ----------------------------- | -------------- | ------------------------------------------------------------------------------- |
| `parent`         | `string \| HTMLElement`       | required       | Element or element id to mount into                                             |
| `manifest`       | manifest object               | required       | Usually `import manifest from './manifest.json'`                                |
| `scripts`        | `Record<string, ScriptFn>`    | `{}`           | Script functions named in the manifest's `hooks`                                |
| `seed`           | whole number 0 to 4294967295  | picked per run | Fix it to replay a run exactly                                                  |
| `assets`         | slot id → file URL            | `{}`           | Always `import assets from './asset-pack.json'` (the platform writes that file) |
| `sneakPeek`      | `{ seconds?, sketch? }`       | off            | Platform only: sneak-peek mode (see below)                                      |
| `onSneakPeekEnd` | `({ reason, score }) => void` | none           | Platform only: told when a sneak peek ends                                      |
| `onError`        | `(report) => void`            | none           | Platform only: every error report (see "When a script throws" in `rules.md`)    |

The display size and background color come from the manifest's `display` (default 720 x 1280,
9:16 portrait). The canvas keeps its logical size and scales to fit the screen, centered.

Errors are thrown before anything starts:

- An invalid manifest throws a `ManifestError`. Its `errors` list has one line per problem, the
  same lines `validateGameManifest` gives (see [`manifest-guide.md`](manifest-guide.md)).
- A hook that names a script you didn't pass throws, e.g.
  `The manifest's hooks use script functions that weren't provided: "sneezeRainbow". Pass them to createGame, e.g. createGame({ ..., scripts: { sneezeRainbow } }).`
- Bad options throw an `Error` naming the option, e.g.
  `createGame: "seed" must be a whole number between 0 and 4294967295, got -1.`

Returns a `SparkGame`:

- `seed`: the seed this run uses.
- `destroy()`: stops the game and removes its canvas.

## Script functions

A script is a plain function `(context) => void`, registered by name in `scripts` and called
by the manifest's `hooks`. Timer callbacks get the same `context`.

| Field / method                  | Meaning                                                                                      |
| ------------------------------- | -------------------------------------------------------------------------------------------- |
| `sceneId`                       | Id of the current scene                                                                      |
| `step`                          | Game steps since the game started (60 per game second)                                       |
| `time`                          | Game seconds since the game started                                                          |
| `sceneTime`                     | Game seconds since this scene started                                                        |
| `scene`                         | `{ width, height }` of the current scene as it really is (it can be far bigger than written) |
| `area`                          | `{ x, y, width, height }`: where the level's layout is (the whole scene, or the land)        |
| `rng.next()`                    | Seeded random number from 0 (inclusive) to 1 (exclusive)                                     |
| `rng.range(min, max)`           | Seeded random number from `min` (inclusive) to `max` (exclusive)                             |
| `rng.int(min, max)`             | Seeded random whole number, both ends inclusive                                              |
| `timers.after(seconds, fn)`     | Calls `fn(context)` once after `seconds` of game time; returns an id                         |
| `timers.every(seconds, fn)`     | Calls `fn(context)` every `seconds` of game time; returns an id                              |
| `timers.cancel(id)`             | Stops a timer                                                                                |
| `input.isDown(action)`          | True while an input action (e.g. `"left"`) is held                                           |
| `input.wasPressed(action)`      | True only on the step the action started being held                                          |
| `input.pointer`                 | `{ x, y }` where the finger or mouse is (screen pixels), or `null`                           |
| `spawn(entity, x, y)`           | Creates a copy of a manifest entity centered at (`x`, `y`); returns id                       |
| `despawn(id)`                   | Removes an entity                                                                            |
| `setVelocity(id, vx, vy)`       | Sets an entity's velocity in pixels per second                                               |
| `score`, `lives`, `status`      | Total score; lives left (or `null`); `playing`, `won` or `lost`                              |
| `player`                        | A read-only copy of the player (`x`, `y`, `width`, `height`, `vx`, `vy`), or `null`          |
| `say(text, seconds?)`           | Shows a short message (1 to 80 characters, default 2.5 s)                                    |
| `playSound(slot)`               | Plays an `sfx` slot                                                                          |
| `burst(x, y, color?)`           | A little burst of sparkles (default gold)                                                    |
| `event`                         | What the hook is about: `entity` (collected/defeated) or `a`/`b` (collide); `null` otherwise |
| `entities(name?)`, `entity(id)` | Read-only copies of live entities (optionally one kind) or of one entity                     |
| `setPosition(id, x, y)`         | Moves an entity                                                                              |
| `addScore(n)`, `addLives(n)`    | Change score (never below 0) or lives (up to 10; 0 loses)                                    |
| `win()`, `lose()`               | End the game for rules the blocks don't cover                                                |
| `state`                         | The scripts' memory for this run (numbers, strings, true/false). Empty every play and replay |

**Keep script memory in `context.state`**, never in module variables: those would survive
"play again" and replays. Lint fails on top-level `let`/`var` in game code.

Timers run on exact game steps, are cleared when the scene changes, and max out at 600
seconds and 500 waiting at once.

Every hook fires: `start` (scene start), `update` (every step), `every` (each `seconds`),
`collide` (once when an `a` starts touching a `b`), `collect` (the player collects that
entity), `life-lost`, `win` and `lose`. Scripts see which entities were involved in `context.event`.

## Sneak peeks

The platform can start any game as a **sneak peek**:
`createGame({ ..., sneakPeek: { seconds: 75 } })`. Games don't do anything special for it, but
it helps to know what happens:

- Only the first scene is played. Finishing it, or running out of time (30 to 120 seconds,
  default 75), ends the peek ("That's the sneak peek!"). Losing works as usual.
- The HUD shows "SNEAK PEEK" with the seconds left.
- Art is drawn in a sketch style (pencil outlines on graph paper); real art shows in grayscale.
- The host app is told through `onSneakPeekEnd({ reason, score })` and a
  `{ type: "sparkplay:peek-end" }` message to the parent frame.

So: make the first scene a good, complete taste of the game, finishable in about a minute.

## How the game runs

- Each step runs in this order: apply input, move entities by their velocity, run due timers,
  run `update` hooks, run `every` hooks.
- The game advances in fixed steps of 1/60 second of game time, whatever the frame rate.
  Very long frames (e.g. a tab in the background) are cut to 250 ms so the game doesn't jump.
- Positions are entity centers in world pixels; velocities are pixels per second.
- Entities without a `size` are 64 x 64. Entities without an `asset` are invisible.
- `scatter` spawns use the seeded random numbers, so a seed always gives the same layout.

## Example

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

See `games/reference/blank` for the complete minimal game, and the example below for a
full one. Add `"resolveJsonModule": true` to
the game's `tsconfig.json` (already set in the blank game) to import `manifest.json`.
