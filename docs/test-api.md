# Test API (`window.__spark`)

The test API lets QA drive and inspect a running game. It exists **only in test builds**;
production builds strip it completely (proved by `packages/sdk/src/test-api/strip.test.ts`).
Game code must never use it (lint enforces this).

## Test builds

Each game's `vite.config.ts` defines `__SPARK_TEST__` as `mode === 'test'`. So:

- `pnpm --filter <game> build` → production build in `dist/`, no test API
- `pnpm --filter <game> build:test` (`vite build --mode test --outDir dist-test`) → test build

## API (version 1)

All methods throw an `Error` starting with `__spark.<method>:` and saying what was expected.

| Member                              | What it does                                                                                                                                                                                                                                        |
| ----------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `version`                           | Test API version (`1`)                                                                                                                                                                                                                              |
| `seed`                              | The run's seed; with `getInputLog()` it replays the run                                                                                                                                                                                             |
| `getState()`                        | Snapshot: `sceneId`, `sceneIndex`, `step`, `time`, `sceneTime`, `actions`, `pointer`, `cheats`, `entities`, `player`, `timeScale`                                                                                                                   |
| `sendInput({ actions?, pointer? })` | Holds these actions (e.g. `["left"]`) and pointer (screen pixels) until the next call; merged with real input; from the next step                                                                                                                   |
| `tap(x, y)`                         | `primary` plus pointer at (`x`, `y`) for exactly one step                                                                                                                                                                                           |
| `step(count = 1)`                   | Runs `count` steps right now (60 = one game second; max 36000) and returns the new state                                                                                                                                                            |
| `setTimeScale(scale)`               | Real-time speed: 0 pauses, up to 10x. `step()` works at any time scale                                                                                                                                                                              |
| `setCheat('invincible', on)`        | Hazards and enemies can't hurt the player, from the next step                                                                                                                                                                                       |
| `teleport(x, y)`                    | Moves the player to world position (`x`, `y`) on the next step                                                                                                                                                                                      |
| `getInputLog()`                     | Every input change, cheat and teleport, by step                                                                                                                                                                                                     |
| `screenshot()`                      | Promise of a PNG data URL of the current frame                                                                                                                                                                                                      |
| `restart(seed?)`                    | Starts the game over from the first scene, with the same seed (or the one given); returns the new state                                                                                                                                             |
| `onScreen()`                        | Where the frame `screenshot()` returns shows each thing with a picture, as `{ id, entity, x, y, width, height }` (its middle and size in the frame's pixels). In 3D this isn't its world position less the camera; read it right after a screenshot |
| `animations()`                      | The animation each drawn model is playing as of the last frame drawn, as `{ id, entity, clip }` (3D games; models with animations, or the `motion` (`hop`, `bob`, `slither`, `roll`) of one moved in code)                                          |

Tips for QA:

- Call `setTimeScale(0)` first, then drive the game only with `sendInput` / `tap` and `step(n)`.
  The run is then fully deterministic and as fast as the machine allows.
- Cheats and teleports are recorded in the input log, so `replay(manifest, { seed, scripts },
log, steps)` from `@sparkplay/sdk` reproduces cheat runs too.
- `getState()` also has `status` (`playing` / `won` / `lost`), `loseReason` (`out-of-lives`,
  `time-up`, `hazard`), `score`, `lives`, `invulnerable`, and `collected` / `defeated` counts
  for the current scene.
- Once the game is won or lost, `step()` changes nothing.
