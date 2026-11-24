# A better land: wide and walkable (2026-11-24)

The judge's biggest complaint after steps 3-5 was the land: a small round island, its levels
joined by steep walls (Ludo's tiered cake island left the hero one small terrace). The diorama
prompt (`DIORAMA_PROMPT` in `packages/coder-agent/src/world-look.ts`) now asks for one broad
piece of land, wider than deep, the picture's landmarks kept where they belong (waterfalls,
bridges, winding paths, water, houses), mostly open ground, and gentle ramps, stairs or sloping
paths between its levels; only the outer edge drops away.

`dioramas-old-new.jpg`: the old prompt's drawing, then two drawings with the new one. Each was made
into a model with Ludo ("hero" quality, 15 credits, about 3 minutes).

## How much the hero can walk

The largest area joined by slopes it can climb, as a share of all the land (`walkableArea`).

| Land                        | Walkable | Heights (px) |
| --------------------------- | -------- | ------------ |
| Tripo, old prompt (round)   | 41%      | 460-1296     |
| Ludo, old prompt (tiered)   | 26%      | 256-1223     |
| Ludo, new prompt, try 1     | 47%      | 111-767      |
| **Ludo, new prompt, try 2** | **58%**  | 51-863       |

## How close to the picture (try 2 in the game: the sky, the Ludo robot; six judge runs)

| Land                                 | Layout  | Things | Style   | Colors  | Overall |
| ------------------------------------ | ------- | ------ | ------- | ------- | ------- |
| Round Tripo land (the clean sky A/B) | 5.3     | 6.2    | 6.0     | 6.3     | 6.2     |
| **New walkable land (Ludo)**         | **6.0** | 6.0    | **6.7** | **6.7** | **6.7** |

`walk.jpg`: the robot walks the winding path past the fountain, along the chocolate river to the
candy bridge and the cupcake house. The judge now names the path, the bridge, the river and the
terraces; it still misses the waterfalls and the rainbow. The land maker changed too (Ludo for
Tripo), so part of the gain may be Ludo's sharper model. 30 Ludo credits.
