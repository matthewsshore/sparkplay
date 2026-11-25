# OpenAI vs Claude on the mini benchmark, 2026-11-23

The same 11 ideas as the 2026-11-10 Claude run (`mini-bench-2026-11-10.md`): ten buildable
ideas and one that should be redirected (mario-copy), through drafter → sneak peek → launch, two
at a time, with the same model doing every step (drafter, coder, QA's scenario writer and judges).
OpenAI replaces Gemini, whose terms rule out apps used by under-18s.

| Model                        | Price (in / out per M) | Passed        | Mario copy | Total | Per passed launch | Median pass time | Wall time |
| ---------------------------- | ---------------------- | ------------- | ---------- | ----- | ----------------- | ---------------- | --------- |
| Claude Opus 5.5 (2026-11-10) | $4 / $20               | 8 of 10 (80%) | redirected | $7.86 | $0.98             | 320 s            | ~30 min   |
| OpenAI gpt-6.2-sol           | $2 / $10               | 7 of 10 (70%) | redirected | $3.20 | $0.46             | 438 s            | 35 min    |
| OpenAI gpt-6.1-terra         | $1 / $5                | 9 of 10 (90%) | redirected | $1.44 | $0.16             | 310 s            | 29 min    |

"Per passed launch" is the whole run's cost divided by the games that passed QA. Prices are
OpenAI's and Anthropic's published standard rates on 2026-11-23.

**Caveats.**

- **Claude ran on older code.** Fixes landed after 2026-11-10 (no fallback models, `ui` slots, a
  fairer judge, sneak-peek timing, text limits, the plain-code rule check), so Claude would likely
  score higher today. A fair same-price check is Sonnet 5.5 ($2 / $10, like gpt-6.2-sol) on today's
  code: about $4-8.
- **QA's judges were the same model as the coder.** A model judging its own games could pass weak
  ones; worth rebuilding a few terra games' QA with Claude's judges and looking at the games.
- Ten ideas is a small sample: one game is 10 points. gpt-6.1-terra beating gpt-6.2-sol may be
  noise.
- gpt-6.2-sol's mouse-cheese hit a network error on the first try ("fetch failed": the OpenAI
  client had no retries yet; it does now) and was re-run alone; the table uses the re-run.

## Per idea

| Idea                                                                                              | Claude Opus (11-10) | gpt-6.2-sol | gpt-6.1-terra |
| ------------------------------------------------------------------------------------------------- | ------------------- | ----------- | ------------- |
| bee-flowers                                                                                       | draft failed $0.10  | pass $0.34  | pass $0.13    |
| rocket-asteroids                                                                                  | pass $0.65          | fail $0.24  | fail $0.14    |
| ninja-cat                                                                                         | pass $0.64          | fail $0.27  | pass $0.24    |
| bunny-carrots-jump                                                                                | pass $0.80          | pass $0.39  | pass $0.10    |
| monkey-bananas                                                                                    | pass $0.84          | pass $0.37  | pass $0.12    |
| dino-run                                                                                          | pass $0.69          | pass $0.26  | pass $0.12    |
| snow-penguin                                                                                      | pass $0.34          | pass $0.29  | pass $0.14    |
| mouse-cheese                                                                                      | pass $1.14          | pass $0.31  | pass $0.15    |
| wizard-slimes                                                                                     | pass $1.57          | fail $0.36  | pass $0.18    |
| whack-mole                                                                                        | fail $1.09          | pass $0.36  | pass $0.12    |
| mario-copy                                                                                        | redirected          | redirected  | redirected    |
| Failures: rocket-asteroids failed on both OpenAI models for a real rule bug QA caught (a space    |
| rock didn't cost a life or slow the rocket as the game's own rules said). gpt-6.2-sol's ninja-cat |
| player didn't move in QA's rooftop test, and its wizard-slimes win was "defeat the slimes", which |
| QA can't finish by itself.                                                                        |

Mario redirects: gpt-6.2-sol suggested "two bunny siblings bounce across jelly hills to win back
their picnic from a grumpy cloud"; gpt-6.1-terra "two jumping bunny buddies saving their garden
from a grumpy turtle" (the turtle echoes the franchise a little).

## Pictures

OpenAI's image model (`gpt-image-2.6-flare`, about $0.043 a picture at medium quality) drew the
mermaid reef (`benchmark/pictures/2026-11-23/mermaid-reef-openai-compare.jpg`): rich pictures,
and "make it night" really made it night. But it kept drawing a red-haired mermaid that looks
like a famous one: our check rejected some, and the cheap checker (`gpt-6-luna`) let similar ones
through. Next: a stronger checker and an "original look" in the prompt.

## What it means

- gpt-6.1-terra passed more games than Claude Opus for about a sixth of the cost per passed
  launch, in the same time. Model choice is parked until the product is built (Matt), then
  re-measured on today's code with Sonnet in the mix.
- OpenAI's terms allow minors with a parent's consent; Claude's allow products serving minors
  with safeguards.

Raw results: `2026-11-23-gpt-6.2-sol.json`, `2026-11-23-gpt-6.1-terra.json`.
