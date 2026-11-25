# One art family, drawn on one sheet, on the candy world and a brand-new world (2026-11-24/25)

The first try (`../art-family-2026-11-24/`) drew each of a world's things separately, so they came
out in different styles. This try draws them **together on sheets of nine**
(`packages/coder-agent/src/thing-sheet.ts`): one picture per nine things, then cut apart. It also
gives each kind a **size** (small, medium or large, read from the picture), and it was run on a
**new world** with nothing candy-specific: a desert canyon oasis, from a kid's sentence to a game
that passes QA, using the same code as the candy world.

## The sheets

`candy-sheets.jpg` and `desert-sheets.jpg`: every world's things on two or three sheets, plus the
game's pieces (the thing to collect, the dangers, the pet). Within a sheet, the things share one
style, material, detail level and palette, which the one-by-one drawings never did.
`desert-cut.jpg`: the desert sheets cut apart. Every cell landed on the right thing.

## The new world, end to end

- **The picture:** `desert-pictures.jpg`, drawn by the same "Make my own" picture round a kid
  gets, with the robot hero in it. The middle picture was picked.
- **The reading:** 19 kinds of thing, each with a size (`desert-look.json`): red rock arches, a
  rope bridge, clay dome houses, a lookout tower, palm trees, market stalls, barrels, cacti and
  more. The thing to collect is a "golden orb".
- **The plan:** drafted from a kid's sentence (`desert-spec.json`): collect 20 golden orbs,
  avoid scorpions, a little fox follows you.
- **The world's look:** sky, backdrop, ground and land, made the same way as candy's (land with
  Ludo: 15 credits).
- **The family:** 19 kinds plus 3 pieces, drawn on 3 sheets and made with Ludo.
- **The build:** a real build (Claude, about $1.40 a try).

## What it found and fixed

1. **QA held every 3D walk-around game's phone the wrong way.** These games are landscape, so a
   phone held upright shows "turn your phone sideways" and the game waits. QA's smoke check saw
   0 steps a second and failed. QA now holds the phone sideways for a landscape game (`phoneFor`
   in `packages/qa/src/browser-session.ts`), and `hill-3d` is now landscape so `pnpm qa:reference`
   covers it.
2. **QA's speed check couldn't tell slow drawing from slow game code.** The game loop never runs
   more than 250 ms of game time per frame, so below about 4 fps it can't reach 60 steps a second,
   however fast the code is. QA's software renderer draws a world's land at 2-4 fps. QA now times
   the game's steps on their own (`__spark.step`, no drawing) when a game falls behind
   (`whySlow` in `packages/qa/src/layers/smoke.ts`). Slow code still fails; slow drawing is the
   low-frame-rate note it already was.
3. **Without a GPU, the scene is drawn at half resolution and without shadows**
   (`packages/sdk/src/three/view.ts`, `world-look.ts`). A world's land without things went from
   failing (25 steps a second) to passing.
4. **Each made thing has a triangle budget by size** (`THING_TRIANGLES`: small 1,000, medium
   2,500, large 5,000, pieces 3,000), asked of Ludo when it makes the model
   (`target_num_faces`). At Ludo's usual 6,000-14,000 per thing the desert drew at 1-2 fps.
   Shrinking afterwards doesn't work: the simplifier can't cut across texture seams.
5. **All the scenery on a land has a triangle budget** (`SCENERY_TRIANGLES`, 55,000), with two
   copies of a small thing and two of a medium one. Landmarks (large things) are left to the land
   model, which already shows the picture's. Made again and placed on the open ground, they filled
   the camera's view.
6. **Ludo jobs carry an id made from their picture and options** (`request_id`). A retry or a
   restart gets the same job back instead of paying for a new one; the first runs lost about 50
   credits to duplicate jobs. A job's time limit is now 20 minutes by the clock: Ludo's queue
   took over 15 minutes when busy, and the old limit counted polls.

The desert game with its family passes full QA (static, smoke, play, fairness, spec match).

## Scores

The picture-match judge (6 runs) and the one-family judge (4 runs), 0-10:

| World  | Version                           | Overall | Layout | Style   | Colors  | One family | Readable |
| ------ | --------------------------------- | ------- | ------ | ------- | ------- | ---------- | -------- |
| Candy  | Before (packs + 3 made)           | 6.0     | 6.0    | 6.0     | 6.0     | 5.5        | 6.5      |
| Candy  | Drawn one by one (11-24)          | 6.0     | 5.2    | 6.3     | 6.0     | 4.0        | 4.0      |
| Candy  | **Sheets**                        | 6.0     | 5.0    | **7.0** | **7.0** | 4.5        | 5.0      |
| Desert | Before (packs)                    | 6.0     | 6.3    | 6.0     | 7.0     | 3.8        | 4.8      |
| Desert | **Sheets, budgets, no landmarks** | 5.0     | 4.0    | 5.0     | 6.0     | 3.5        | 3.0      |

`candy-walks.jpg`: before, drawn one by one, sheets. `desert-walks.jpg`: the picture, before,
and the family.

## What it means

- **The sheet works:** the drawings match each other, and candy's style and colors scored the
  best so far (7.0).
- **The pipeline is general:** the same code, with no candy-specific rules, read a new world,
  drew and made its family, and built a game that passes QA.
- **The family still doesn't beat the old way in the game.** The judges' complaints, most
  common first:
  1. **The game's own placeholder shapes:** a flat blue panel standing in for the pool, green
     boxes and a purple pyramid, made by the coder in both versions. These dominate the
     one-family judge's notes either way.
  2. **Things at the small budget read as plain blocks:** stacked crates and stone steps at
     1,000 triangles and 256-pixel textures.
  3. **Placement:** things stand in the pool (flat water counts as walkable) and clutter the open
     ground. Scenery should keep to edges and clusters, off water.
  4. **Glossy things:** the see-through golden orb came out as a dark drop.
  5. **Time:** Ludo made 20-22 things in 37-46 minutes on a busy queue, and about 10 minutes on
     an empty one. Too slow for a kid waiting, unless it starts as soon as the world is picked.

So one art family stays off (`SPARKPLAY_ONE_FAMILY`). What would move it most, in order:

1. Stop the coder's placeholder shapes in games on a land (the land model draws the water and
   the ground).
2. Scenery placement that keeps off water and the main path: clusters at the edges.
3. Leave out boxy kinds at the small budget, or give them more triangles.
4. Pieces drawn opaque, so nothing is glassy.

Costs: candy sheets 80 Ludo credits; desert family 88, plus 52 for the remake at budgets, plus
15 for its land; about 50 lost to duplicate jobs; two desert builds about $3 of Claude; pictures
about $1. Ludo balance about 400.
