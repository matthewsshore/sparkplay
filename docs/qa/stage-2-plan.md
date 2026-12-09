# Stage 2 plan: QA stops guessing

The reliability plan's Stage 2 (`docs/RELIABILITY-PLAN.md`), planned 2026-12-08 from the Stage 1 evidence (`benchmark/FAILURES.md`). Waits for Matt's approval before any change.

## What the evidence says

Model-written scenarios (`scenarios/spec-N.json`, written by QA's scenario writer from the spec) caused most failures on the kids' real games, **and** they caught real bugs nothing else did:

| Model-written scenario failures we've sorted                                                                                                           | Count |
| ------------------------------------------------------------------------------------------------------------------------------------------------------ | ----- |
| False (QA's guess was wrong): restarts by itself after the last life (8 attempts), exact position equality, a small-map guess in an endless world      | 10    |
| Real bugs caught only by a scenario: the slime doesn't slow you, stomping a dog doesn't work, the unicorn wall, likely a touch that didn't cost a life | 4     |
| Unclear: level 2 read the moment a level was finished, a rocket stopped dead instead of slowing                                                        | 4     |

So simply making these scenarios advice would stop the false failures and let real bugs through. The order matters: first give QA plain-code checks for the same promises, then demote the guesses.

## The changes, in order

### 1. Promises in a fixed vocabulary (the Director writes them, code checks them): done 2026-12-09

The design already lists up to 6 promises as sentences (`PromiseSchema` in `packages/spec/src/game-design.ts`: "touching storm-cloud costs a life"). Give each promise a structured form beside its sentence, from a small fixed set the engine can test through the test API:

| Promise                                                         | Checked by                                                                            |
| --------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| `collect(thing) => score + n`                                   | teleport onto one, score rises by n within 1 s                                        |
| `touch(thing) => lives - 1`                                     | teleport onto one (not invincible, after any start grace), lives fall by 1 within 1 s |
| `touch(thing) => slowed` / `stopped` / `pushed`                 | speed or position against a run without the touch                                     |
| `stomp(thing) => removed`                                       | land on it from above, its count falls                                                |
| `follows(thing)`                                                | move the hero 600 px, the thing ends nearer the hero than it started                  |
| `win when count(thing) >= n` / `reach(thing)` / `finish levels` | the rule check that exists today                                                      |
| `lose when lives == 0`                                          | lose every life: the game shows game over (never expects a restart by itself)         |
| `level k+1 farther / harder`                                    | compare levels' layouts in the manifest (no play)                                     |

QA builds each check from the vocabulary, so a check can't guess wrong about how our games work (game over, Play again, start grace, the endless world), and every check gets a time window and position tolerance. The coder can't change promises; the Director writes them from the kid's words. A promise the vocabulary can't express stays a sentence and is checked by a model-written scenario, as advice (below).

As built: the structured form is an optional `check` on each promise, so old designs read as they are and the design version stays 1; `follows` moves the hero 300 px (or 70% of a chase range); `slowed` compares 0.2 s of movement on and off the thing; `pushed` compares the hero's path from on and beside the thing. Files: `packages/spec/src/game-design.ts` (the structured form), `packages/coder-agent/src/director.ts` (the Director's prompt asks for it), `packages/qa/src/scenarios/promises.ts` (new: promise to scenario steps, like `rule-check.ts`), `packages/qa/src/layers/play.ts` (run them, gating), docs for the Director and QA.

### 2. Model-written scenarios become advice: done 2026-12-09

Once step 1 is in, a failing `spec-N.json` is minor (logged, shown to the coder as a hint, never fails a build). The play layer already does this for win scenarios once the rule check wins; this widens it to all of them. Hand-written scenarios (reference games) stay gating. The report counts how often an advice scenario disagrees with the verdict, so we can see what they still catch.

### 3. Cheap guards from the evidence: done 2026-12-09 (the writer is also told where the hero starts)

- Position checks in any scenario compare within 2 px, never exactly.
- The scenario writer is told the scene's real size and that the hero starts in the middle of an endless world.
- `finishLevel` gets the same one-second window as other actions before the next level is checked.

### 4. Measure: done 2026-12-09 (`benchmark/REPORT-stage-2.md`: 14 of 15 built, 12 first try, $14.00; no flakiness)

Rerun `pnpm qa:flake` on the reference games and the server's games, and the looks benchmark (about $20); compare with `benchmark/BASELINE.md` in `benchmark/HISTORY.md`.

## Risks and how they're covered

- **Real bugs slipping through** while promises are new: step 2 only lands after step 1, and the replay of the 4 real bugs above must still fail (where their code is kept: the unicorn game and the benchmark games in `games/generated/.builds`).
- **Mutation testing:** must stay 36 of 36. Mutations use the reference games' hand-written scenarios, which keep gating, so the score won't show what model-written scenarios catch; the replays above do.
- **Old designs** without structured promises: QA falls back to today's behavior for them.
- **The Director writes a wrong promise** (asks for something the kid didn't say): promises come from the kid's words; the Pixel and Director prompts already carry the kid's rules. A wrong promise fails loudly with its sentence, so it's easy to see in `/admin`.

## Not in this step

Rules per game kind (the hero never falls through the ground, input moves the hero, score only goes up), the comparison runs (no dangers: the bot wins), the required win rule and platformer reach checks: the next Stage 2 steps, planned after this one is measured.
