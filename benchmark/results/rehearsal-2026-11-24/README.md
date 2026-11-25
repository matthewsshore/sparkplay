# Kid-test rehearsal, 2026-11-24

The built web app with everything real: Pixel and the Game Director on Claude, the real build loop,
OpenAI pictures (`SPARKPLAY_PICTURES=openai`), Tripo characters (`SPARKPLAY_CHARACTERS=tripo`). A
script played one 8-year-old, with ideas we've never built: a jumping game, "Collect stars", **Make
my own hero** ("a little robot with a big round head and rainbow antennas"), spinning saws, **Make
my own world** ("a floating island made of candy with lollipop trees and a chocolate river"), a
unicorn pet and "catch falling things".

**Result: it works end to end, with no page errors.** The kid's own robot, made from the picture
they picked, plays as the hero of the built game (`journey.jpg`, `playing.jpg`).

| Step                                                                   | Time from "Create a game" |
| ---------------------------------------------------------------------- | ------------------------- |
| Hero pictures ready (3 pictures)                                       | 38 s                      |
| World pictures ready (3, with the robot in them)                       | 91 s                      |
| Plan ready                                                             | 92 s                      |
| Game Director designed it (no questions this time)                     | 129 s                     |
| 3D character made in the background (Tripo, 95 credits)                | 169 s after picking       |
| Game live (build 9 m 35 s, 2 attempts: the second made it look better) | 705 s (≈ 12 min)          |

Cost of the game: build $1.51 (Claude), pictures about $0.26 (OpenAI, 6 pictures), Pixel's word
checks, the picture checks and the Director a few cents more, and 95 Tripo credits.

## What to fix before kids

1. **The built world doesn't look like the world picture.** The kid picks a candy island with
   lollipop trees and a chocolate river and gets plain brown ground, pine trees and a white ball.
   This is the biggest gap in the journey: the pictures promise more than the build delivers. At
   least: the closest backdrop, colors and collectible from the picture, and a few of its key
   things made as models (part 2c / Stage 4).
2. **The Game Director's game card shows the old placeholder thumbnail** (colored shapes) instead
   of the kid's world picture, which the plan card already shows.
3. **"Collect stars" stayed stars** in a made world: a made world has no ready collectible, so the
   world's own thing ("candy") should be picked from the kid's words or the picture.
