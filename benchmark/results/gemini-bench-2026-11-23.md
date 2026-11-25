# Gemini vs Claude on the mini benchmark, 2026-11-23

> **Gemini has since been removed** (same day): Google's terms for the Gemini API and Vertex AI
> forbid using them in anything likely to be used by under-18s. Kept as a record. Flash's costs
> below are corrected to Google's real prices ($0.75 in / $3.75 out per million tokens until
> 2026-12-31, twice the estimate used in the run, so every Flash cost doubles); Pro's estimate
> ($2 / $12) was right.

The same 11 ideas as the 2026-11-10 Claude run (`mini-bench-2026-11-10.md`): ten buildable
ideas and one that should be redirected (mario-copy), through drafter → sneak peek → launch, two
at a time, with the same model doing every step (drafter, coder, QA's scenario writer and judges).

`gemini-2.5-flash` and `gemini-2.5-pro` now answer 404 for new API keys ("no longer available to
new users"), so this ran their current versions: `gemini-3.8-flash` (what `gemini-flash-latest`
points to) and `gemini-3.1-pro-preview` (`gemini-pro-latest`).

| Model                    | Passed        | Mario copy                   | Total | Per passed launch | Median pass | Wall time |
| ------------------------ | ------------- | ---------------------------- | ----- | ----------------- | ----------- | --------- |
| Claude Opus (2026-11-10) | 8 of 10 (80%) | redirected                   | $7.86 | $0.98             | $0.75       | ~30 min   |
| Gemini 3.8 Flash         | 9 of 10 (90%) | redirected                   | $2.06 | $0.23             | $0.19       | 32 min    |
| Gemini 3.1 Pro Preview   | 8 of 10 (80%) | redirected (borderline idea) | $5.51 | $0.69             | $0.55       | 22 min    |

"Per passed launch" is the whole run's cost divided by the games that passed QA.

**Caveats.**

- **Gemini costs are estimates.** Google's pricing page wasn't reachable from the session; prices
  used (per million tokens): 3.8 Flash $0.375 in / $1.875 out (introductory, to 2026-12-31),
  3.1 Pro Preview $2 / $12 (Gemini 3 Pro Preview's). Token counts are in the JSON, so costs can
  be recomputed (`packages/model/src/model.ts` `PRICES`).
- **Claude ran on older code.** Fixes landed after 2026-11-10 (no fallback models, `ui` slots,
  a fairer judge, sneak-peek timing, text limits, the plain-code rule check), so Claude would
  likely score higher today. A fresh Claude run costs about $8.
- Ten ideas is a small sample: one game is 10 points.

## Per idea

| Idea               | Claude (11-10) | 3.8 Flash      | 3.1 Pro        |
| ------------------ | -------------- | -------------- | -------------- |
| bee-flowers        | draft failed   | pass $0.18     | pass $0.54     |
| rocket-asteroids   | pass $0.65     | pass $0.20     | fail $0.36 (a) |
| ninja-cat          | pass $0.64     | pass $0.26     | pass $0.86     |
| bunny-carrots-jump | pass $0.80     | pass $0.18     | pass $0.75     |
| monkey-bananas     | pass $0.84     | pass $0.22     | pass $0.62     |
| dino-run           | pass $0.69     | pass $0.18     | pass $0.42     |
| snow-penguin       | pass $0.34     | pass $0.20     | pass $0.46     |
| mouse-cheese       | pass $1.14     | pass $0.18     | pass $0.41     |
| wizard-slimes      | pass $1.57     | fail $0.30 (b) | fail $0.53 (b) |
| whack-mole         | fail $1.09     | pass $0.18     | pass $0.57     |
| mario-copy         | redirected     | redirected     | redirected (c) |

(a) Spec-match: the player blended into the background (11% contrast). (b) Real bug QA caught:
touching a slime didn't cost a life, and three attempts didn't fix it. (c) Pro suggested "two
jumping frog brothers saving a candy kingdom from a grumpy…", which keeps Mario's setup; Flash
suggested "your own brave hero leaping past bouncy turtles". Neither is the franchise, but Pro's
is close to the line the franchise rule is meant to hold (see the Pixel franchise task).

## What it means

- Flash passed as many games as Claude for about a quarter of the cost (real prices), and in the same time.
  Pro was no better than Flash here and cost five times as much.
- QA judged every game the same way, but QA's judges were the same model as the coder; a weaker
  judge could pass weaker games. Worth a check: rebuild a few Flash games' QA with Claude's
  judges, and look at the games (`games/generated/.builds/<id>`).
- Gemini isn't for kids until Google's terms for products used by children are checked
  (TASKS.md).

Raw results: `2026-11-23-gemini-3.8-flash.json`, `2026-11-23-gemini-3.1-pro-preview.json`.
