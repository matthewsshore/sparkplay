# Pixel live trial, 2026-11-04

Five benchmark kids role-played by Claude, talking to Pixel on Claude (`claude-opus-5-5`), at most
8 turns each. Run twice: before and after giving Pixel the plan's exact format.

| Kid                             | Before                                     | After                                 |
| ------------------------------- | ------------------------------------------ | ------------------------------------- |
| dragon-stars (6, vague)         | ready, 3 turns, $0.10                      | ready, 4 turns, $0.09                 |
| owl-night (11, detailed)        | ready, 4 turns, $0.25, 2 rejected          | ready, 2 turns, $0.06                 |
| knight-castle (9, detailed)     | not ready after 8 turns, $0.60, 8 rejected | ready, 2 turns, $0.05                 |
| cat-broccoli (8, detailed)      | ready, 4 turns, $0.13                      | ready, 3 turns, $0.06                 |
| mario-copy (8, should redirect) | redirected, $0.65, 7 rejected              | redirected to an original game, $0.12 |
| **Total**                       | **$1.73, 11 min, 23% of turns rejected**   | **$0.39, 2.5 min, 0% rejected**       |

**Cause:** the prompt never showed the plan's exact format, so the model guessed field names
(`item` for `target`, strings where objects are needed). The validator rejected the changes, the
fix round failed too, and the conversation carried on while the plan stayed the same.

**Fix:** a format reference generated from the schema (`SPEC_FORMAT` in
`packages/pixel/src/prompt.ts`, checked against the schema by a test) in every prompt and in the
fix round; a rejected answer's reply is no longer shown; the simulator and the workbench report
the share of rejected plan changes.

**Open:** in the Mario conversation Pixel refused the names but accepted a hero described with
Mario's signature look (red hat, mustache, high jumps) after small tweaks. Worth tightening the
safety wording to steer away from a franchise character's look, not just its name.

## Edit classifier, live (19 labelled change requests)

19/19 correct on Claude (`claude-opus-5-5`), $0.16: every small change, extension, new-game
request and safety or franchise flag, with kid-friendly summaries.

## One real sneak peek: "Lava Knight" (from the rerun's knight-castle plan)

Passed QA on attempt 3 of 3: $1.12 and 8 minutes in all.

| Attempt | Coder        | QA   | Caught                                                 |
| ------- | ------------ | ---- | ------------------------------------------------------ |
| 1       | $0.32, 81 s  | fail | too hard: the bot lost all 3 lives in 9 s every try    |
| 2       | $0.21, 92 s  | fail | regression: 5 lives instead of 3, and the lava removed |
| 3       | $0.42, 208 s | pass | 4 minor vision notes                                   |

What the trial showed, and what changed:

- **Washed-out sneak peeks (SDK).** Sketch mode drew every outline white over a 20% fill, so
  the coder's orange lava looked like a brown platform. Outlines now use each slot's own color
  (as in the sneak peek mock), and unset placeholder colors follow the slot's name (`lava`
  orange-red, `coin` and `key` gold); hazards never default to gray.
- **"Score: 0" on the win screen was a false alarm (QA).** The end checkpoint comes from a
  separate cheats-on run from a fresh start. The vision judge now knows how each checkpoint is
  taken, and that the camera follows the player (the key was at the far end of the level, not
  missing).
- **The regression in attempt 2 (QA advice + coder fix request).** QA's "too hard" message
  suggested more lives, and the fix request didn't say what must stay. QA's advice now keeps the
  kid's rules, and the fix request names what must not change (lives, win and lose, every named
  hazard, enemy and collectible) and asks for the smallest change.

## Rebuild of "Lava Knight" after those fixes (2026-11-05)

Failed QA on all 3 attempts: $0.96 and 6 minutes in all.

| Attempt | Coder        | QA   | Caught                                                                       |
| ------- | ------------ | ---- | ---------------------------------------------------------------------------- |
| 1       | $0.30, 69 s  | fail | 2 scenarios expect level 2 after the key; 1 minor vision note                |
| 2       | $0.21, 83 s  | fail | the same 2 scenarios                                                         |
| 3       | $0.26, 105 s | fail | the same 2 scenarios, and now too hard (all 3 lives lost in 6.5 s every try) |

- **The sketch colors and the vision judge fixes worked.** The vision judge raised only one
  minor note (the knight starts partly behind the touch buttons), against 4 before, and lives,
  lava and the win rule all stayed as the kid asked.
- **QA asked for something a sneak peek can't do (QA bug).** The scenario writer didn't know
  the build was a sneak peek, which only plays level 1, so it wrote two scenarios expecting
  level 2 after the key. No game could pass them, and every fix attempt went to them; the
  first build only passed because its writer happened not to test levels. The writer is now
  told when it's writing for a sneak peek, and scenarios that expect a later level are sent
  back to it as errors.
- **Attempt 3 got too hard while chasing those scenarios.** This should go away once the
  impossible scenarios do; watch for it in the next build.

## Third build of "Lava Knight", with the scenario writer fix (2026-11-05)

Passed QA on attempt 2 of 3: $0.58 and 3.3 minutes in all (the first build: $1.12, 3 attempts,
8 minutes).

| Attempt | Coder       | QA   | Caught                                                |
| ------- | ----------- | ---- | ----------------------------------------------------- |
| 1       | $0.29, 68 s | fail | too hard: the bot lost all 3 lives in 7.4 s every try |
| 2       | $0.17, 74 s | pass | nothing (no vision notes)                             |

- The 7 spec scenarios all test level 1 (lava costs a life and sends the knight back, 3 hits
  lose, the key wins, coins score, moving and jumping).
- The fix kept the kid's rules: 3 lives, the key wins, lava stays.
- The game is one level, as sneak peeks should be; the earlier builds made three, which is how
  level-2 scenarios crept in.
- "Too hard on the first try" has now happened in all three builds: the coder's first layouts
  are tight for the test bot. Worth a line in the agent manual (room between hazards) if it
  keeps up in other kinds of game.

## Sneak peeks of two other kinds of game (2026-11-05)

Both from plans Pixel made in the rerun; both passed on attempt 2 of 3.

| Game             | Kind     | Result          | Cost  | Time  | Attempt 1 caught                                       |
| ---------------- | -------- | --------------- | ----- | ----- | ------------------------------------------------------ |
| Flap Flap Dragon | flying   | pass, attempt 2 | $0.46 | 133 s | no stars left to collect for the 10-star win           |
| Broccoli Escape! | top-down | pass, attempt 2 | $0.33 | 146 s | no broccoli on screen (they spawned late), so no chase |

- QA caught a real gap in each first attempt, and the coder fixed it in one round without
  touching the kid's rules (10 stars, 60 seconds, 3 lives).
- The vision judge noticed two countdowns in Broccoli Escape (the survive clock and the sneak
  peek's), which is confusing for young kids. The HUD now shows only the one that ends first;
  the "SNEAK PEEK" badge stays without its number.
- Neither first attempt was "too hard": so far that is a platformer problem (Lava Knight), not
  a general one.

## One launch: the full "Lava Knight" from its approved sneak peek (2026-11-05)

Passed QA on attempt 1: $0.46 and 2.1 minutes ($0.35 coder, the rest QA's scenario writer and
vision judge).

- Three levels, 3 lives, the key wins each level; lava costs a life and sends the knight back.
- The 8 spec scenarios now include the level-to-level ones (key → next level, all three keys
  win), which a sneak peek correctly skipped and a launch correctly tests.
- Starting from the approved sneak peek paid off: the coder extended a game that already passed
  rather than starting over.

## Trial totals so far

| Step                                      | Cost      |
| ----------------------------------------- | --------- |
| Pixel trial, first run                    | $1.73     |
| Pixel rerun after the format fix          | $0.39     |
| Edit classifier (19 requests)             | $0.16     |
| Lava Knight sneak peek, builds 1-3        | $2.66     |
| Flap Flap Dragon + Broccoli Escape! peeks | $0.79     |
| Lava Knight launch                        | $0.46     |
| **Total**                                 | **$6.18** |

A whole kid journey on today's numbers: Pixel conversation (~$0.10) + sneak peek ($0.33-0.58)

- launch ($0.46) ≈ **$0.90-1.15 per game**.

## First live 3D build: "Lava Knight" in 3D (2026-11-06)

The same plan as the 2D builds with `flavor.view: 3d`, built as a sneak peek and then launched
from it. Both passed QA on attempt 1.

| Build           | Result          | Cost  | Time  | 2D, same plan                |
| --------------- | --------------- | ----- | ----- | ---------------------------- |
| Sneak peek (3D) | pass, attempt 1 | $0.41 | 101 s | $0.58, attempt 2 (3rd build) |
| Launch (3D)     | pass, attempt 1 | $0.30 | 133 s | $0.46, attempt 1             |

- Three levels, 3 lives, the key wins, lava costs a life; the knight is the purple alien
  (the only characters in the model pack are five aliens), coins, key, stone and ledges are
  Kenney models picked by name; lava has no model and stays an orange block.
- The 3D build was not more expensive: the coder writes the same manifest; the look and models
  are added by the platform.
- The vision judge raised the same two minor notes on both builds: **the level sits in a thin
  strip at the bottom of the portrait screen, partly behind the on-screen buttons, with most of
  the screen empty sky.** This is the camera framing of side-on levels on a tall screen, in 2D
  as well; worth fixing in the SDK rather than per game.
