# Sparkplay: AI cost per game (measured 2026-11-05)

A summary for pricing. The figures come from a live trial on Claude (`claude-opus-5-5`, list price),
with every API call's tokens and cost recorded by the app. All amounts are US dollars.

## What a kid's game involves

1. **Chat with Pixel** (the AI game designer) until the game plan is ready.
2. **Sneak peek:** AI builds a one-level, minute-long version, and automated QA plays and checks it.
   The kid can ask for up to 3 per game.
3. **Launch:** AI builds the full game from the approved sneak peek; QA checks it again.
4. **Edits after launch** (optional, up to 5 per game): the kid asks for a change, AI classifies
   it, then patches the game and re-runs QA.

Every build runs a loop: the coder writes the game, QA tests it, and on failure the coder fixes it
(at most 3 attempts). Cost depends on how many attempts a build needs.

## Measured costs

| Step                             | Measured cost                           | Sample                         |
| -------------------------------- | --------------------------------------- | ------------------------------ |
| Pixel chat (to a ready plan)     | $0.05-0.12 per conversation, mean $0.07 | 5 simulated kids, 2-4 turns    |
| Sneak peek (passed)              | $0.33-0.58, mean $0.46                  | 3 builds, each 2 attempts      |
| Launch (passed)                  | $0.46                                   | 1 build, 1 attempt             |
| Edit request: classification     | $0.008 per request                      | 19 requests                    |
| Build that failed all 3 attempts | $0.96, produces nothing                 | 1 of 7 builds (bug, now fixed) |

Build time: 2-4 minutes per sneak peek or launch.

### Inside one build

| Part                    | Cost                 | Notes                                                          |
| ----------------------- | -------------------- | -------------------------------------------------------------- |
| Coder, first attempt    | $0.12-0.35           | Largest item: ~30K-token manual (cached) + 3K-9K output tokens |
| Coder, each fix attempt | $0.09-0.21           | Most builds needed 1 fix                                       |
| QA test writer          | $0.05-0.11 per build |                                                                |
| QA screenshot judge     | $0.03-0.06 per build |                                                                |
| QA browser runs         | no AI cost           | 15-25 s of headless Chromium per attempt                       |

Prices used (per million tokens, `claude-opus-5-5`): input $4, output $20, cache read $0.20,
cache write $5. Output tokens are 50-70% of the cost.

## Cost per game

| Journey                                             | AI cost     |
| --------------------------------------------------- | ----------- |
| Chat + 1 sneak peek + launch (measured)             | $0.85-1.15  |
| Same, budgeting longer real-kid chats ($0.15)       | about $1.10 |
| Each extra sneak peek                               | +$0.33-0.58 |
| Each edit after launch (**estimate, not measured**) | +$0.15-0.40 |

## Monthly cost per kid (scenarios)

Assumptions: chat $0.15, sneak peek $0.46, launch $0.46, edit $0.28 (estimated midpoint), plus a
15% buffer for failed or retried builds. Allowances in the app: 5 launches a month (parents can
grant +3 at a time), 3 sneak peeks per game, 5 edits per game.

| Kid     | Usage per month                             | AI cost |
| ------- | ------------------------------------------- | ------- |
| Light   | 1 game, 1 sneak peek, 2 edits               | ~$1.90  |
| Typical | 2 games, 1-2 sneak peeks each, 3 edits each | ~$4.90  |
| Maximum | 5 games, 3 sneak peeks each, 5 edits each   | ~$19.50 |

The maximum is the cap under default allowances; each extra launch a parent grants adds ~$1-3.

## Ways the cost should come down (not yet applied)

- **Warm cache at volume (about -$0.15 per build).** The coder's 30K-token manual costs $0.15 to
  load into the cache, which expires after 5 minutes of no use, but only $0.006 to reuse while warm. With
  builds starting more often than every 5 minutes it stays warm. Seen in the trial: a build that
  started right after another cost $0.12 for its first attempt instead of $0.22-0.35.
- **Fewer failed first attempts (about -$0.10-0.20 per platformer build).** Every platformer's first
  attempt was too hard for the test bot; better guidance for the coder should remove one attempt.
- **Cheaper model for QA's test writer and screenshot judge** (`claude-sonnet-5-5`, half the price):
  about -$0.05 per build, if quality holds.
- **Batch API (50% off)** applies only to work that can wait (benchmarks), not to kids' builds.

## Not included

- Hosting and compute (QA's browser runs, serving the games as static files).
- Payments, support, moderation staff.
- Voice input (provider not chosen yet).
- Art and music: games use pre-made, swappable asset packs, so there's no per-game art cost unless
  AI-generated art is added later.

## How sure these numbers are

- Small sample: 7 builds of 4 game ideas, only 1 launch, 5 simulated chats. A 50-idea benchmark
  (estimated $45-60) would firm this up.
- Edit builds and real kids' chat length are not measured yet.
- All on list prices for `claude-opus-5-5`; model prices change over time.
