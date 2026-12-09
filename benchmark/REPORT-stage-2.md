# Stage 2 measurement

Reliability plan, Stage 2 (`docs/RELIABILITY-PLAN.md`, `docs/qa/stage-2-plan.md`), measured 2026-12-09 on `claude/pensive-sagan-0nbgcu` and compared with the baseline (`BASELINE.md`, 2026-12-08).

What changed since the baseline:

- The ready-world matcher matches whole phrases and refuses a world whose light the setting contradicts (owl-night's "forest at night under a glowing moon" no longer gets the reef).
- The Game Director writes a structured check for each promise (collect, touch, stomp, follows, win, lose-all-lives, levels-harder), and QA runs them in plain code. A broken promise is a major failure.
- Tests QA's writer guesses from the spec (`spec-N.json`) are advice only: a failing one is a minor note, never a failed build.
- Position checks allow 2 px; finishing a level gets the same reaction time as other actions; the writer is told where the player starts and whether the ground is endless.
- Every attempt keeps its game code (`pnpm coder --attempt` rebuilds and re-checks one for free).

Sources: the looks benchmark with the Director (`LOOKS.md`, `looks/2026-12-09-director/`) and the flakiness run (`FLAKE.md`, `flake/2026-12-09/`).

## The numbers

| Measure                                        | Baseline (2026-12-08)              | Stage 2 (2026-12-09)                                     |
| ---------------------------------------------- | ---------------------------------- | -------------------------------------------------------- |
| Pass rate (full idea, no rescue)               | 10 of 15 (67%)                     | **14 of 15 (93%)**                                       |
| Passed on the first attempt                    | 7 of 15 (47%)                      | **12 of 15 (80%)**                                       |
| Rescue rate                                    | 5 of 15 would need one             | 1 of 15                                                  |
| False failures (QA wrong about a working game) | 2 of the 5 failed ideas            | 1 of 1 failed idea, **fixed after the run**              |
| Flakiness                                      | none (145 runs, 18 games)          | **none**: 90 runs, 18 games, the same verdict every time |
| Mean looks (0-10)                              | 5.1                                | 5.1 (the same 15 ideas)                                  |
| Attempts                                       | 39 for 15 ideas                    | 32 for 15 ideas                                          |
| Cost                                           | $18.73 ($1.25 an idea; $1.87/pass) | **$14.00** ($0.93 an idea; $1.00/pass)                   |

The model and the ideas are the same, and model runs vary, so one run is not proof. But every failure the baseline blamed on QA or on us is gone, and the cost fell with the wasted attempts.

The flakiness run covered 8 reference games, 5 local web builds and 5 server games, 5 runs each. Two old local builds (web-hiuasl, web-ooqt6u, from 2026-11-24) fail every run on the page lockdown tag they were built without, as in the baseline. web-eyfsnv, which failed every baseline run on a model-written test, now passes every run: that test is advice now.

## The one failure

**station-hamster** failed all 3 attempts on a new promise check, and QA was wrong. The Director wrote "the metal walls push Pip back" as a `pushed` check on a solid wall. QA tested it by putting the hero inside the wall, where nothing moves. Fixed (commit 08f681b): slowed, stopped and pushed on a solid thing are "couldn't try" (noted, not failed), and the Director's prompt says a wall that only blocks is none of these. Its third attempt, rebuilt with `pnpm coder --attempt`, passes QA. With this fix the run would have built 15 of 15.

## What the new checks caught (real bugs, fixed by the coder)

- **mouse-cheese**, attempt 1: QA's rule check found level 2 lost; fixed on attempt 2.
- **puppy-bones**, attempt 1: the promise "the pond stops the puppy" was broken; fixed on attempt 2.

## Advice notes in games that passed

Three written tests failed as advice. Each was checked by hand, and each was a guess, not a bug:

- **ghost-maze** "outrun a ghost": the same false test that failed the baseline twice. Now a note.
- **crab-beach** seagull test: waited 3 s for a seagull that comes later. With a 6 s wait it passes.
- **puppy-bones** "the controls move the puppy": pressed arrow keys in a drag-controls game.

## "Couldn't try" notes (follow-ups)

- **dragon-stars**: grumpy-bird and castle-tower didn't appear within 3 s (things that only appear later, or only in later levels). The check gives up instead of waiting or moving to that level.
- **station-hamster** and **mouse-cheese**: lose-all-lives gave "touching didn't cost one", so the check couldn't lose every life. Needs a look at why.

## What's next

- Promise checks for things that appear later or in later levels.
- The lose-all-lives "couldn't try" cases.
- Written tests still guess controls and timing; they no longer fail builds, but each costs a little writing and gives noisy advice.
- Looks are flat at 5.1 (5.8 on 2026-11-22 for the first 9): Stage 2 didn't aim at looks, and that drop is still open.
