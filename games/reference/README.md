# Reference games

Hand-built games that exercise the SDK's blocks. They double as worked examples
for the coder agent (see `docs/agent-manual`). Each game lives in its own folder
here and is a pnpm workspace package.

Each game has `build` (production, `dist/`) and `build:test` (test build with the
`window.__spark` test API, `dist-test/`; see `docs/test-api.md`).

| Game                | What it shows                                                                                                                 |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `blank`             | The smallest valid manifest                                                                                                   |
| `dragon-star-dash`  | Flying, collectibles, spawner, patrolling hazards, lives, a script hook                                                       |
| `bunny-garden-dash` | Top-down (drag), spawner, patrol on both axes, magnet power-up                                                                |
| `robo-rush`         | Auto-runner, camera follow, generated obstacle course, reach-goal                                                             |
| `fox-forest`        | Platformer, tile map, one-way platforms, stompable patrol enemies, on-screen buttons; a picture as the hero (below)           |
| `cat-vs-broccoli`   | Top-down, waves of chasing enemies, survive timer, speed power-up, `say` script                                               |
| `meadow-3d`         | 3D: Fox Forest's level drawn with Kenney Platformer Kit models (CC0, `public/models`)                                         |
| `hill-3d`           | 3D walk-around on a shaped ground (Rapier): a hill, a pond, a crate, a `follow` pup                                           |
| `pup-park-3d`       | 3D "just play": the `just-play` win rule (no winning), coins that keep coming, a pup, a mushroom that hops in code (`motion`) |

Run one with `pnpm dev --game <name>`. Each game has a headless test in `src/*.test.ts`
that plays it with `@sparkplay/sdk/headless`.

Fox Forest's hero is a picture in the hero slot (`public/sprites/hero.png`, from its asset pack): the fox from Pixel's cards (Kenney Cube Pets, CC0) cut out by `cutOutSprite` (`packages/coder-agent/src/sprites.ts`), the same way a kid's own "Make my own" hero picture becomes the player in a flat game.

Bunny Garden Dash is drawn all from pictures: its bunny, carrots, hedgehogs and clover are our own drawings (`art/*.svg`, on the plain background the piece prompt asks for) cut out by `cutOutSprite` and `makeSprite` (`packages/coder-agent/src/sprites.ts`), the way a flat game gets the dangers and things to collect a kid names.
