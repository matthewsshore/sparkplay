# Rehearsal: an explore game with a made hero and a made world (2026-11-24)

The built web app with everything real (Pixel, Game Director and builder on Claude, OpenAI
pictures, Tripo models), played by an 8-year-old test kid:

- Walk around and explore, seen from behind the hero; collect 10 stars
- **Make my own** hero: "a little robot with a big round head and rainbow antennas"
- Buzzy bees and a speed boost
- **Make my own** world: "a floating island made of candy with lollipop trees and a chocolate river"
- A unicorn pet, "Catch falling things"

Then the built game was opened on a landscape tablet screen (1180 x 820) and the hero was walked
around with the arrow keys, with a screenshot after each move.

The world's things came from a copy of the shared library left by the earlier candy-world test
(lollipop tree, chocolate river, candy castle), so the library reuse ran for real.

## Time and cost

| Step                                  | At                                           |
| ------------------------------------- | -------------------------------------------- |
| Hero pictures (3)                     | 36 s                                         |
| World pictures (3, the robot in each) | 83 s                                         |
| Plan ready                            | 87 s                                         |
| Director's game card                  | 129 s                                        |
| Game live                             | 695 s (build: 9 min 25 s, 2 attempts, $1.33) |

Tripo: 155 credits: 95 for the hero (145 s) and 60 for two new things (cupcake house, candy cane
arch); the lollipop tree came from the library. OpenAI: about 12 pictures. No page errors.

## What the kid saw

`1-` to `3-`: the pictures and the plan look right. The world pictures are lovely and have the kid's
robot in them.

`4-game-card-before.jpg`: the Director's card showed placeholder shapes, not the kid's world.

`5-playing-before.jpg`, `6-explore-walk-before.jpg`: the game had the candy ground, lollipop trees,
the cupcake house and the robot, but:

1. **The candies were candy cane arches.** The made "candy cane arch" was matched to every slot
   with "candy" in its name (the candies, rock candy, candy flowers). One shared word picked it.
2. **The unicorn pet was a white ball.** Pixel's pet card shows a generated 3D unicorn
   (`assets/generated/models`), but the builder only searched the Kenney packs.
3. **No chocolate river, mushrooms or gumdrop bushes.** In a walk-around game every terrain slot
   without a made model was covered with the floor's picture, so they melted into the floor.
4. **A dark void past the walls.** With a picture for the sky the game added the sky ring but no
   ground between the walls and it, so the camera looked down into an empty, dark gap.

## Fixed (same day)

1. A made thing (free words from the look reader) only fills a slot that names the thing itself
   (the same last word) or shares two of its words (`madeModelFits`).
2. The builder searches the generated models after the kid's own (`generatedModels`).
3. Things earlier worlds made (the shared library) go to every build, matched only where a slot
   names all their words (`worldLibraryModels`): the chocolate river came back from the library.
4. Walk-around terrain keeps its models or shapes; only side-on platforms are covered with the
   ground (`attachWorldLook`).
5. Ground goes on past the walls out to the sky ring, in the floor's picture, and the haze is the
   color along the bottom of the sky picture (`bottomColor`).
6. The Director's game card shows the kid's world picture, as the plan card does.

`7-after-fixes.jpg`, `8-explore-walk-after.jpg`: the same built game dressed again with the fixed
code: a real unicorn, the chocolate river, mushrooms and bushes, and ground to the horizon.

## Still open (TASKS.md)

- **Out of lives in 3 seconds.** A hit gives 1.5 s of safety but no knockback, so a kid who keeps
  holding toward a bee stays on it and loses a life every 1.5 s.
- **Portrait on a computer.** Games are portrait everywhere, so on a laptop or tablet held
  sideways an explore game is a narrow strip with black sides (`6-`, `8-`).
- **The candies are pink gem shapes.** No pack has candy; the world's own collectible isn't made
  as a model.
