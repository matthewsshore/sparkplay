# Step 5: the sky from the kid's picture (2026-11-24)

TASKS 12, step 5. A made world's look now includes a **sky panorama**: OpenAI draws, from the picked
picture, a wide (1536 x 1024) seamless sky with only what the picture shows in its sky and far
distance (`SKY_PROMPT` in `packages/coder-agent/src/world-look.ts`, about $0.06). Walk-around games
are surrounded by it (`attachWorldLook` points the backdrop slot at `look/sky.jpg`); side-on games
keep the backdrop painting.

In the 3D view (`packages/sdk/src/three/view.ts`):

- the sky wraps round an even number of times (`panoramaRepeats`), so mirrored copies meet without
  a seam;
- its horizon follows the camera's eye height, and its bottom row stretches down, so looking past
  the land's edge never finds an empty gap;
- the light takes the world's colors: the sky light from the top of the sky picture, the bounce
  from the ground picture (half way).

The 11 ready worlds got skies too (`pnpm world-looks --sky`, `ready-world-skies.jpg`: forest,
snow, jungle, space, town, reef). A first prompt that named examples ("floating islands, a
rainbow") put floating islands in every world; the prompt now adds nothing the picture lacks.

## Measured (picture match on the candy island, three judge runs each)

| Version                               | Layout | Things | Style | Colors | Overall |
| ------------------------------------- | ------ | ------ | ----- | ------ | ------- |
| Before (no sky panorama)              | 5.7    | 6      | 6.7   | 7.3    | 6.7     |
| With the sky                          | 5.3    | 6      | 6.3   | 7.3    | 6.3     |
| With the sky and a lower camera (26°) | 4      | 6      | 6     | 7      | 6.0     |

A cleaner A/B afterwards (the same build and walk, only the sky picture swapped, six judge runs
each): old backdrop 5.0 / 6.0 / 6.0 / 7.0 / **6.0**, new sky 5.3 / 6.2 / 6.0 / 6.3 / **6.2**: a tie (the
first table compared frames from different walks with three runs each). Colors dip slightly
(7.0 → 6.3), possibly from tinting the light with the sky's colors.

The sky is within the judge's noise (about a point between runs): it puts the picture's rainbow and
far islands in the world, but it is not what holds the match back. A lower camera, looking across
the land to the sky, was tried (`lower-camera-tried.jpg`) and dropped: near things hid the land's
shape and layout scored worse. The judge's remaining complaints are the land itself: a small round
island, the waterfalls, bridge and winding path of the picture missing.
