# Blocks reference

Every behavior a manifest can use, what it does, and its defaults. The exact JSON shape of each
is in `packages/spec/README.md` and `packages/spec/schema/game-manifest.schema.json`.

## All behaviors at a glance

| Behavior      | Put it on                | Does                                | Main settings (default)                                                     |
| ------------- | ------------------------ | ----------------------------------- | --------------------------------------------------------------------------- |
| `flying`      | player                   | Tap to flap; gravity pulls down     | `flapStrength` (420), `gravity` (900), `speed` (240)                        |
| `platformer`  | player                   | Walk and jump; solids block         | `speed` (260), `jumpStrength` (650), `gravity` (1500), `doubleJump` (false) |
| `top-down`    | player                   | 8-way movement, drag to walk        | `speed` (260)                                                               |
| `auto-runner` | player                   | Runs right on its own, tap to jump  | `speed` (300), `jumpStrength` (650), `gravity` (1500)                       |
| `tap-to-move` | player                   | Walks to where you tap              | `speed` (300)                                                               |
| `blaster`     | player                   | Auto-fires projectiles              | `projectile` (required), `every` (0.4), `speed` (600), `aim` (`up`)         |
| `collectible` | items                    | Picked up on touch, adds points     | `points` (1), `sfx`                                                         |
| `power-up`    | items                    | Picked up on touch, gives an effect | `effect` (required), `seconds` (6), `sfx`                                   |
| `hazard`      | dangers                  | Hurts the player on touch           | `effect` (`lose-life`), `sfx`                                               |
| `defeatable`  | enemies                  | Can be stomped and/or shot          | `by` (both), `points` (1), `sfx`                                            |
| `solid`       | ground, walls, platforms | Blocks the player                   | `oneWay` (false)                                                            |
| `patrol`      | enemies, hazards         | Back and forth                      | `distance` (required), `axis` (`x`), `speed` (100)                          |
| `chase`       | enemies                  | Heads for the player                | `speed` (120), `range` (always)                                             |
| `follow`      | pets, friends            | Goes along behind the player        | `distance` (70), `speed` (360)                                              |
| `shoot`       | enemies                  | Fires projectiles                   | `projectile`, `every` (required), `speed` (300), `aim` (`player`)           |
| `spawner`     | invisible entity         | Keeps making copies                 | `entity`, `every` (required), `max` (10), `area`, `around`, `velocity`      |
| `waves`       | invisible entity         | Sends groups in waves               | `entity`, `waves` (required), `pause` (3), `area`, `repeat`                 |

The player has exactly one movement behavior (`flying`, `platformer`, `top-down`,
`auto-runner`, `tap-to-move`); no other entity has one.

## Input

Every game works with touch, mouse, keyboard and gamepad. The SDK turns all of them into five
standard **actions**; read them with `context.input` (blocks read them too).

| Action    | Touch                     | Keyboard       | Gamepad                 | Tilt (if `controls: "tilt"`) |
| --------- | ------------------------- | -------------- | ----------------------- | ---------------------------- |
| `left`    | swipe left (one step)     | Left arrow, A  | d-pad left, left stick  | tilt left                    |
| `right`   | swipe right (one step)    | Right arrow, D | d-pad right, left stick | tilt right                   |
| `up`      | swipe up (one step)       | Up arrow, W    | d-pad up, left stick    |                              |
| `down`    | swipe down (one step)     | Down arrow, S  | d-pad down, left stick  |                              |
| `primary` | held while touching (tap) | Space, Enter   | A / cross               |                              |

- On a computer (no touch screen), the game shows a short hint at the bottom when it starts,
  naming the keys for the player's movement ("← → move · Space jump"); it fades after 8
  seconds or the first key press. Don't add your own key instructions.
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

## Movement blocks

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
platforms the player can jump up through and land on; 3D games draw them as thin ledges (a
block that looks solid is solid from every side), so use `oneWay` only for ledges and
branches, never for crates, boxes or ground. `getState().grounded` says whether the
player is standing on something. In a walk-around game on a shaped ground (`scene.ground`) a
solid stands on the ground as tall as it is drawn (twice its longest side for a `terrain` slot,
else its shorter side) and sits on the lowest ground under it: the hero bumps into its sides,
walks up onto one no taller than a small step, and stands on its top when it comes from higher
ground (a crate beside a hill; its height is the player's `z`). Example: the crate in
`games/reference/hill-3d`. An entity with no behaviors at all (`"behaviors": []`) is decoration: it is drawn, but nothing bumps into it, so it can't block or trap anyone. Use decorations for scenery that would otherwise get in the way.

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

## Game rules

The SDK runs the rules from the manifest; no script is needed for them.

- **Collisions.** Entities touch when their bodies overlap: `rect` is the entity's box,
  `circle` the largest circle inside it, `none` never touches.
- **Collectibles.** When the player touches an entity with a `collectible` behavior, it is
  removed, its `points` (default 1) are added to the score, and it counts toward `collect`.
- **Hazards.** Touching a `hazard` costs a life (`lose-life`) or ends the game (`lose-game`).
  After losing a life the player is pushed away from what hurt it for a quarter second (back
  along the floor in walk-around games, a bounce up and back in side-on games; the controls wait,
  and a tap-to-move target is dropped) and can't be hurt for 2 seconds. A `chase` enemy that
  hurt it is pushed back too and holds still for those 2 seconds. All of this is part of the
  rules, the same on every replay. QA checks that a hero who runs from a danger after a hit gets
  away: leave room around dangers.
- **Lives** last the whole game. Losing the last one loses the game.
- **`timeLimit`** is per scene. Running out loses the game.
- **Win rules** are checked every step for the current scene (`scene.win`, else `rules.win`):
  `collect` (copies collected in this scene), `reach-goal` (touch the entity), `survive`,
  `score` (total score). Winning a scene loads the next one; winning the last scene wins the
  game. `defeat` needs a `defeatable` target (stomp it or use a `blaster`). `just-play` has no
  winning: the scene goes on until the kid stops (or loses, if it has lives), so give it plenty
  to do (things to collect for the score that keep appearing, places to explore, friends). Only
  a script's `win()` ends it with a win. It can't have a `timeLimit` (that would only lose).
- When the game is won or lost, it stops: nothing moves and no hooks run (except `win`/`lose`
  once).
- Score and lives carry over between scenes. Collected counts start again at 0.

## Enemy and world blocks

- **`patrol`**: moves back and forth along `axis` (`x` default, or `y`), `distance` pixels in
  total, centered on where it spawned, at `speed` (default 100). Starts moving right/down.
- **`spawner`**: put it on an invisible entity (no `asset`) placed in the scene. Every `every`
  seconds it creates a copy of `entity` at a random (seeded) point in `area`, or at its own
  position without one, with starting `velocity`. It keeps at most `max` (default 10) of its
  copies alive; collected or removed copies are replaced. With `around: { "min": 200, "max":
500 }` copies appear near the player instead (that many pixels away, mostly the way it's
  heading, only on ground, never inside a solid or a solid piece of scattered scenery) and
  copies left far behind are cleared: something to find always
  ahead in a big walk-around world. Example: `games/reference/hill-3d`.
- Entities (never the player) that drift more than 200 pixels outside the scene are removed.

- **`chase`**: flies straight at the player at `speed` (default 120), only while the player is
  within `range` pixels if set. With `patrol` too, it patrols until the player comes close.
  After it hurts the player it backs off and waits 2 seconds (see Hazards).
- **`follow`**: a pet or a friend that goes along with the player. It keeps `distance` pixels
  (default 70) behind the player: behind the way the player faces in side-on games, standing on
  the floor the player last stood on (it doesn't jump along; with `flying` it flies at the
  player's height), and behind the way the player last walked in walk-around games (it starts
  just below the player, which faces up). It eases in at up to `speed` (default 360, and always
  a bit faster than the player, so it keeps up), waits beside a player standing still, and hops
  back into place if it ends up far behind (a teleport, a new scene). It passes through
  everything and never blocks, hurts or collects; on a shaped ground it stays on the land.
  Several followers walk in a line, in the order they were spawned. Not on the player, and not
  together with `patrol` or `chase`. Give it a character slot (`kind: "hero"`, named for what
  it is, like `"pup"`) and spawn it beside the player. When the plan has a note "Pet that
  follows the hero: ..." (or a helper that follows the hero), make that pet an entity with
  `follow`. Examples: the pup in `games/reference/hill-3d`, the bunny in `meadow-3d`.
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

## Camera

- A scene bigger than the screen must set `"camera": { "follow": "<entity>" }` (usually the
  player); validation fails otherwise.
- The camera centers on that entity, eases after it, and never shows outside the scene,
  except below it in side-on games (below). Scenes that fit the screen don't scroll.
- **Side-on games** (`platformer`, `auto-runner`) keep the on-screen buttons clear of the
  level: the camera may look 220 pixels below the scene's bottom edge, and the SDK draws more
  ground there. So the bottom of the scene shows just above the buttons, and the top 220
  pixels of a screen-sized scene are off screen. Put the ground on the scene's bottom row as
  usual, keep important things out of the top 400 pixels of a screen-sized scene (the HUD is
  there too), and use the height between: platforms, coins and enemies at different heights.
- `context.input.pointer` is in world pixels, so it lines up with entity positions even when
  the camera has scrolled. The HUD stays fixed on screen.

## Tile maps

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

## Level generation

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

## Text, sound and sparkles

- **Scene intro**: `"intro": ["Fly, little dragon!", "Collect 50 stars!"]` (up to 5 lines, 80
  characters each) shows each line for 2.5 seconds when the scene starts, in a banner under
  the HUD. Scripts can show a message with `context.say(text)`. All text comes from the
  manifest or scripts; players can never type text.
- **Sound**: `sfx` set on `collectible`, `power-up`, `hazard` (when it really hurts),
  `defeatable` and `blaster` plays automatically; scripts can `playSound(slot)`. A scene's
  `music` loops. A launched game gets real sounds and music from the platform's sound
  library, picked by what plays each `sfx` slot (a collectible's sound is a pickup, a
  hazard's a hurt, a blaster's a shot) and by the words in its name: name a slot after the
  sound (`coin-ding`, `jump`, `boom`, `laser`, `splat`, `win`, `lose`), and name the music
  slot after its mood (`happy-tune`, `adventure-tune`, `spooky-tune`, `space-tune`,
  `calm-tune`, `fast-tune`); otherwise the game's title picks the mood. You can't choose the
  files. Sneak peeks play a short beep per sfx slot (a different pitch per slot) and no
  music. Sound starts after the first tap or key press (browser rule).
- **Sparkles**: collecting (gold), defeating (red) and losing a life (white) show a little
  burst automatically; scripts can add `burst(x, y, color)`.
- **Timers**: use `context.timers`, `every` hooks, or `rules.timeLimit` (the HUD shows the
  countdown).

## HUD and end screen

The SDK draws the HUD from the manifest's rules; games don't build their own.

- **Score** (top left): always shown.
- **Hearts** (top right): only if `rules.lives` is set. Lost lives show as empty hearts.
- **Goal progress** (top middle): for `collect` and `defeat` goals, the target's own picture
  and "done / target" (e.g. 12 / 50); for `score` goals, "done / target pts"; none for
  `just-play` (the score still counts up).
- **Countdown** (under the goal): whole seconds left of `timeLimit`, or until a `survive`
  goal is reached. In a sneak peek only one clock shows: this one or the sneak peek's, whichever
  ends first (the "SNEAK PEEK" badge stays, without its number).
- **Level** (under the hearts): "1 / 3" when the game has more than one scene.
- **End screen**: "You did it!" or "Oh no!" with the reason (out of lives, time's up), the
  score and a big Play again button. A tap, Space, Enter or gamepad A starts a new game after
  a short pause (so a kid still tapping doesn't skip it). Each new game gets a new seed.

- **Power-ups**: active ones show as colored dots with seconds left, under the level.
- **Position**: the HUD sits at the top. Keep the top 180 pixels free of important things, or
  set `"hud": { "at": "bottom" }` to move it to the bottom (then keep the bottom 180 free).
- **Art**: declare `ui` slots named `hud-heart`, `hud-clock` and `hud-flag` to let asset packs
  restyle the HUD icons. Without real art the HUD keeps its own drawn icons.

## Asset slots and placeholder art

All art and sound comes through the manifest's named asset slots, never file paths. Until the
asset pipeline fills a slot, the SDK draws a **placeholder**, so every game runs with no
generated assets:

| Slot kind      | Default placeholder                       |
| -------------- | ----------------------------------------- |
| `hero`         | circle                                    |
| `enemy`        | triangle                                  |
| `collectible`  | star                                      |
| `hazard`       | diamond                                   |
| `terrain`      | rounded rectangle                         |
| `ui`           | rounded rectangle                         |
| `background`   | full-screen tiled layer with soft dots    |
| `sfx`, `music` | a beep / silent (launches get real audio) |

- Set a slot's `placeholder` (`shape` and `color`) to choose the look. Otherwise the slot id
  suggests the color when it names something familiar (`lava` orange-red, `gold-coin` and `key`
  gold, `water` blue, `grass` green, `cloud` white, `rock` gray), and a bright palette for the
  kind fills in the rest, different for each slot id. Pick colors that make hazards stand out
  from the ground: kids must see at a glance what to avoid.
- Each entity is drawn at its own `size` (the shape fills it, with a darker outline).
- **What you see is what collides.** In 3D games (`"view": "3d"`) the hero and enemies are 1.5
  times their `size`, things to collect 1.35 times and dangers 1.25 times, both drawn and for
  touching (side-on their feet stay where you placed them). Terrain keeps its size. Leave room
  for the bigger hero: a 64-pixel hero is 96 pixels tall in 3D, so keep at least 2.5 tiles of
  headroom where it must walk or jump under something.
- **One slot per character, of its real kind.** The player's slot is a `hero` slot, enemies use
  `enemy`, and so on; `ui` is only for the HUD. Don't build a character out of several pieces
  (separate ear, nose or tail entities moved by a script): 3D games give each character slot a
  whole model, and the pieces would float around it.
- Sneak peeks draw the same shapes as colored pencil outlines on graph paper (sketch art), in
  each slot's own color, so the colors you choose matter there too.
- The first background layer of a scene is solid; later layers only draw their dots, so they
  stay see-through. `parallax` sets how much each layer moves with the camera.
- Real art arrives as an **asset pack** (slot id → file) from the platform. A slot with no art,
  or whose file fails to load, falls back to its placeholder. Game code never passes packs.
- In a flat (2D) game the platform draws the dangers, things to collect, friends and goals the
  kid named from their own pictures, matched by **name**: call each slot what the kid called the
  thing (`thunder-bee`, `raindrop-gem`), not what it does (`enemy-1`, `item`). Give each entity
  a box close to the thing's own shape. A long strip (2.5 times as long as it is tall, or more)
  repeats its picture side by side, so one wide `spikes` entity reads as a row of spikes.

## 2D or 3D

Every game is drawn either flat or as a 3D scene. Set `display.view`:

```json
"display": { "view": "3d" }
```

- `"2d"` (the default when `view` is left out): drawn flat, as described above.
- `"3d"`: the same game drawn as a 3D scene: lights, shadows, depth, and a camera looking at
  the play area from slightly above. **Gameplay is identical**: positions, sizes, physics,
  collisions, rules, the HUD and the controls work exactly as in 2D. Write the manifest the
  same way; only the look changes.
- In 3D, placeholders become solids in the slot's color and shape (a circle is a ball, a
  rectangle a block, a star a thick star). Terrain is drawn twice as deep as it is tall, so
  ground and platforms look like chunky blocks.
- Extra background layers become far-off rolling hills in the layer's color; the first layer's
  color is the sky.
- **Pictures in 3D.** When the asset pack gives a background slot or a terrain slot an image
  (the platform does this for worlds drawn from the kid's picture), 3D games draw it. Side-on:
  the first background layer with a picture is a far painting that fills the view behind the
  level and drifts slower than it (its `parallax`; default 0.15). Walk-around: the first layer's
  picture is the floor, repeated across the play area, and a later layer's picture is the sky
  and far scenery around it. Terrain blocks whose slot has a picture are covered with it, and
  so is the ground below a side-on level. Declare the slots and layers as usual; the platform
  sets the pictures, never the game code.
- **Shaped ground** (`scene.ground`, 3D walk-around games): hills, slopes and edges instead of
  a flat floor with walls. `{ "slot": "hill", "heights": { "columns": 10, "rows": 17, "data":
[...] } }`: heights in world pixels at evenly spaced points covering the scene (columns
  across, rows from the top edge down, row by row); a negative height means no land (a pond,
  the edge of an island). The hero walks up gentle slopes and small steps, not up slopes
  steeper than `maxSlope` (degrees, default 40), and never off the land; things stand on the
  ground where they are, and the player's height is `z` in its state. The `slot` (a `terrain`
  slot) draws the land: its model fitted to the scene, or the heights as a smooth hillside.
  Usually the platform adds the ground from a model of the kid's world; keep spawns where
  there is land. An expansive world (the platform builds these too) puts the land in an `area` of a much bigger
  scene and adds ground around it: `around` (its own heights grid over the whole scene) or
  `endless` (`{ "seed" }`: gentle hills made from the seed wherever the hero goes, so the scene
  can be up to 400,000 pixels across), each with `scatter`ed scenery (`{ "slot", "spacing",
"size" }`: never on the land; pieces at least 64 pixels tall are solid (the hero bumps into them where they are drawn), smaller ones like flowers are walked through; on endless ground `region` keeps a kind to one of its big patches and `cluster` groups a landmark); the hero walks off the land into it. Example: `games/reference/hill-3d`.
- Side-view 3D games (platformer, auto-runner, flying) get a backdrop the platform picks from
  the kid's place (`display.backdrop`; you may leave it out): rows of trees, castle walls and
  towers, palms or pines from the model kits behind the level, plus clouds, or planets and
  stars in space (`forest`, `jungle`, `castle`, `snow`, `beach`, `space`, `meadow`, `sky`). It
  never touches the level, so build the level as usual; it fills the sky above it.
- Walk-around games (`top-down` and `tap-to-move` movement) are seen from **behind the hero**:
  the camera follows the player from behind and a little above, looking ahead, always facing
  the same way (up the screen is forward, so the controls don't change). The world is a floor
  with low walls round its edges, and a gold ring marks the hero. The first background layer is
  the floor: its pattern comes from the slot's name (`metal-deck`, `space-station-floor` →
  metal plates; `grass`, `meadow`, `garden` → grass; `stone`, `castle-courtyard`, `dungeon` →
  flagstones; `sand`, `beach`; `wood`, `kitchen-floor`, `cabin` → planks; `ice`, `snow`;
  `water`, `pond`; anything else → tiles), drawn in the layer's color. So name the floor
  after what it is, and give it a color that fits.
- `display.camera: "above"` shows a walk-around game from above instead, like a board seen at
  an angle (`"behind"` is the default). The platform sets it from the Game Spec's
  `flavor.camera` (where the kid wants to see the game from: `behind`, `side` or `above`), so
  you may leave it out. A `side` game uses platformer, auto-runner or flying movement; `behind`
  and `above` games use top-down or tap-to-move.
- **World themes.** When a 3D walk-around game happens somewhere the platform has a hand-made
  world for, it sets `display.theme` (you may leave it out) and builds that place round the
  play area: tiled floor, walls with windows and a door, and furniture in a strip outside the
  play area. Today: `"space-station"` (space stations, spaceships, labs, and space games with
  no other place). The room never touches the rules and nobody walks in the strip, so use the
  whole play area as usual. Scenery you add inside it as `terrain` gets models from the
  theme's kit by name: `console`, `computer`, `screen`, `crate`, `cargo`, `generator`,
  `reactor`, `tank`, `door`, `airlock`, `barrier`, `chair`, `pipe`, `planet`, `pad`.
- **The picture's land.** In a world with a picture (a ready place or the kid's own), the platform
  draws that world's land round a flat walk-around game instead of the low walls: cliffs, hills, a
  river or the sea on each side, a path across the floor, and its trees, rocks and towers
  (`display.look.layout`; leave it out). The camera then sits lower and looks further ahead.
  Nothing out there touches the rules, and the hero still stops at the play area's edge.
- Walk-around games without a theme or a picture get rolling hills on the horizon beyond the walls.
- **Water and paths lie flat** in walk-around games: a `terrain` or `hazard` slot whose name ends in
  what it is (`duck-pond`, `river`, `water`, `lava-pool`, `garden-path`, `road`) is drawn as a low
  patch in its placeholder color, not a block, so give it a fitting color and a wide, natural size.
  Rules don't change: a `solid` pond stops the hero at its edge, and a path has no behaviors.
  A puddle or pool made for the kid's idea is drawn with its own model instead, just as low, so
  name the slot after it (`mud-puddle`).
  A name ending in something else (`water-tower`, `river-rock`) stands up as usual.
- Make a walk-around world feel like a place: scatter collectibles naturally (clusters and
  trails, not a neat grid) and add a few pieces of scenery as `terrain` (crates, rocks, trees,
  consoles, barrels) that the hero walks around. Keep paths between them wide. Decorations
  (terrain entities with no behaviors) add life without getting in the way. The camera looks
  from behind the hero, from the bottom of the screen, so keep scenery off the bottom edge and
  lower corners and no bigger than about twice the hero, or it can hide the hero.
- A 3D game's asset pack can give heroes, enemies, collectibles, hazards and terrain a `.glb`
  model. Models of things that move turn toward where they're heading, and characters play
  their walk, run, jump and fall animations by themselves. Hero and enemy models are drawn
  1.5 times their box (items 1.35, hazards 1.25) with their feet on the box's bottom, so they
  read well on a phone; a flat model (a slice of toast) turns only part of the way, so it's never
  seen edge-on. Collisions still use the box, so keep sizes as you would in 2D (don't
  shrink boxes to make room). Backgrounds and `ui` slots can't use models. 2D games can't use
  models at all.
- **Motion.** A creature with no arms and legs (a toaster, a snail, a blob) has no walk animation,
  so its image slot can say how the SDK moves its model: `"motion": "hop"` (hops along), `"bob"`
  (floats and bobs), `"slither"` (wriggles along the ground) or `"roll"` (drives along on its
  wheels: cars, carts, trains). The platform sets it for the
  models it makes, so leave it as it is when you edit a game. Drawing only: the box and the rules
  don't move, and a model with animations of its own plays those instead. 2D games ignore it.
- **Moods.** A 3D game has one look that ties everything together, set by the platform in
  `display.mood` (you may leave it out): `bright`, `cozy`, `adventure`, `spooky`, `calm`,
  `silly` or `space`. The mood sets the kind of light, so models and shapes look like one game;
  3D launches are lit like a film frame (a warm sun, a soft fill in the shade, soft shadows, a
  little glow), with no cartoon outlines. For worlds the kid made, the platform also sets
  `display.look` from the kid's picture (the kind of light, the world's colors, the things that
  glow), and from the kid's own words when they asked for a light or a sky color ("a black
  background", "make it night"); leave it out. `display.pixel:
true` draws a 3D game as chunky pixel art. Neither changes the rules.
- In 3D side-on jumping and running games, the view moves in to fit the level: from a little
  above the highest platform or item down to the ground (never closer than 60%), following the
  hero; the strip under the scene shows more rows of the level's ground. Not when things appear
  during play (spawners, waves) or in flying games. Drawing only, taps still land where they
  touch, so build levels as usual: there's no need to fill the top of the scene for looks.
- In 3D, collectibles glow softly and bob, and collectible models spin, by themselves, so kids
  see what to collect (drawing only: their box and the rules don't move). Place them where the
  kid should go: in arcs over jumps and gaps, in trails along a path, and in small clusters
  near scenery. Never a straight, evenly spaced row or a grid.
- 3D sneak peeks are pencil outlines on graph paper, like 2D ones, and never use models.
- Sounds, music and sparkle bursts work the same as in 2D (`sfx` and `music` slots, the same
  events); in 3D the sparkles fly out as small glowing bits.
- The Game Spec's `flavor.view` says which look the kid's game has, and the platform sets
  `display.view` from it after you answer, so you may leave `view` out. Never change the game's
  rules to suit the look.
- The platform also picks the 3D models for a launch from its model packs, by each slot's kind
  and name, so name slots for what they are: good names get the right models. The packs have
  people (`knight`, `princess`, `skater`, `zombie`), 24 animals (`cat`, `dog`, `bunny`, `fox`,
  `penguin`, `lion`, `bee`, ...), castle pieces (`castle-wall`, `tower`, `gate`, `banner`),
  nature (`tree`, `rock`, `mushroom`, `flower`, `carrot`, `pumpkin`, `campfire`, `cactus`,
  `log`), space (`astronaut`, `alien`, `spaceship`, `meteor`, `crystal`, `moon`) and platformer
  pieces (`gold-coin`, `key`, `star`, `heart`, `gem`, `spikes`, `saw`, `grass`, `ledge`).
  Slots with no matching model keep their placeholder shape (lava, for example, unless
  it was made for this game).
