# The looks judge sees what kids see (2026-12-17)

Roadmap D1, step 4 of `benchmark/LOOKS-DROP.md`. Free: no model calls.

## What changed

QA's headless browser has no GPU, so since 2026-11-25 a 3D game draws itself there at half resolution with no shadows, glow (bloom) or reflections (`noGpu ? 0.5` in `packages/sdk/src/three/view.ts`, the `software` tier in `world-look.ts`). That keeps play, fairness and the speed checks fast, but the spec-match checkpoints, which the vision judge and picture match score, were those same plain frames.

Now the spec-match layer saves each 3D checkpoint drawn the way a phone with a GPU draws it: `window.__spark.screenshot({ full: true })` draws one frame at full resolution with the `gpu` tier's shadows, soft reflections and bloom, then turns them off again. Nothing else changes:

- the blank and contrast checks still read QA's own fast frame, taken first;
- the game's state and every frame after it are exactly as before (browser test in `packages/qa/src/layers/spec-match.test.ts`);
- 2D games save the frame they always did (Phaser draws the same with or without a GPU), so they pay nothing.

Top: before (half resolution, no shadows or glow). Bottom: the same moment now.

![hill-3d](hill-3d-playing.jpg)
![pup-park-3d](pup-park-3d-playing.jpg)

## Verdicts unchanged

Same machine (4 cores, SwiftShader), same commit `ec46179` before and with the change after.

- `qa:reference`: 9/9 pass before and after, 0 failures each, and every game's spec-match note (one-colour share, player and things contrast at each checkpoint) is identical.
- `qa:flake --runs 3`: 0 of 9 games changed verdict, 0 flaky checks, before and after.

## Time cost

Whole QA run per game (`pnpm qa --game`, seconds):

| Game              | Before | After | Cost      |
| ----------------- | ------ | ----- | --------- |
| blank             | 8.8    | 8.3   | none (2D) |
| bunny-garden-dash | 8.6    | 8.9   | none (2D) |
| cat-vs-broccoli   | 9.1    | 9.3   | none (2D) |
| dragon-star-dash  | 9.1    | 9.1   | none (2D) |
| fox-forest        | 9.1    | 9.1   | none (2D) |
| robo-rush         | 9.3    | 9.0   | none (2D) |
| hill-3d           | 11.1   | 12.3  | +1.2      |
| meadow-3d         | 9.5    | 10.9  | +1.4      |
| pup-park-3d       | 11.0   | 12.5  | +1.5      |

About +1.4 s (13%) per 3D game, from three slower frames: the first compiles the shadow and glow shaders, later ones take about 0.2 s each (against 0.05 s for the fast frame). The spec-match layer goes from about 2.3 s to 4.5 s on 3D games and runs alongside play and fairness, which slow a little while it draws (same CPU). Smoke, static and the speed checks don't change.
