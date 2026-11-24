# Spike: the kid's world picture as one 3D diorama (2026-11-24)

TASKS 12 (b). Can the world be made from the picture itself, with vendors we already use?

1. **OpenAI draws a diorama** (`draw.mjs.txt`): the picked picture goes in as the reference, with "the
   same world made into one round diorama ... on a plain white background". About 11 s and $0.04.
2. **Tripo makes it one model** (`tripo.mjs.txt`): `image_to_model` with detailed texture, no rig. 75-115 s,
   40 credits, an 18 MB GLB.
3. **three.js renders it** (`view.html.txt`, `shoot.mjs.txt`): scaled to 20 units across, the world's
   backdrop as the sky, the kid's made robot on the walkable top, a low camera behind the hero.
4. **Claude judges the match** (`judge.mjs.txt`): each frame against the picked picture, 0-10 on layout,
   things, style, colors and overall (about 2 cents a frame).

Two worlds: the explore rehearsal's candy island (a made world) and the ready forest.

## Scores (picture match, 0-10)

| Frame                                | Layout | Things | Style | Colors | Overall |
| ------------------------------------ | ------ | ------ | ----- | ------ | ------- |
| Candy: the game as built (rehearsal) | 2      | 4      | 3     | 4      | **3**   |
| Candy: the game after today's fixes  | 1      | 3      | 3     | 4      | **3**   |
| Candy: diorama, whole model          | 4      | 5      | 6     | 6      | **5**   |
| Candy: diorama, hero view            | 4      | 5      | 4     | 5      | **5**   |
| Candy: diorama, hero view 2          | 4      | 4      | 3     | 5      | **4**   |
| Forest: diorama, hero view           | 4      | 4      | 5     | 7      | **4**   |
| Forest: diorama, hero view 2         | 6      | 5      | 5     | 8      | **6**   |
| Forest: diorama, whole model         | 3      | 5      | 6     | 6      | **4**   |

## What it shows

- **The drawn dioramas are faithful** (`*-2-diorama-drawn.jpg`): the candy island keeps its cake
  cliffs, chocolate river, waterfall, cupcake house and lollipops; the forest its path, bridge,
  stream, cabin, cave and tower.
- **Tripo keeps the shape and the landmarks** (`*-3-model.jpg`): from the hero's view you walk a
  dirt path toward the stone bridge, the stream, mushrooms and the cave (`forest-5-hero-view.jpg`),
  or along the chocolate river under the pink candy bridge (`candy-4-hero-view.jpg`).
- **It is closer, not close enough.** Overall scores go from 3 to 4-6. What holds it back:
  - **Blur up close.** One texture covers the whole world, so things near the camera are soft and
    blobby. The picture is seen from mid-distance; the hero's camera is close.
  - **Bumpy ground.** Only 10-19% of the top is one flat walkable level; the rest is slopes,
    steps and things. A game needs to know where the hero can walk (a height map and blocking
    from the model), which the SDK's walk-around games don't do today: they're flat with
    box collisions.
  - **A small world.** One diorama is one island: fine for a floating island, small for a forest
    to explore.

## Cost

Per world: about $0.04 (OpenAI) + 40 Tripo credits (detailed texture) + about $0.02 a judged frame.
This spike: 2 pictures, 80 credits, about $0.25 of Claude for the judge runs.

## Next, if we go on

1. The diorama as the ground and the big shapes; the near things (trees, houses, the bridge)
   made separately with Tripo, as worlds already do, so they're sharp, and placed where the
   diorama has them.
2. A height map from the model (rays down, as `view.html.txt` does) so the hero walks on it and
   steep parts block; this is the world player's job (TASKS part 2c).
3. A camera a little higher and further back, like the picture's.
4. Bigger worlds from several dioramas (tiles) drawn from the same picture.
5. The judge in `pnpm bench:looks` and the rehearsal, so each step is measured.

The spike's scripts are kept as `.txt` (one-off, not part of the build); rename them to run them
again from a scratch folder with the pictures beside them.
