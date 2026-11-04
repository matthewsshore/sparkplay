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
