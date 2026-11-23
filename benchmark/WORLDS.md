# Worlds extensibility test, 2026-11-23

Can one world format and one world designer make worlds like Tyler's Hometown Pals for any kid's idea? Each world below is designed with only `docs/worlds/world-designer.md` into the format (`packages/spec/src/world.ts`); `hometown` is Tyler's own world written in it. The check (`pnpm worlds:check`) validates each one and looks up every thing it names: a generated model made for it (`assets/generated/models`, from `pnpm tripo` and `pnpm shrink`), else the model library, as the builder does for games. Until the Director can run it (it needs API credit), the kids' worlds were written by hand from that page alone.

## Fits the format

- **Hometown Pals** (`hometown`): fits
- **Starlight Station** (`alien-station`): fits
- **Candy Kingdom** (`candy-kingdom`): fits
- **Dino Island** (`dino-island`): fits
- **Shell Reef** (`mermaid-reef`): fits
- **Snowy Village** (`snowy-village`): fits

## Art the library has

Distinct things each world names, looked up in the library: **real** means a model of that very thing (a "tree" is a tree); a **stand-in** is the nearest model the catalog allows for games (a "chair" finds a crate, a "house" a brick block), which works in a platformer but not in a home you decorate. The parts columns count real models.

| World         | Real | Stand-in | Missing | player | coins | ground | places | portals | pets  | homes | furniture | activities |
| ------------- | ---- | -------- | ------- | ------ | ----- | ------ | ------ | ------- | ----- | ----- | --------- | ---------- |
| hometown      | 43%  | 21%      | 36%     | 0/1    | 0/2   | 1/1    | 16/33  | 0/1     | 9/15  | 3/7   | 6/20      | 1/2        |
| alien-station | 51%  | 21%      | 28%     | 1/1    | 2/2   | 2/3    | 17/30  | 0/2     | 6/9   | 1/4   | 8/20      | 1/2        |
| candy-kingdom | 40%  | 15%      | 45%     | 0/1    | 0/2   | 1/2    | 9/25   | 2/2     | 7/10  | 2/5   | 6/20      | 0/2        |
| dino-island   | 48%  | 8%       | 44%     | 0/1    | 0/2   | 2/2    | 15/29  | 2/2     | 5/11  | 2/5   | 11/19     | 0/3        |
| mermaid-reef  | 98%  | 0%       | 2%      | 1/1    | 2/2   | 0/1    | 24/24  | 1/1     | 12/12 | 5/5   | 19/19     | 3/3        |
| snowy-village | 37%  | 13%      | 50%     | 0/1    | 1/2   | 1/2    | 10/25  | 0/2     | 8/12  | 1/5   | 5/19      | 1/2        |

## What each world has no real model for

- **hometown**: kid, acorn, golden acorn, fountain, shop stall, house, signpost, mountain, floating island, magic lamp, pillar, mushroom house, well, vegetable, pond, water lily, castle, stall, cloud, arch, glowing portal, bird, raccoon, bear, magic cub, polar bear, pegasus, cottage, tree house, tent, bed, bunk bed, pet bed, armchair, desk, fridge, stove, sink, bathtub, toilet, arcade machine, piano, toy box, lamp
- **alien-station**: metal floor, lamp, big window, shop counter, alien egg, soft cushion, toy, rocket, glass dome, fountain, pond, crater, earth, telescope, teleporter pad, rocket pad, bird, bug, robot, space cabin, space bed, bunk bed, pod bed, bean bag, desk, glowing orb, star light, toy rocket, arcade machine, ring
- **candy-kingdom**: kid, candy, golden cupcake, lollipop, candy cane, gumdrop, cupcake, candy mountain, chocolate fountain, shop stall, bakery, cake, gingerbread house, rainbow, giant lollipop, river, marshmallow, cloud, castle, bear, pony, pegasus, cupcake house, bed, cloud bed, bunk bed, cushion, cake stand, oven, mixer, fridge, counter, lamp, lollipop lamp, star light, toy box, piano
- **dino-island**: ranger, fossil, amber, fern, volcano, ocean, tent, shop stall, hut, telescope, sand, mountain, river, nest, dinosaur egg, hot spring, steam, triceratops, stegosaurus, bird, pterodactyl, lizard, t-rex, tree house, rope ladder, bed, sleeping bag, log seat, stool, torch, dinosaur toy, drum, ring
- **mermaid-reef**: sand
- **snowy-village**: kid, snowflake, snowman, snowy mountain, lamp post, shop stall, log cabin, hill, sled, igloo, snowball, ice, icicle, frozen lake, fishing hole, bucket, aurora, telescope, ice arch, ski lift, seal, walrus, polar bear, leopard, chimney, lodge, bed, bunk bed, fur blanket, armchair, stool, desk, fireplace, stove, hot cocoa, lamp, candle, skis, toy box

## What the templates can't do

- **hometown**: Toadstool Hollow costs premium currency in Tyler's game; here it's coins, since worlds have one price per home.
- **candy-kingdom**: Running a bakery and making cupcakes: there is no cooking game yet. The bakery is a place in town, and Candy Rain and the Cupcake Hunt fill in.
- **dino-island**: Riding a triceratops: pets follow you but can't be ridden yet. Your baby triceratops walks with you instead.
- **snowy-village**: Sliding down the hill on a sled: there is no sledding yet. The Sled Race is a run through flags down the hill.
