# Looks, step 2: the set dresser, measured (2026-12-10)

Step 2 added a set dresser in plain code (`packages/coder-agent/src/set-dresser.ts`):

- **2c.** It dresses every 3D walk-around world with the place's own things.
- **2d.** It builds side-view backdrops from those same things.
- **2e.** When a working game scores below the bar, the looks attempt re-dresses it in code instead of asking the coder.

This report measures step 2 with the same settings as step 1: `pnpm bench:looks --director --maker ludo`, on the usual 15 ideas and the 15 fresh ones. The bar is still a mean looks score of **7**.

## Results

| Run                       | Ideas | Built | Mean looks | At 7+ | Cost   |
| ------------------------- | ----- | ----- | ---------- | ----- | ------ |
| Usual ideas, step 1       | 15    | 15    | 5.5        | 1     | $19.57 |
| Usual ideas, step 2       | 15    | 15    | **5.5**    | 0     | $11.46 |
| Fresh ideas, step 1       | 15    | 13    | 5.2        | 1     | $16.10 |
| Fresh ideas, step 2 (cut) | 7     | 6     | 5.8        | 1     | $5.32  |

- **The usual ideas did not move: 5.5, the same as step 1.**
  - 4 games went up by 1 (dino-run, knight-castle, mouse-cheese, unicorn-rainbow).
  - 4 went down by 1 (fox-flag, owl-night, rocket-asteroids, station-hamster).
  - The other 7 stayed the same.
  - The judge's own spread is about 0.5 a game (`LOOKS-STEADY.md`), so this is no change. Rocket-asteroids, step 1's only 7, came in at 6.
- **The fresh run stopped after 7 games.** The Claude key reached its usage limit, so 3 games errored and 8 never started.
  - On the 6 that built, the mean went from 5.0 in step 1 to 5.8: camel-desert 5 → 7, bee-garden 4 → 6, candy-bear 5 → 6, and three unchanged.
  - That gain comes from the walk-around dressing (2c), in the first build. It matches the free before/after in `TASKS.md` (camel-desert 5 → 7 both times).
  - Six games are too few to call. The partial gallery is in `looks/fresh/2026-12-10-director-ludo-7847/`. `LOOKS-FRESH.md` keeps step 1's full run.
- **A build cost less**: $11.46 for the usual set, against $19.57. The looks attempt makes no coder call when the dresser can take it.

## What the measurement found

1. **The re-dress broke 8 of its 16 games. Fixed.**
   - The dresser added a scenery model the notes named (a mushroom, a fence) to a side-view game's backdrop.
   - The writer only copied backdrop models when the game had a fixed backdrop. A game dressed from a ready world's picture has none, so the model was never copied, and the game hit a missing file (404).
   - QA failed the attempt, and the build kept the earlier version, so no kid got a broken game. But the attempt was wasted.
   - Fixed in `writer.ts`: scenery models are copied whenever the game has scenery. A new test in `backdrops.test.ts` fails without the fix.
   - Re-checked for free on the saved games (`pnpm coder --attempt`): 7 of the 8 failing attempts re-checked so far pass QA's code checks (a replay leaves out the vision judge).
2. **The words taken from the judge's notes were often junk. Narrowed.**
   - It took any word in a model's name, so it picked "red" (mushroom-red), "straight" (fence-straight), "low", "ground", "wall", "block", and "screen" (from "a third of the screen is blank").
   - It now takes only a scenery model's main word, never a color or the level's own structure, and only from what a note asks for (not the part after "so", "instead of", "rather than" or ", not").
   - On this run's notes, every word it now picks is a real thing (fence, plant, mushroom, brick, tower, log, rock, crate), but it also loses a few good ones (pine).
   - The general fix is for the looks judge to list the things to add as their own field, instead of the dresser reading sentences. That changes QA's judge, so it is a task.
3. **Re-dressing almost never changes the score.**
   - Of the 16 re-dressed games, 1 went up, 1 went down and 14 scored the same.
   - In walk-around games, more of the same things doesn't move the judge.
   - In side-view games, the re-dress changes nothing you can see, for the next reason.
4. **Side-view games set in a ready world show none of the dresser's work.** This is the main finding.
   - 8 of the 15 usual games are side views dressed from a ready world. The world's picture is drawn as the backdrop and the scenery rows do not show: dino-run's picture is the painted jungle behind a strip of bare grass with two bushes.
   - These games score 5-6. The notes and the picture-match judge say the same thing every time: "a flat painted backdrop behind plain blocks", with an empty lower half and nothing along the play lane.
   - What these games need is dressing in the play lane itself: the place's things beside and in front of the path. It also needs to work with the picture's backdrop.

## Where this leaves the bar

| What changed                           | Effect on the mean                      |
| -------------------------------------- | --------------------------------------- |
| 3D maker (step 1)                      | +0.4                                    |
| Walk-around dressing (2c)              | about +0.3 to +0.5 on walk-around games |
| Side-view backdrop (2d), re-dress (2e) | nothing measurable yet                  |

We are at 5.5. Every step so far has moved the score by tenths. Reaching 7 needs the side views (half of all games) dressed in the play lane, and walk-around worlds that look like the place, not only fuller. Those are the next tasks in `TASKS.md`.
