# Example games

Complete, tested games in `games/reference`. Each folder has `src/manifest.json`, optional
`src/scripts.ts`, and a headless test that plays it. Copy the closest one and change it.

| Game                | Movement    | Shows                                                                  |
| ------------------- | ----------- | ---------------------------------------------------------------------- |
| `blank`             | top-down    | The smallest valid manifest                                            |
| `dragon-star-dash`  | flying      | Collectibles, spawner, patrolling hazards, lives, a script with state  |
| `bunny-garden-dash` | top-down    | Drag controls, spawner, patrol on both axes, magnet power-up           |
| `robo-rush`         | auto-runner | Camera, generated obstacle course, reach-goal                          |
| `fox-forest`        | platformer  | Tile map, one-way platforms, stompable enemies, on-screen buttons      |
| `cat-vs-broccoli`   | top-down    | Waves of chasing enemies, survive timer, power-up, `say` script        |
| `meadow-3d`         | platformer  | `display.view: "3d"`: Fox Forest's level drawn in 3D, a `follow` bunny |
| `hill-3d`           | top-down    | `scene.ground`: a hill and a pond in 3D, a `follow` pup                |
| `pup-park-3d`       | top-down    | A `just-play` win (no winning): coins keep coming for points, a pup    |

Five more small examples (manifest only) live in [`examples/`](examples/):

| Example                | Movement    | Shows                                                                                              |
| ---------------------- | ----------- | -------------------------------------------------------------------------------------------------- |
| `space-pop.json`       | top-down    | `blaster` aimed up, meteors from a spawner with `velocity`, `defeatable` by shots, a `defeat` goal |
| `gem-tower.json`       | platformer  | A generated `platforms` tower with gems, the crown on top, camera on a tall scene, buttons         |
| `fish-feast.json`      | tap-to-move | A `score` goal under a `timeLimit`, pearls worth more, `lose-game` jellyfish on a vertical patrol  |
| `puppy-maze.json`      | top-down    | A maze drawn as a tile map (with `origin`), the goal placed by tiles, a `chase` cat with a `range` |
| `birdie-balloons.json` | flying      | Two levels, a crow that `patrol`s and `shoot`s pebbles at the player, a `double-points` power-up   |

A QA test wins every example (and every reference game) with the cheats-on bot, so they all
stay valid and finishable.

## Dragon Star Dash (`games/reference/dragon-star-dash`)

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

## Bunny Garden Dash (`games/reference/bunny-garden-dash`)

Top-down collector. Drag the bunny to collect 20 carrots; hedgehogs patrol (one sideways, one
up and down); a clover is a `magnet` power-up. No scripts.

- `bunny`: `top-down` with `"controls": "drag"`, so a held finger walks it.
- `carrot-patch`: a `spawner` (`max: 6`) keeps carrots coming in an area clear of the HUD.
- `hedgehog` / `hedgehog-up`: `hazard` + `patrol` on different axes.

## Robo Rush (`games/reference/robo-rush`)

Auto-runner. The robot runs through a 6000-pixel city to its charging station.

- `robot`: `auto-runner`; the scene is wide and the camera follows it.
- The course is generated: `{ "type": "obstacles", "obstacle": "cone", "collectible": "bolt",
"goal": "charger" }`, so cones are always jumpable and the charger is at the end.
- `rules.win` is `reach-goal` on the charger. The test bot finishes without losing a life.

## Fox Forest (`games/reference/fox-forest`)

Platformer with patrolling enemies, drawn as a tile map.

- `tiles`: `#` dirt (solid ground), `=` branches (one-way platforms), `*` coins.
- `slime`: `hazard` + `defeatable` (`by: ["stomp"]`) + `patrol`: touching it from the side
  hurts, landing on it defeats it. `doubleJump` makes the fox forgiving.
- `"controls": "buttons"` shows on-screen buttons on phones.
- `scripts.ts`: a `defeat` hook says "Boing!".

## Cat vs. Broccoli (`games/reference/cat-vs-broccoli`)

Wave survival, from example spec 2. Survive 60 seconds.

- `broccoli-waves`: an invisible `waves` entity sends groups of `broccoli` from the top;
  each broccoli has `chase`, so it comes for the cat.
- `rules.win` is `survive` 60; the HUD counts down. `catnip` is a `speed` power-up and a
  spawner keeps fish snacks coming for points.
- `scripts.ts`: every 8 seconds the broccoli say "Eat me! Eat me!" (the kid's idea).
