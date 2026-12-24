# The picture's land around walk-around games (2026-12-24)

Roadmap D2 part 1, free and in code only. The 2026-12-21 looks run scored walk-around games 4.8 and picture match 2.4 of 10. Every walk-around game it matched to a picture was a flat floor (three of the four in a dark walled box) with nothing the picture shows.

![Each world's picture, the game before, the game after](before-after.jpg)

The same game (pup-park-3d on a flat floor) in the ten ready worlds that have a picture's land, before and after: `pnpm look-gallery --worlds --plain` and `pnpm look-gallery --worlds`.

## What was fixed

1. **The land.** The dark walls are gone. Each side of the play area has the picture's land: cliffs, hills, a river with a far bank, the sea, or a drop to the clouds, with a waterfall and a winding path where the picture has them. The floor is the picture's grass with the ground's picture as the path, instead of paving everywhere.
2. **The picture's things in their places.** Palms, pines, rocks, flowers, fences and towers from the model packs stand on the sides where the picture has them, the landmark at the end of the path. Each ready world's plan was read from its picture by hand (`layout` in `assets/looks/index.json`).
3. **The camera and haze.** Behind the hero the camera sits at 25 degrees (was 38) and looks 2.5 times further ahead, so the sky and far land are in view. The haze starts further out.

It is drawing only: the rules, the play area and collisions don't change. It applies to 3D walk-around games on a flat floor. Games on a made land, a shaped ground or a theme's room are as before. Found on the way: editing a game, or rescuing it with a template, dropped a ready world's look altogether; both keep it now.

## Checks

- Full QA passes, all five layers, on bunny-garden-dash in 3D in the beach and snow worlds, and in the castle seen from above.
- Color distance from the picture (0 is the same, 1 is nothing in common): 0.70 before, 0.59 after at the start; 0.76 before, 0.60 after walking ahead. This only compares colors in three bands of the frame. It is **not** the picture-match score.

**The picture-match score has not been measured**: the judge is a paid call. How much of the 2.4 this moves is unknown until then.

## Gaps left for the paid picture-match run

Biggest first, by eye:

1. **Landmarks.** The model packs have no lighthouse, cottage, windmill, well, tent, dock or boat, and the castle is a group of plain towers. The generated cave, rock arch, shipwreck and lantern models are blobs that don't read as what they are, so they were left out. These need making (3D maker credits).
2. **A kid's own world without a land model** gets open hills in its ground's picture and no things: nothing reads where things stand in the picture yet. The picture reader (`readWorldLook`) could answer with the same plan; that prompt needs a paid test.
3. **Detail.** The packs are flat-colored low-poly; the pictures are lush and painted. Bushes, coral and rocks show it most.
4. **Bridges, and water inside the play area.** Rivers stay outside it, since crossing one would change the rules.
5. **The space station** keeps its theme's room and has no plan.
6. **Phone speed** wasn't measured. The land adds a few meshes and up to about 60 copies of light models.

To measure: `pnpm bench:looks --director --only crab-beach,fish-ocean,ghost-maze` (the three walk-around games this changes; 2, 2 and 1 on 2026-12-21; about $4 at that run's cost per game).
