# Reliability plan: make "ready" mean it works

Written 2026-12-08 by a research agent from the brief in `docs/research/build-and-qa-brief.md`, and agreed as the plan for this work. Read it with `CLAUDE.md` and `PLANNING.md`. Progress is tracked in `TASKS.md` ("Reliability plan").

## Why this plan exists

Builds are unreliable for three structural reasons, not because of the coding model:

1. **QA guesses.** A model writes test scenarios about a game another model wrote. Wrong guesses fail working games.
2. **There is no scoreboard.** We have never measured the pass rate, false-failure rate or flakiness on today's code.
3. **Too many unmeasured parts.** Each game kind, art service and custom script is a separate way to fail.

This plan fixes 1 and 2 first. The later stages wait until the owner has seen the Stage 1 numbers.

## Rules for this work

- Measure before changing behavior. Stage 1 changes no build or QA behavior.
- Never weaken a check to make a number look better. A check removed from the gate keeps running as advice, and its results are logged.
- Mutation testing must keep catching 36 of 36 after every change to QA.
- All rules in `CLAUDE.md` still hold: determinism, lockdown, child safety, no Google generative AI.
- No new outside services or paid tools without asking the owner first.
- Report honestly: a bad number or a task that didn't work is said plainly.
- Before each stage, read the code and write a short plan (files, risks). Stage 2 and Stage 3 changes wait for approval.

## Definitions

- **Pass rate:** the share of builds that pass QA on the full idea, without rescue.
- **Rescue rate:** the share of builds that needed simplifying or the template fallback.
- **False failure:** QA failed a game that a person (or a deterministic replay) shows is working.
- **Flaky:** the same built game, same files, gets different QA verdicts on different runs.
- **Escaped defect:** a game passed QA and was broken or poor for the kid.

## Stage 1: the scoreboard (first)

Goal: know the real numbers on today's code.

- `pnpm export-games`: the kids' real games off the server (specs, builds, QA reports), personal data stripped. Conversations stay out of the repo.
- `pnpm qa:flake`: the full QA 10 times on each exported build and each reference game, with no change in between; the verdict per run, layer and check. Model-written scenarios two ways: frozen from the first run, and written again each run. Report both.
- Every historical and new failure classified as a real bug, a false failure or a flaky check, with the check and the root cause in one line.
- `pnpm bench` on a fixed set of ideas (the 9 looks ideas plus the earlier 10, growing to 30) through the whole pipeline: pass or rescue, attempts, failure layer, looks score, time, cost per idea; a summary table and one row per run in `benchmark/HISTORY.md` with the commit.
- `benchmark/BASELINE.md`: today's pass rate, rescue rate, false-failure rate, flake rate per check, mean looks, time and cost, and the 5 checks that cause the most false or flaky failures.

Done when `BASELINE.md` exists and the owner has read it. Targets for later: no flakiness in code-only checks; under 2% false failures per game; pass and rescue rates tracked on every change.

## Stage 2: QA stops guessing

Goal: the pass or fail decision uses only what plain code can check.

- Rules that always hold, per game kind (plain code): the hero never falls through the ground or leaves the world; input changes the game within a time window; the win and the lose can both be reached (win with cheats); score, lives and level change only in allowed ways; nothing is drawn as a placeholder in a launch.
- Design promises: the Game Director's design lists machine-checkable promises in a small fixed vocabulary (`collect(star) => score +1`, `win when stars >= 50`, `touch(cloud) => lives -1`); QA checks each through the test API within a time window. The coder can't change them.
- Checks between two runs of the same game: the same seed and inputs give the same result; with no dangers the bot wins; with more lives it survives at least as long; with slower dangers it does no worse.
- Model-written scenarios become advice: they still run and are logged, but never fail a build; report how often they disagree with the gate.
- The win rule is a required manifest field, checked at Static.
- Platformer solvability at Static: jump reach from the physics settings, each level's path checked before any bot plays; report the first gap out of reach.
- Rerun Stage 1's flake run and benchmark; before and after in `benchmark/HISTORY.md`.

Done when false-failure and flake rates on the exported games have dropped against the baseline, mutation testing is still 36 of 36, and no escaped defect from the brief would now pass.

## Stage 3: test where kids play

- WebKit (Playwright) in Smoke and in the shipped check, at iPad and iPhone sizes (close to Safari, not identical).
- No frame-rate gate in the software renderer: logic tested headless; a drawing check only (it draws, it isn't black).
- Play signals from the SDK (nothing personal; only game and version): load failure and error type, time to first frame, median frame rate, time to first input, quit within 20 seconds, no progress for 60 seconds.
- An admin view of game versions with bad signals, and automatic rollback to the previous version when a new version's load failures spike.
- A proposal (not a purchase) for a small nightly run on real iPads, with its cost.

Done when a black-screen or "Load failed" game is caught by WebKit checks or flagged by the signals within its first few plays.

## Later (needs owner decisions)

- Start every build from a working reference game and apply the kid's ideas in small tested steps, keeping the last passing version.
- One source of truth for collisions: each collision shape from the drawn model, plus a QA overlap check; then consider moving all physics to Rapier's deterministic builds.
- A smaller core: perfect one or two game kinds; consider the hero as an animated cut-out of the picture instead of a made 3D model; asset packs for common objects; no art service may fail a build.
- Bots calibrated to kids: reaction delay and mistakes, so "too hard" means too hard for a child.
- Speed and cost: art started earlier, a warm cache, a smaller model for fixes.

## Reporting

After each stage, `benchmark/REPORT-stage-N.md`: what changed (a few lines), the numbers before and after in one table, what didn't work or is still unknown, and any decision the owner needs to make.
