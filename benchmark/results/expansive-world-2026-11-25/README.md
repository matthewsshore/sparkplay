# An expansive world (2026-11-25)

After the first adult test (Matt: "in just a couple seconds I had gone around the whole world. It
needs to be really expansive, almost never ending").

The desert oasis world, built the new way (`expanse` and `withGround` in
`packages/coder-agent/src/ground-layout.ts`):

- **A bigger land:** the kid's land is twice as wide as before, 3,200 world pixels (about 50
  heroes).
- **A much bigger scene:** the land sits in the middle of a scene four lands across, 12,800 by
  11,000 world pixels.
- **Hills all around:** gentle ground (`ground.around`) rises to meet the land's rim, so the hero
  walks off the land into it, and climbs into tall hills at the world's border.
- **Spread out:** the game's pieces spread over a wide play area around the land.
- **Scattered scenery:** the world's things are drawn as a field over the hills
  (`around.scatter`): the kinds its picture showed that the model packs have (houses, towers,
  barrels, crates, fences, rocks, bushes), drawn in batches so only the parts in view cost anything.

`walk.jpg` shows four moments:

1. the start on the land;
2. walking off it among barrels and crates;
3. out on the hills;
4. at the world's border hills, with houses and towers far off.

**It passes full QA** (static, smoke at 3 fps in QA's software renderer, play, fairness and spec
match), and the game is 279 KB, under the 300 KB limit.

**Not yet:**

- **Truly endless:** ground made as you walk, or a world that wraps around.
- **"More appearing ahead":** things to find that keep coming near the hero.
- **Better matches for scattered kinds:** a palm tree got the packs' pine tree.
- **Sizes:** some pack models stand a bit large.
- **A frame-rate check on a real tablet.**
