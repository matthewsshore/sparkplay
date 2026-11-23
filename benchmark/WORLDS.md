# Worlds extensibility test, 2026-11-23

Can one world format and one world designer make worlds like Tyler's Hometown Pals for any kid's idea? Each world below is designed with only `docs/worlds/world-designer.md` into the format (`packages/spec/src/world.ts`); `hometown` is Tyler's own world written in it. The check (`pnpm worlds:check`) validates each one and looks up every thing it names in the model library, as the builder does for games. Until the Director can run it (it needs API credit), the kids' worlds were written by hand from that page alone.

## Fits the format

- **Hometown Pals** (`hometown`): fits
- **Starlight Station** (`alien-station`): fits
- **Candy Kingdom** (`candy-kingdom`): fits
- **Dino Island** (`dino-island`): fits
- **Shell Reef** (`mermaid-reef`): fits
- **Snowy Village** (`snowy-village`): fits

## Art the library has

Distinct things each world names, looked up in the library: **real** means a model of that very thing (a "tree" is a tree); a **stand-in** is the nearest model the catalog allows for games (a "chair" finds a crate, a "house" a brick block), which works in a platformer but not in a home you decorate. The parts columns count real models.

| World         | Real | Stand-in | Missing | player | coins | ground | places | portals | pets | homes | furniture | activities |
| ------------- | ---- | -------- | ------- | ------ | ----- | ------ | ------ | ------- | ---- | ----- | --------- | ---------- |
| hometown      | 36%  | 23%      | 40%     | 0/1    | 0/2   | 1/1    | 14/33  | 0/1     | 9/15 | 3/7   | 3/20      | 1/2        |
| alien-station | 43%  | 25%      | 33%     | 1/1    | 2/2   | 2/3    | 15/30  | 0/2     | 6/9  | 1/4   | 5/20      | 1/2        |
| candy-kingdom | 29%  | 16%      | 55%     | 0/1    | 0/2   | 1/2    | 8/25   | 2/2     | 4/10 | 2/5   | 3/20      | 0/2        |
| dino-island   | 33%  | 13%      | 54%     | 0/1    | 0/2   | 2/2    | 12/29  | 2/2     | 2/11 | 0/5   | 7/19      | 0/3        |
| mermaid-reef  | 22%  | 13%      | 65%     | 0/1    | 0/2   | 0/1    | 5/24   | 1/1     | 3/12 | 1/5   | 5/19      | 0/3        |
| snowy-village | 23%  | 18%      | 60%     | 0/1    | 0/2   | 1/2    | 6/25   | 0/2     | 6/12 | 1/5   | 1/19      | 1/2        |

## What each world has no real model for

- **hometown**: kid, acorn, golden acorn, fountain, bench, shop stall, house, signpost, mountain, floating island, crystal, magic lamp, pillar, mushroom house, well, vegetable, pond, water lily, castle, stall, cloud, arch, glowing portal, bird, raccoon, bear, magic cub, polar bear, pegasus, cottage, tree house, tent, bed, bunk bed, pet bed, sofa, armchair, desk, shelf, fridge, stove, sink, bathtub, toilet, arcade machine, piano, toy box, rug, lamp
- **alien-station**: metal floor, lamp, big window, bench, shop counter, alien egg, soft cushion, toy, rocket, crystal, glass dome, fountain, pond, crater, earth, telescope, teleporter pad, rocket pad, bird, bug, robot, space cabin, space bed, bunk bed, pod bed, sofa, bean bag, desk, shelf, glowing orb, star light, rug, toy rocket, arcade machine, ring
- **candy-kingdom**: kid, candy, golden cupcake, lollipop, candy cane, gumdrop, cupcake, candy mountain, chocolate fountain, bench, shop stall, bakery, cake, gingerbread house, rainbow, giant lollipop, river, marshmallow, cloud, castle, unicorn, bear, pony, dragon, pegasus, owl, cupcake house, bed, cloud bed, bunk bed, sofa, cushion, cake stand, shelf, oven, mixer, fridge, counter, lamp, lollipop lamp, star light, toy box, piano, rug
- **dino-island**: ranger, fossil, amber, fern, volcano, ocean, tent, shop stall, hut, lantern, telescope, sand, mountain, river, nest, dinosaur egg, crystal, hot spring, steam, cave, triceratops, stegosaurus, turtle, bird, dinosaur, long neck dinosaur, pterodactyl, lizard, t-rex, tree house, rope ladder, bed, hammock, sleeping bag, log seat, stool, shelf, torch, dinosaur toy, rug, drum, ring
- **mermaid-reef**: mermaid, shell, pearl, sand, coral, seaweed, starfish, big wave, giant shell, coral arch, bench, coral house, lantern, bubble, kelp, rock arch, shipwreck, cave, crystal, moon, moon pool, giant clam, seahorse, turtle, octopus, jellyfish, dolphin, otter, narwhal, whale, manta ray, shell bed, clam bed, hammock, rock seat, sofa, shelf, glowing jellyfish lamp, pearl lamp, bubble machine, rug, mirror
- **snowy-village**: kid, snowflake, ice crystal, snowman, snowy mountain, lamp post, shop stall, log cabin, hill, sled, igloo, snowball, ice, icicle, frozen lake, bench, fishing hole, bucket, ice cave, aurora, telescope, lantern, ice arch, ski lift, owl, seal, walrus, narwhal, polar bear, leopard, chimney, lodge, bed, bunk bed, fur blanket, armchair, sofa, stool, shelf, desk, fireplace, stove, hot cocoa, lamp, candle, skis, rug, toy box

## What the templates can't do

- **hometown**: Toadstool Hollow costs premium currency in Tyler's game; here it's coins, since worlds have one price per home.
- **candy-kingdom**: Running a bakery and making cupcakes: there is no cooking game yet. The bakery is a place in town, and Candy Rain and the Cupcake Hunt fill in.
- **dino-island**: Riding a triceratops: pets follow you but can't be ridden yet. Your baby triceratops walks with you instead.
- **snowy-village**: Sliding down the hill on a sled: there is no sledding yet. The Sled Race is a run through flags down the hill.
