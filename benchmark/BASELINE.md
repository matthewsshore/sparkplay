# Baseline: today's builder and QA

Reliability plan, Stage 1 (`docs/RELIABILITY-PLAN.md`), measured 2026-12-08 on main at the merge of PR 85. Stage 2 is measured against these numbers.

Sources: the looks benchmark with the Game Director (15 kid ideas as 3D launches, the way the app builds them; `LOOKS.md`, `looks/2026-12-08-director/`), the flakiness runs (`FLAKE.md`), and the kids' games on the server (`FAILURES.md`).

## The numbers

| Measure                                        | Today                                                       | Notes                                                                                                    |
| ---------------------------------------------- | ----------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Pass rate (full idea, no rescue)               | **10 of 15 (67%)**                                          | 2026-11-22: 5 of 9 (56%). The benchmark has no rescue, so the other 5 would have been rescued in the app |
| Passed on the first attempt                    | 7 of 15 (47%)                                               |                                                                                                          |
| Rescue rate                                    | 5 of 15 would need one (33%)                                | the server: 1 of 2 kids' launches was rescued                                                            |
| False failures (QA wrong about a working game) | **2 of the 5 failed ideas**                                 | both a model-written "outrun the chaser" test; see below                                                 |
| Flakiness                                      | **none**: 145 runs on 18 games, the same verdict every time | 8 reference games x 10, 5 web builds x 10, 5 server games x 3                                            |
| Mean looks (0-10)                              | 5.1 (the same 9 games: 5.0, was 5.8 on 2026-11-22)          | 1 of 15 at the bar of 7                                                                                  |
| Time per idea                                  | 7.5 min on average (3.7 to 15.5)                            |                                                                                                          |
| Cost                                           | $18.73 for 15 ($1.25 an idea; $1.87 per passed game)        |                                                                                                          |
| Attempts                                       | 39 for 15 ideas (2.6 each)                                  | most passing games' second attempt is the looks attempt                                                  |

## Why the 5 failed

| Idea          | Failed on (every attempt)                                                                                                                                                 | Kind                                                                                                                           | Root cause                                                                                                                                                                                                                                                                                   |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ghost-maze    | "ghosts are slower so Boo-Boo can outrun one": the hero didn't move, then lost a life                                                                                     | **False failure**                                                                                                              | The hero is faster (260 vs 180). The model-written test put the hero 200 px from a ghost, where a maze wall or the ghost itself (3D characters' boxes are 1.5x since 12-03) was in the way: a guess about the map                                                                            |
| mouse-cheese  | "the mouse can outrun a cat": the same                                                                                                                                    | **False failure**                                                                                                              | The same guess (hero 300, cat 100). Attempt 1 also had a real looks failure: a deck in the hills, not a kitchen                                                                                                                                                                              |
| knight-castle | QA's rule check (plain code): reaching the castle door on level 2 doesn't win; unwinnable even with cheats                                                                | **Real bug**                                                                                                                   | The coder's level 2 never wins (attempt 2 had no castle door at all)                                                                                                                                                                                                                         |
| owl-night     | The vision check: a bright underwater reef, not a forest at night                                                                                                         | **Real bug, ours**                                                                                                             | The ready-world matcher (`readyWorldLook`) matches single words: "a forest at night **under** a glowing moon" matched the reef's word "under". Also "candy **land**" gets the snow world and "**high** in the clouds" the sky world. The coder can't fix this, so all 3 attempts were wasted |
| fox-flag      | Attempts 1-2: "falling into a gap puts the fox back at the start" (it came back at x 2000), "a fruit adds 1" (got 2), too hard for the bot; attempt 3: a TypeScript error | **Real bug** at the end (the last fix broke the code); the earlier failures were partly guesses (two fruits picked up at once) |                                                                                                                                                                                                                                                                                              |

Failures fixed along the way in games that passed: dino-run's nest was invisible and then missing (real), dragon-stars had 20 stars where the design said at most 8 (real), snow-penguin's "a fish adds 1" got 3 (a guess: fish placed together).

## The five checks that cause the most false or wasted failures

1. **Model-written tests that guess the map or positions**: "outrun the chaser" (6 attempts in this run), "a fish/fruit adds exactly 1" when things sit together (2), exact positions and small-map guesses (earlier builds).
2. **Model-written tests that guess how our games work**: "restarts at level 1 by itself" (8 of the server's 10 failed attempts; fixed 12-03).
3. **The ready-world matcher**: a wrong world the coder can't change, and the vision check fails every attempt (owl-night, 3 attempts).
4. **Fix attempts that break the code**: fox-flag's last attempt (a TypeScript error); Static catches it, but the attempt is spent.
5. **"Level 2 right after finishing level 1"** read at once (3 server attempts; unclear).

## What this says

- QA is steady, so every number above is a property of the builder and the tests, not of chance.
- If the 2 false failures had passed, 12 of 15 (80%) would have built. The real bugs were 3: an unwinnable level, a broken last fix, and our own world matcher.
- The biggest single lever is still model-written tests guessing (Stage 2), then two platform bugs that are cheap to fix: the world matcher, and a fix attempt that breaks the code (keep the last attempt that built).
- Looks dropped from 5.8 to 5.0 on the same games since 2026-11-22; worth a look separately. Found 2026-12-17: `LOOKS-DROP.md`.
