# Why looks fell from 5.8 to 5.0 (roadmap A7, offline part)

Written 2026-12-17 from what is already in the repo: the three looks runs with the Game Director (`looks/2026-11-22-director/`, `looks/2026-12-08-director/`, `looks/2026-12-09-director/`: scores, judge notes, picture-match notes, cover frames) and the code between commit `e0f460c` (the last on 2026-11-22) and `08f681b` (the 2026-12-09 run). No model calls, no spend. The builds' game folders were not kept, so the evidence is the judge's words, the frames and the code.

## The answer

The main cause is **ready-world looks taking the place of the hand-made dressing** (added 2026-11-24). When a game's setting names a ready world (jungle, forest, castle, sky, beach, reef, snow, space station...), the builder:

1. **drops the side-view backdrop kit** (`withWorldLook` deletes `display.backdrop`): the rows of 3D trees, palms, castle walls and towers behind a side-view level. That kit is what lifted side-view looks from 4.4 to 5.6 on 2026-11-15 (TASKS.md, "Side-view games look empty"). A flat painted backdrop replaces it.
2. **covers every terrain slot with the ground picture** in side-view games (`attachWorldLook`: "every terrain slot without a made model is covered with the ground"). A made model is one from the 3D maker, which the benchmark (and the app without `SPARKPLAY_CHARACTERS`) never has, so library models for platforms and decorations (a log, a palm, a castle wall) are overwritten by `look/ground.jpg`.
3. **drops the theme kit** in walk-around games (`withWorldLook` deletes `display.theme`): a space station loses its station floor, walls and consoles, and its floor becomes the ready look's ground picture tiled.

Two smaller things make it worse, and one makes it look worse than it is:

- **The behind-the-hero camera in landscape** (2026-11-24) and **hills all around the level** (2026-11-25) show walk-around games' weak spots that the old top-down view hid: tall terrain boxes walling the view, indoor places with no walls and green hills outside.
- **QA's renderer draws 3D at half resolution, with no shadows** since 2026-11-25 (`noGpu ? 0.5` in `packages/sdk/src/three/view.ts`; shadows and bloom off for the `software` tier in `world-look.ts`). The judge's screenshots are softer and flatter than what a kid's device draws; on 2026-11-22 QA drew at full resolution with shadows. This lowers the measured score without changing the game.
- **Noise.** 2026-11-22 was one run of 9 games, and the judge moves about a point from run to run (below). Part of the 0.8 could be noise; the side-view part is not.

The judge's prompt and model did not change between the runs (`packages/qa/src/spec-match/judge.ts` last changed 2026-11-15; same model id), and the bench scores the same delivered attempt it did before.

## The evidence

### Scores on the same 9 games

| Game            | View        | Ready look on 12-09 | 11-22 | 12-08 | 12-09 | Scenery with models 11-22 → 12-09 |
| --------------- | ----------- | ------------------- | ----- | ----- | ----- | --------------------------------- |
| monkey-bananas  | side        | yes (jungle)        | 7     | 5     | 5     | 5 → 0                             |
| fox-flag        | side        | yes                 | 7     | 5     | 5     | 5 → 0                             |
| knight-castle   | side        | yes                 | 6     | -     | 5     | 4 → 0                             |
| ghost-maze      | walk-around | yes (castle)        | 5     | 3     | 4     | 5 → 5                             |
| crab-beach      | walk-around | yes (beach)         | 5     | 6     | 6     | 3 → 4                             |
| fish-ocean      | walk-around | yes (reef)          | 5     | 5     | 4     | 1 → 6                             |
| station-hamster | walk-around | yes on 12-08        | 6     | 5     | 4     | 14 → 3                            |
| mouse-cheese    | walk-around | no (kitchen)        | 5     | 5     | 4     | 7 → 6                             |
| puppy-bones     | walk-around | no (park)           | 6     | 6     | 5     | 3 → 7                             |
| **Mean**        |             |                     | 5.8   | 5.0   | 4.7   | 5.2 → 3.4                         |

(12-08's knight-castle has no score. "Ready look" is read from the picture-match field, which the bench fills only for a passed game in a ready world; station-hamster failed on 12-09.)

- **Side view: −1.7** (6.7 → 5.0), all three in a ready world, and **every side-view game on 12-08 and 12-09 has 0 scenery models** (monkey, fox, knight, dino, unicorn, dragon, rocket). On 11-22 they had 4 or 5 each.
- **Walk-around: −0.8** (5.3 → 4.5), in and out of ready worlds alike, so something besides the ready look is at work there (the camera and hills below, and the half-resolution frames).

### What the judge says

The words change from "add more" on 11-22 to "the world is only a painted backdrop" afterwards. On 12-09, 5 of 15 games' notes say "backdrop" and 4 say "painted"; on 11-22, 1 of 9 and none.

- monkey-bananas, 11-22 (7): "Move the row of small palm trees floating along the top of the sky down onto the ground", the backdrop kit's palms. 12-08 (5): "Name the tall green ovals 'tree' or 'palm'", "Make the platforms look like branches or wooden planks instead of flat grass blocks". Those ovals and blocks are tree and platform slots wearing the jungle's ground picture.
- dragon-stars, 12-09: "Build the castle walls and towers in the play area from castle, tower, wall, brick and banner models instead of pale cloud-textured slabs": castle walls covered with the sky world's ground.
- unicorn-rainbow, 12-09: "plain gray-white tiles"; dino-run: "a plain grass strip"; fox-flag: "so the forest isn't only a painted backdrop"; rocket-asteroids: "so the world feels deeper than a flat backdrop".
- station-hamster, 12-08 and 12-09: "Replace the busy blue-and-gold scale-patterned floor with plain metal station floor tiles, and add wall panels", the space-station look's ground picture tiled over the floor, with the theme kit's walls and consoles gone. Picture match 2: "none of the station's shape".
- ghost-maze, 12-09: "the bright sunny yard"; the ready castle look is drawn in daylight, and "spooky" is not a light word, so a spooky castle gets a sunny one.
- Walk-around, with or without a ready look: "a tall blue block that walls off the view" (puppy), "the sea a wide flat water area ... instead of a tall blue wall" (crab), "Put walls around the wooden floor so the green hills outside don't make it look like an outdoor deck" and "tall crates don't fill the camera view" (mouse), "the bottom third of the start screen isn't empty sky" (puppy). From behind the hero, terrain boxes stand up as walls, and the hills around the level show through rooms with no walls.

The covers say the same: 11-22's monkey-bananas has wooden platforms and palms; 12-08 and 12-09's has green-textured blocks in front of a painted waterfall.

### Why the looks attempt can't fix it

A launch under 7 gets one attempt to look better, and the judge's notes tell the coder to name slots "tree", "palm", "log" so they get models. In a side-view game set in a ready world, whatever the coder names them, `attachWorldLook` paints them with the ground picture afterwards, so the attempt spends money and cannot move the score. Most passing games on 12-08 used their second attempt this way (`BASELINE.md`).

### How noisy the judge is

The 14 games scored on both 12-08 and 12-09, with almost the same code, moved by 0.8 points on average (owl-night 3 → 6, eight games by 1, five not at all). On 2026-11-15 the same 9 games scored 5.1 before the Director, so 11-22's 5.8 was one good run on 9 games. A drop of about 1.7 on every side-view game, together with scenery going from 4-5 to 0 on every one, is beyond that noise; the walk-around part (−0.8) is within reach of it.

### Code changes checked

Between `e0f460c` and `08f681b` (142 commits), the ones that change what the judge sees in a 3D launch:

| Commit    | Date  | Change                                                                               | Effect on looks                                                |
| --------- | ----- | ------------------------------------------------------------------------------------ | -------------------------------------------------------------- |
| `74bde8f` | 11-24 | `withWorldLook` / `attachWorldLook`: the world look replaces backdrop and theme kits | **Main cause** (side view; walk-around themes)                 |
| `c23f0c3` | 11-24 | Ready worlds' looks in `assets/looks/`, picked by `readyWorldLook` in the build loop | Turns it on for most benchmark ideas                           |
| `dfa01df` | 11-24 | Walk-around games seen from behind the hero                                          | Shows tall terrain and missing walls                           |
| `addc396` | 11-24 | Walk-around games in landscape                                                       | Wider view of the same level; part of the camera change        |
| `d6745c3` | 11-24 | Film-like light, no outlines                                                         | Measured better for characters at the time; not a suspect      |
| `17d737d` | 11-25 | QA without a GPU: half resolution, no shadows                                        | **Measurement**: lowers every 3D score                         |
| `82a3973` | 11-25 | Hills all around the level                                                           | Hills show around indoor places                                |
| `5e7b897` | 12-03 | What you see is what collides                                                        | Drawn sizes kept by design (boxes grew instead); not a suspect |
| `b115480` | 12-09 | Ready worlds matched on whole place phrases                                          | Fewer wrong matches; same dressing                             |

The judge (`judge.ts`), its model and the way the bench picks the scored attempt (`deliveredLooks`) did not change.

## Proposed fix (its own package, roadmap D1)

**"A ready look dresses the game, it doesn't strip it."** Code in `packages/coder-agent/src/world-look.ts` and `writer.ts`, plus one QA switch:

1. **Keep library models on terrain.** `attachWorldLook` covers only terrain slots that got no model at all (plain platforms and ground) with the ground picture; a slot the model library or packs filled (tree, palm, log, castle wall) keeps its model. Unit test in `world-look.test.ts`.
2. **Keep the side-view backdrop kit in front of the picture.** Don't delete `display.backdrop`; draw its kit models between the level and the painted backdrop, or, where a world's things are in the library, use those. Check with a free render of a side-view game with and without it.
3. **Keep indoor themes' walls and floor.** Don't delete `display.theme` when the theme is an indoor kit (space station, kitchen, castle inside); use the ready look for the backdrop and light only. Indoor walk-around games get no outside hills.
4. **Judge what kids see.** Done 2026-12-17 (`benchmark/results/judge-frames-2026-12-17/`). QA's looks screenshot is drawn at full resolution with shadows (one frame drawn slowly is fine; speed checks keep the software tier), so the score stops penalising QA's own renderer. Unit test that the looks checkpoint asks for the `gpu` tier.
5. **Walk-around terrain that is flat by nature** (water, ponds, paths, sea) is drawn as a low patch, not a box as tall as it is long. Could be its own small package. Done 2026-12-22 (`flatPatch` in `packages/sdk/src/runtime/drawn-size.ts`).

Mood words ("spooky", "haunted", "dark") could also count as light words in `readyWorldLook`, so a spooky castle isn't given the sunny one; small, and belongs with A6 (look follows the kid's words).

**How to measure:** steps 1-4 are free to build and check with renders. Then one paid run decides it: `pnpm bench:looks --director --only monkey-bananas,fox-flag,knight-castle,dino-run,dragon-stars,station-hamster` (about $7), and the full 15 (about $15) for D1's target of 5.8. Running that same small set once with step 4 alone first would show how much of the drop is QA's renderer rather than the games; the game folders from the earlier runs weren't kept, so the old frames can't simply be rescored.
