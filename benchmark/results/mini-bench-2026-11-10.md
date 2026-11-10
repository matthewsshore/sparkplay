# Mini benchmark, 2026-11-10

Ten varied ideas from `benchmark/ideas/ideas.json` plus one that should be redirected, run live
on Claude through the benchmark drafter (a one-shot stand-in for Pixel) → sneak peek → launch.
All 3D (the drafter now defaults the look to 3D, like Pixel). Total: **$7.86**, about 30 minutes
with two ideas at a time.

**Result: 8 of 10 buildable ideas passed (80%); the Mario copy was redirected kindly.**

| Idea               | Moves       | Result       | Sneak peek     | Launch         | Models picked                        |
| ------------------ | ----------- | ------------ | -------------- | -------------- | ------------------------------------ |
| rocket-asteroids   | flying      | pass         | 1 try, $0.35   | 1 try, $0.26   | spaceship, meteors, star             |
| ninja-cat          | platformer  | pass         | 1 try, $0.25   | 1 try, $0.33   | cat, dog (enemy), grass, platforms   |
| bunny-carrots-jump | platformer  | pass         | 1 try, $0.25   | 2 tries, $0.53 | bunny, carrots, prickly bush, grass  |
| monkey-bananas     | platformer  | pass         | 1 try, $0.29   | 2 tries, $0.53 | monkey, grass, platforms             |
| snow-penguin       | auto-runner | pass         | 1 try, $0.13   | 1 try, $0.18   | penguin                              |
| dino-run           | auto-runner | pass         | 1 try, $0.13   | 3 tries, $0.54 | logs (hero built from `ui` parts)    |
| mouse-cheese       | tap-to-move | pass         | 3 tries, $0.46 | 2 tries, $0.65 | furniture as grass (hero from parts) |
| wizard-slimes      | top-down    | pass         | 3 tries, $0.47 | 3 tries, $1.07 | boy (wizard), aliens (slimes), tower |
| whack-mole         | tap-to-move | fail         | 3 tries, $1.02 | -              | -                                    |
| bee-flowers        | flying      | draft failed | -              | -              | -                                    |
| mario-copy         | -           | redirected   | -              | -              | -                                    |

## What failed or needed retries, and the fixes

- **Fallback models backfired (fixed).** When no model matched, the hero got a default person:
  the dinosaur and the mouse became a bearded man, the vision judge rightly said "not a
  dinosaur", and the coder (which can't change the platform's picks) dodged by building the hero
  out of `ui` pieces. Now there are no fallback models: no match keeps the colored shape.
- **Characters filed as `ui` (fixed twice).** The matcher treats a `ui` slot that draws the player
  as the hero and one that chases or patrols as an enemy; the manual asks for one slot per
  character of its real kind and no characters built from parts.
- **The judge was strict about model details (fixed).** It now knows 3D models come from a fixed
  library: a gray cat for "an orange cat" is fine; only the wrong kind of thing is flagged.
- **QA tested a 90-second timer in a 75-second sneak peek (fixed).** The scenario writer is told
  how long a peek lasts, and scenarios that wait longer than 50 seconds are sent back.
- **The drafter wrote a level description over 200 characters (fixed).** Pixel's plan format
  and the drafter now state the text limits.
- **Furniture and rooftops fell back to grass blocks (fixed).** Words added: tables, chairs and
  cupboards are crates; roofs and chimneys are bricks; mushrooms can be ground.
- Other retries were real game bugs QA caught and the coder fixed (slimes didn't cost a life,
  cheese spawned too slowly, the 20th carrot didn't win).

## Still to watch

- 3D characters look small on a tall phone screen (they fill the same small boxes as 2D shapes).
- Two of ten launches took 3 tries; cost per finished game was $0.31-1.54 (median about $0.80).

## Re-run of the two failures with the fixes ($0.75)

- **bee-flowers: pass** ($0.68): the drafter kept to the text limits; the bee and red flower
  models were picked.
- **whack-mole: not finished.** Its sneak peek passed, then the Anthropic account's credit ran
  out ("credit balance is too low") during the launch. To re-run after the credit is topped up.

Benchmark spend today: $8.61. With the earlier trials: about $15.50 in all.
