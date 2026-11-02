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
vite.config.ts    Copy from games/reference/blank unchanged (it controls test builds)
tsconfig.json     Copy from games/reference/blank unchanged
package.json      Depends on "@sparkplay/sdk": "workspace:*"
```

Games import **only** from `@sparkplay/sdk`. Never import `phaser` or any other package directly.

Run a game locally with `pnpm dev --game <name>`.

## Rules

### Games must be deterministic

The same seed and inputs must always give the same game, so any QA failure can be replayed.
Lint fails the build if game code uses any of these:

| Never use                                                     | Use instead                          |
| ------------------------------------------------------------- | ------------------------------------ |
| `Math.random`, `crypto.getRandomValues`, `crypto.randomUUID`  | `context.rng`                        |
| `Date.now`, `new Date()`, `performance.now`                   | `context.time` / `context.sceneTime` |
| `setTimeout`, `setInterval`, `setImmediate`, `queueMicrotask` | `context.timers.after` / `.every`    |
| `clearTimeout`, `clearInterval`                               | `context.timers.cancel`              |
| `requestAnimationFrame`                                       | an `update` hook                     |

The same applies through `window.`, `globalThis.` and `self.`.

### Games are locked down

Games can't use the network or leave the page. `createGame` blocks `fetch`/`XMLHttpRequest` to
other sites, `WebSocket`, `EventSource`, WebRTC, `sendBeacon`, `window.open`, external links
and forms, and each game's `index.html` carries a Content-Security-Policy that enforces the
same in the browser. Keep the `<meta http-equiv="Content-Security-Policy">` line from
`games/reference/blank/index.html` unchanged. All art and sound comes through asset slots.

### Never use the test API

`window.__spark` is QA's test API. It only exists in test builds and lint fails if game code
touches it. Keep `vite.config.ts` exactly as in `games/reference/blank`: its `__SPARK_TEST__`
setting is what removes the test API from production builds.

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

| Option     | Type                         | Default        | Notes                                                                             |
| ---------- | ---------------------------- | -------------- | --------------------------------------------------------------------------------- |
| `parent`   | `string \| HTMLElement`      | required       | Element or element id to mount into                                               |
| `manifest` | manifest object              | required       | Usually `import manifest from './manifest.json'`                                  |
| `scripts`  | `Record<string, ScriptFn>`   | `{}`           | Script functions named in the manifest's `hooks`                                  |
| `seed`     | whole number 0 to 4294967295 | picked per run | Fix it to replay a run exactly                                                    |
| `assets`   | slot id → file URL           | `{}`           | Asset pack from the platform (not game code). Relative paths or `data:` URLs only |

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

### When a script throws

If a script function or timer callback throws, the SDK reports it (console, host app, and the
platform's error tracking), skips that call and keeps the game running. After 50 errors the
game stops. Reports include the seed and input log so the failure can be replayed, so write
scripts that check for `null` (e.g. `context.player` can be `null` between scenes).

### Sneak peeks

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

### Script functions

A script is a plain function `(context) => void`, registered by name in `scripts` and called
by the manifest's `hooks`. Timer callbacks get the same `context`.

| Field / method                  | Meaning                                                                                      |
| ------------------------------- | -------------------------------------------------------------------------------------------- |
| `sceneId`                       | Id of the current scene                                                                      |
| `step`                          | Game steps since the game started (60 per game second)                                       |
| `time`                          | Game seconds since the game started                                                          |
| `sceneTime`                     | Game seconds since this scene started                                                        |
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

### Input

Every game works with touch, mouse, keyboard and gamepad. The SDK turns all of them into five
standard **actions**; read them with `context.input` (blocks read them too).

| Action    | Touch                     | Keyboard       | Gamepad                 | Tilt (if `controls: "tilt"`) |
| --------- | ------------------------- | -------------- | ----------------------- | ---------------------------- |
| `left`    | swipe left (one step)     | Left arrow, A  | d-pad left, left stick  | tilt left                    |
| `right`   | swipe right (one step)    | Right arrow, D | d-pad right, left stick | tilt right                   |
| `up`      | swipe up (one step)       | Up arrow, W    | d-pad up, left stick    |                              |
| `down`    | swipe down (one step)     | Down arrow, S  | d-pad down, left stick  |                              |
| `primary` | held while touching (tap) | Space, Enter   | A / cross               |                              |

- `input.pointer` gives the touch or mouse position for drag and tap-to-move controls. A quick
  tap still shows up for one step, with its position.
- A press that starts and ends between two game steps still counts for one step.
- Only the first finger counts. Swipes must be at least 40 screen pixels within 600 ms.
- Set the manifest's `controls` to the game's main touch control. Tilt is only switched on
  (and iOS only asks for motion permission) when `controls` is `"tilt"`.
- With `"controls": "buttons"`, touch screens show see-through on-screen buttons: ◀ ▶ and a
  big action button (`primary`) for platformer and flying, just the action button for
  auto-runner, and a 4-way pad for top-down and tap-to-move. They sit in the bottom 200
  pixels, so keep that area clear (and don't combine them with `"hud": { "at": "bottom" }`).

### Movement blocks

The player has exactly one movement behavior. It reads the standard input actions, so it works
with keys, touch and gamepad without any script. The player always stays inside the scene,
and the scene's bottom edge counts as ground.

**`flying`** (tap to flap): `flapStrength` (default 420), `gravity` (900), `speed` (240).

- Gravity pulls the player down (falling speed tops out at 1200).
- Each `primary` or `up` press flaps: the upward speed becomes `flapStrength`.
- Left/right keys steer at `speed`. On touch, a flap also flies toward the finger, and that
  sideways drift slows down gently afterwards. So tapping where you want to go works.

**`platformer`**: `speed` (260), `jumpStrength` (650), `gravity` (1500), `doubleJump` (false).

- Walk with left/right, or hold a finger to the left or right of the hero.
- Jump with `up` or `primary` on keys or gamepad, a swipe up, or a tap above the hero.
- Jumps still work for a moment after walking off a ledge, and a press just before landing
  is remembered. `doubleJump` allows one extra jump in mid-air.
- How high a jump goes: `jumpStrength² / (2 × gravity)` pixels. The defaults reach about 140
  pixels. Make sure every platform a kid must reach is lower than that above the one below it.

**Solids.** Entities with a `solid` behavior block the player. With `"oneWay": true` they are
platforms the player can jump up through and land on. `getState().grounded` says whether the
player is standing on something.

**`top-down`**: `speed` (260). No gravity.

- Moves in 8 directions with arrow keys/WASD, d-pad or stick (diagonals are not faster).
- On touch, holding a finger walks the hero toward it (drag), stopping right under it.

**`tap-to-move`**: `speed` (300). No gravity.

- A tap sets a spot; the hero walks there in a straight line and stops exactly on it. Holding
  and moving a finger keeps updating the spot. Keys move the hero directly and cancel the spot.

**`auto-runner`**: `speed` (300), `jumpStrength` (650), `gravity` (1500).

- Always runs right at `speed`. Any tap, `up`, `primary` or a swipe up jumps (with the same
  coyote time and jump buffer as the platformer). Solids in front stop it.
- Make the scene wide (`size.width`) and set `camera.follow` to the player.

### Game rules

The SDK runs the rules from the manifest; no script is needed for them.

- **Collisions.** Entities touch when their bodies overlap: `rect` is the entity's box,
  `circle` the largest circle inside it, `none` never touches.
- **Collectibles.** When the player touches an entity with a `collectible` behavior, it is
  removed, its `points` (default 1) are added to the score, and it counts toward `collect`.
- **Hazards.** Touching a `hazard` costs a life (`lose-life`) or ends the game (`lose-game`).
  After losing a life the player can't be hurt for 1.5 seconds.
- **Lives** last the whole game. Losing the last one loses the game.
- **`timeLimit`** is per scene. Running out loses the game.
- **Win rules** are checked every step for the current scene (`scene.win`, else `rules.win`):
  `collect` (copies collected in this scene), `reach-goal` (touch the entity), `survive`,
  `score` (total score). Winning a scene loads the next one; winning the last scene wins the
  game. `defeat` needs a `defeatable` target (stomp it or use a `blaster`).
- When the game is won or lost, it stops: nothing moves and no hooks run (except `win`/`lose`
  once).
- Score and lives carry over between scenes. Collected counts start again at 0.

### Tile maps

Draw a level as text instead of listing coordinates. In a scene:

```json
"tiles": {
  "size": 64,
  "legend": { "#": "ground", "=": "platform", "*": "star", "^": "spike" },
  "rows": [
    "...........",
    "....*.*....",
    "...=====...",
    "...........",
    "*....^....*",
    "###########"
  ]
}
```

- Each legend character places one copy of its entity in the middle of its cell. Row 0 is the
  top. `.` and spaces are empty. `origin` moves the whole grid (default 0, 0).
- Give tile entities the same `size` as the cells (e.g. 64 x 64) so they line up.
- The grid must fit inside the scene (`size`), at most 2000 tiles, and the player is still
  spawned in `spawns`, never by tiles.

### Level generation

A scene can generate parts of its level when it loads (`"generate": [...]`, up to 4). It uses
the seed, so a seed always gives the same level, and gaps come from the player's own jump, so
generated levels can always be finished. The player must be `platformer` or `auto-runner`.

- `{ "type": "platforms", "platform": "<solid>", "count": 12, "collectible": "...", "goal": "..." }`:
  a tower going up from the bottom of the scene. Each platform is less than a jump above the
  last and within reach sideways. A collectible floats above each platform; the goal sits on
  the top one. Make the scene tall (e.g. 720 x 3000) and follow the player with the camera.
- `{ "type": "obstacles", "obstacle": "<hazard>", "count": 15, "collectible": "...", "goal": "..." }`:
  hazards on the ground, each further from the last than one jump (the first after about 2.5
  seconds of running), with collectibles floating in between at jump height and the goal at
  the end. Make the scene wide (e.g. 8000 x 1280).
- Generators place as many as fit (up to `count`) and keep the top 200 pixels free for the HUD.

### Camera

- A scene bigger than the screen must set `"camera": { "follow": "<entity>" }` (usually the
  player); validation fails otherwise.
- The camera centers on that entity, eases after it, and never shows outside the scene.
  Scenes that fit the screen don't scroll.
- `context.input.pointer` is in world pixels, so it lines up with entity positions even when
  the camera has scrolled. The HUD stays fixed on screen.

### Enemy and world blocks

- **`patrol`**: moves back and forth along `axis` (`x` default, or `y`), `distance` pixels in
  total, centered on where it spawned, at `speed` (default 100). Starts moving right/down.
- **`spawner`**: put it on an invisible entity (no `asset`) placed in the scene. Every `every`
  seconds it creates a copy of `entity` at a random (seeded) point in `area`, or at its own
  position without one, with starting `velocity`. It keeps at most `max` (default 10) of its
  copies alive; collected or removed copies are replaced.
- Entities (never the player) that drift more than 200 pixels outside the scene are removed.

- **`chase`**: flies straight at the player at `speed` (default 120), only while the player is
  within `range` pixels if set. With `patrol` too, it patrols until the player comes close.
- **`shoot`**: every `every` seconds fires a copy of `projectile` (make it a `hazard`) at
  `speed` (default 300), `aim`ed at the player (default) or `left`/`right`/`up`/`down`.
  Projectiles vanish when they hit the player and are removed when they leave the scene.
- **`waves`**: put it on an invisible entity. After `pause` seconds (default 3) it sends each
  wave: `count` copies of `entity`, one every `every` seconds (default 0.5), at random points
  in `area` (or its own position), then pauses again. `repeat: true` loops forever.
  Give the sent entity `chase` to make it come for the player.
- **`power-up`**: the player picks it up on touch (it fires `collect` hooks but adds no
  score). Effects last `seconds` (default 6): `speed` (1.5x movement), `big-jump` (1.3x jump
  or flap), `shield` (hazards can't hurt), `magnet` (collectibles within 240 px fly to the
  player), `double-points` (collectibles score double). `extra-life` adds a life at once (up
  to 10). `getState().powerUps` lists active effects with seconds left.
- **`defeatable`**: the player can defeat it: `by` `stomp` (landing on it from above, which
  bounces the player up) and/or `shot` (hit by a blaster shot); default both. Adds `points`
  (default 1) and counts toward `defeat` goals. Touching it from the side still hurts if it is
  also a `hazard`. A `defeat` hook fires for that entity.
- **`blaster`** (player only): fires `projectile` on its own every `every` seconds (default
  0.4) at `speed` (default 600), `aim`ed `up` (default), `down`, `left`, `right` or at the
  `nearest` defeatable enemy. Shots defeat what they hit and never hurt the player. Auto-fire
  means no extra button for kids.

### Text, sound and sparkles

- **Scene intro**: `"intro": ["Fly, little dragon!", "Collect 50 stars!"]` (up to 5 lines, 80
  characters each) shows each line for 2.5 seconds when the scene starts, in a banner under
  the HUD. Scripts can show a message with `context.say(text)`. All text comes from the
  manifest or scripts; players can never type text.
- **Sound**: `sfx` set on `collectible`, `power-up`, `hazard` (when it really hurts),
  `defeatable` and `blaster` plays automatically; scripts can `playSound(slot)`. A scene's
  `music` loops. Until the asset pipeline fills a slot, sfx slots play a short beep (a
  different pitch per slot) and music slots are silent. Sound starts after the first tap or
  key press (browser rule).
- **Sparkles**: collecting (gold), defeating (red) and losing a life (white) show a little
  burst automatically; scripts can add `burst(x, y, color)`.
- **Timers**: use `context.timers`, `every` hooks, or `rules.timeLimit` (the HUD shows the
  countdown).

### HUD and end screen

The SDK draws the HUD from the manifest's rules; games don't build their own.

- **Score** (top left): always shown.
- **Hearts** (top right): only if `rules.lives` is set. Lost lives show as empty hearts.
- **Goal progress** (top middle): for `collect` and `defeat` goals, the target's own picture
  and "done / target" (e.g. 12 / 50); for `score` goals, "done / target pts".
- **Countdown** (under the goal): whole seconds left of `timeLimit`, or until a `survive`
  goal is reached.
- **Level** (under the hearts): "1 / 3" when the game has more than one scene.
- **End screen**: "You did it!" or "Oh no!" with the reason (out of lives, time's up), the
  score and a big Play again button. A tap, Space, Enter or gamepad A starts a new game after
  a short pause (so a kid still tapping doesn't skip it). Each new game gets a new seed.

- **Power-ups**: active ones show as colored dots with seconds left, under the level.
- **Position**: the HUD sits at the top. Keep the top 180 pixels free of important things, or
  set `"hud": { "at": "bottom" }` to move it to the bottom (then keep the bottom 180 free).
- **Art**: declare `ui` slots named `hud-heart`, `hud-clock` and `hud-flag` to let asset packs
  restyle the HUD icons. Without real art the HUD keeps its own drawn icons.

### Asset slots and placeholder art

All art and sound comes through the manifest's named asset slots, never file paths. Until the
asset pipeline fills a slot, the SDK draws a **placeholder**, so every game runs with no
generated assets:

| Slot kind      | Default placeholder                    |
| -------------- | -------------------------------------- |
| `hero`         | circle                                 |
| `enemy`        | triangle                               |
| `collectible`  | star                                   |
| `hazard`       | diamond                                |
| `terrain`      | rounded rectangle                      |
| `ui`           | rounded rectangle                      |
| `background`   | full-screen tiled layer with soft dots |
| `sfx`, `music` | silent (until the sound block exists)  |

- Set a slot's `placeholder` (`shape` and `color`) to choose the look; otherwise the color is
  picked from a bright palette for the kind, different for each slot id.
- Each entity is drawn at its own `size` (the shape fills it, with a darker outline).
- The first background layer of a scene is solid; later layers only draw their dots, so they
  stay see-through. `parallax` sets how much each layer moves with the camera.
- Real art arrives as an **asset pack** (slot id → file) from the platform. A slot with no art,
  or whose file fails to load, falls back to its placeholder. Game code never passes packs.

### How the game runs

- Each step runs in this order: apply input, move entities by their velocity, run due timers,
  run `update` hooks, run `every` hooks.
- The game advances in fixed steps of 1/60 second of game time, whatever the frame rate.
  Very long frames (e.g. a tab in the background) are cut to 250 ms so the game doesn't jump.
- Positions are entity centers in world pixels; velocities are pixels per second.
- Entities without a `size` are 64 x 64. Entities without an `asset` are invisible.
- `scatter` spawns use the seeded random numbers, so a seed always gives the same layout.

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

See `games/reference/blank` for the complete minimal game, and the example below for a
full one. Add `"resolveJsonModule": true` to
the game's `tsconfig.json` (already set in the blank game) to import `manifest.json`.

## Example games

### Dragon Star Dash (`games/reference/dragon-star-dash`)

Tap to fly, collect 50 stars, storm clouds cost a life, 3 lives. A good model for any
"fly around and collect" idea.

- `src/manifest.json`: everything is blocks.
  - `dragon`: the player, with `flying`. A `circle` body feels fair for a round hero.
  - `star`: `collectible`. Six are scattered at the start; an invisible `star-spawner`
    (a `spawner` with `every: 1.2`, `max: 8`) keeps the sky topped up, so 50 can be reached.
  - `storm-cloud`: `hazard` plus `patrol`, so the clouds drift and the dragon has to dodge.
  - `rules`: `lives: 3` and a `collect` win of 50 stars. The HUD shows stars and hearts.
  - Stars only appear below y = 240, out of the way of the HUD.
- `src/scripts.ts`: the kid's idea "the dragon sneezes rainbows when it gets 10 stars in a
  row". The `collect` hook counts a streak in `context.state`; every 10th star it spawns a
  `rainbow` entity at `context.player`, floats it up with `setVelocity` and removes it with
  `timers.after`. The `life-lost` hook resets the streak.
- `src/dragon-star-dash.test.ts`: plays the game headless (`@sparkplay/sdk/headless`),
  including a bot that wins by flying with input only.

### Bunny Garden Dash (`games/reference/bunny-garden-dash`)

Top-down collector. Drag the bunny to collect 20 carrots; hedgehogs patrol (one sideways, one
up and down); a clover is a `magnet` power-up. No scripts.

- `bunny`: `top-down` with `"controls": "drag"`, so a held finger walks it.
- `carrot-patch`: a `spawner` (`max: 6`) keeps carrots coming in an area clear of the HUD.
- `hedgehog` / `hedgehog-up`: `hazard` + `patrol` on different axes.

### Robo Rush (`games/reference/robo-rush`)

Auto-runner. The robot runs through a 6000-pixel city to its charging station.

- `robot`: `auto-runner`; the scene is wide and the camera follows it.
- The course is generated: `{ "type": "obstacles", "obstacle": "cone", "collectible": "bolt",
"goal": "charger" }`, so cones are always jumpable and the charger is at the end.
- `rules.win` is `reach-goal` on the charger. The test bot finishes without losing a life.

### Fox Forest (`games/reference/fox-forest`)

Platformer with patrolling enemies, drawn as a tile map.

- `tiles`: `#` dirt (solid ground), `=` branches (one-way platforms), `*` coins.
- `slime`: `hazard` + `defeatable` (`by: ["stomp"]`) + `patrol`: touching it from the side
  hurts, landing on it defeats it. `doubleJump` makes the fox forgiving.
- `"controls": "buttons"` shows on-screen buttons on phones.
- `scripts.ts`: a `defeat` hook says "Boing!".

### Cat vs. Broccoli (`games/reference/cat-vs-broccoli`)

Wave survival, from example spec 2. Survive 60 seconds.

- `broccoli-waves`: an invisible `waves` entity sends groups of `broccoli` from the top;
  each broccoli has `chase`, so it comes for the cat.
- `rules.win` is `survive` 60; the HUD counts down. `catnip` is a `speed` power-up and a
  spawner keeps fish snacks coming for points.
- `scripts.ts`: every 8 seconds the broccoli say "Eat me! Eat me!" (the kid's idea).
