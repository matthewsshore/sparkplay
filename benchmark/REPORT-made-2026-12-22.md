# Make anything, rerun, 2026-12-22

`pnpm bench:made --limit 5` on main at `a17b3b7`, started by Matt on his Mac: the same 5 ideas as the day before, now with the creature fix (PR 135) and flat pieces as sprites (PR 137). Report: `MADE.md`; pictures: `made/2026-12-22-2/` (the day before: `made/2026-12-22/`, named by UTC date).

## The answer

**Every piece came out, and nearly all look like what the kid asked for.** 13 of 13 3D pieces were made, up from 5, and all 3 flat pieces are real drawings in the game. It cost the same. One piece, the ketchup puddle, was made and paid for but the game doesn't draw it.

| Measure                              | 12-21 run | 12-22 rerun   |
| ------------------------------------ | --------- | ------------- |
| 3D pieces made                       | 5 of 13   | **13 of 13**  |
| Heroes and enemies made (3D)         | 0 of 7    | **7 of 7**    |
| Flat pieces drawn as sprites         | 1 of 3    | **3 of 3**    |
| Plain shapes in the frames (of 16)   | 7         | **1**         |
| Ludo credits (by the balance)        | 132       | 132           |
| OpenAI and Claude                    | $0.90     | $0.90         |
| Seconds per 3D piece, average (most) | 262 (458) | **211 (302)** |

One run of 5 ideas. Pictures are drawn fresh each time, so small differences between the runs are chance.

## How they look

- **Creatures: good.** The toaster, burnt toast, dust bunny, pickle in its race car, volcano snail and lava blob are all easy to recognize in the game, with faces and colors close to their pictures. The sock monster is the only one Ludo could rig; the other 6 move in code.
- **Flat sprites: good.** The sheep, thunder bee and raindrop gem are cleanly cut out in their own proportions, with no grey background left.
- **Weaker ones.** The lava cookie's swirl became a scribbled ball, no longer a cookie. The butter pat is paler and plainer than its picture. The lost sock is washed out by the glow behind things to collect.
- **Missing from the idea.** The toaster has no sword and the cloud sheep is an ordinary sheep. The benchmark's own description of the toaster leaves the sword out, so that one isn't the drawing's fault.

## How they move

Added the same day, for free: two small games built from this run's models, a hero, a danger that patrols and a pet that follows in each, 7 seconds of game time. The pets are borrowed from other ideas, since none of the 5 names one.

| Hero, danger, pet                                                                  | Clip                                                 | Frames                                                              |
| ---------------------------------------------------------------------------------- | ---------------------------------------------------- | ------------------------------------------------------------------- |
| toaster (hops), burnt toast (hops), volcano snail (slithers)                       | [clip](made/2026-12-22-2/toaster-knight-moving.webp) | <img src="made/2026-12-22-2/toaster-knight-moving.jpg" width="480"> |
| pickle in its car (hops), dust bunny (hops), sock monster (rigged: walks and runs) | [clip](made/2026-12-22-2/pickle-racer-moving.webp)   | <img src="made/2026-12-22-2/pickle-racer-moving.jpg" width="480">   |

All six move, face the way they go, and the pets keep up with the hero. Three things look off:

- **The pickle's car hops along** like a creature. Something with wheels should roll.
- **The burnt toast is flat**, so from the side it's a thin dark strip, and its back is plain black. A danger that patrols sideways shows its side most of the time.
- **The toaster's back is unfinished:** its red cape is mostly pale grey from behind, and behind is where the camera sits.

## What to fix

1. **A made puddle is thrown away.** Water, puddles and lava are drawn as flat patches in walk-around games (PR 136), so the model picker skips any slot whose name ends in one of those words (`flatPatch`, `packages/coder-agent/src/models.ts`), a made model too. The kid gets a plain orange disc after 4 credits and 3 minutes. Either don't make those pieces, or color the patch from the checked picture.
2. **The safety check isn't steady on the ketchup puddle.** It refused two drawings the day before as looking like blood and passed one this time, and this one is also a plain red splat with nothing that says ketchup. It should be refused, or drawn so it can't be mistaken.
3. **Speed.** Every piece now fits the 6 minutes a build gives it, but the slowest took 5.
