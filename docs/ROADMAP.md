# ROADMAP.md: the long-running development plan

Status: **approved by Matt** (2026-12-16). The orchestrator merges pull requests under the rule below (Matt, 2026-12-16: "You can merge PRs").

This plan lets Claude work on Sparkplay for weeks at a time without Matt in the loop for every step. It covers everything we can build ourselves, in order, and says exactly where the work has to stop and wait for a person. `PLANNING.md` stays the source of truth for the product, `TASKS.md` for individual tasks, and `AGENTS.md` for the business agents. This file says what order the work happens in, who does it, and how it is checked.

---

## 1. How the work runs

### Roles

| Role                     | Who                                                                                         | Job                                                                                                                                                                 |
| ------------------------ | ------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Owners**               | Matt (product, growth, safety, money), Tyler (tech, production)                             | Approve gates (section 3), make product calls, run kid tests                                                                                                        |
| **Orchestrator**         | One Claude thread in the Sparkplay project ("Plan Sparkplay's full multiphase development") | Owns this plan. Starts work packages, reviews every check-in, keeps `TASKS.md` and this file current, stops work that goes off plan, sends the owners a short brief |
| **Workers**              | One Claude thread (or scheduled Claude Code session) per work package                       | Do one work package on its own branch, open a pull request, report to the orchestrator                                                                              |
| **Chief of staff agent** | `agents/chief-of-staff`                                                                     | Later: folds the orchestrator's brief into the weekly company brief (`AGENTS.md`)                                                                                   |

### Work packages

Every piece of work below is a **work package** with an id (for example `A3`). Each one has:

- **Goal and done-when:** a measurable end state (a test, a benchmark number, a report).
- **Cost:** free, or a model-spend cap in dollars or Tripo/Ludo credits. A worker never spends past its cap.
- **Gate:** none, or the owner decision it needs before it starts or before it merges (section 3).
- **Depends on:** packages that must be merged first.

At most **three workers run at once**, and never two on the same package or files (the orchestrator checks for overlap before starting one). Each worker follows `CLAUDE.md` (definition of done, one task at a time, `pnpm check` before every commit).

### Check-ins (workers to orchestrator)

Workers message the orchestrator thread at these moments, and only these:

1. **Start:** the plan for the package in a few lines, the files it expects to touch, its cost cap.
2. **Pull request opened:** the link, what changed, how it was tested, the numbers before and after if it has a metric.
3. **Blocked:** what is blocking, what was tried, what is needed (a key, credit, an owner call). The worker then stops; it does not work around a gate.
4. **Off plan:** the package turned out bigger, or the result contradicts this plan. The worker splits it in `TASKS.md`, finishes the first part, and asks.
5. **Done:** the package's done-when is met and the PR is merged (or waiting on an owner).

A worker that has been running for 24 hours with no check-in is checked by the orchestrator.

### One place for Matt's answers (Matt, 2026-12-17)

Matt answers only in the project chat. No worker asks Matt anything in its own thread, and no worker posts decision cards there. A worker sends every question to the orchestrator, which answers it when the plan already does, and otherwise puts it to Matt through the coordinator (a decision card or one short question, with a recommendation). The answer comes back to the worker through the orchestrator.

### Build for anything a kid asks (Matt, 2026-12-17)

Everything we build has to be extensible. Assume that whatever a kid asks for is not in the library and has to be made new with the 3D maker (Ludo or Tripo): heroes, friends, dangers, things to collect, places and land. So:

- The path that makes a new asset when a kid asks (draw it, check it for safety and lookalikes, make the model, rig and animate it if it moves, drop it into the game's asset slot) is the main path, and it must work for any idea. Ready-made models and the shared library are a shortcut and a fallback for when that path fails, never the plan.
- No package should depend on a fixed list of characters, things or places. A package that adds a fixed set (cards, models, looks) is a stand-in until the made path covers it, and has to say so.
- Measure with ideas we have no models for: benchmarks and looks runs use the 3D maker, not only library models. A fix that only helps the ready worlds doesn't count as done.
- Anything made for one kid (once it passes the checks) goes into the shared library so the next kid's request is faster and cheaper, and the library grows from demand.

### What the orchestrator does

- **On every check-in:** reviews the PR against the package's done-when and `CLAUDE.md`'s rules (determinism, lockdown, test API stripped, child safety, manual in sync, asset slots, secrets). Asks for changes, or approves the next step.
- **Daily (scheduled, 9 AM Pacific):** reads `main`, open PRs, CI, `benchmark/HISTORY.md` and spend so far; starts the next packages whose dependencies are done and whose gates are open; stops anything stuck.
- **Weekly (Mondays, before the chief of staff runs):** a brief to Matt in the project chat, under 200 words: what merged, the scoreboard (section 5), money spent, gates waiting on an owner, and what's next. This is the only routine message the owners get.
- **Immediately:** a red flag (section 4).

### Merging

On (Matt, 2026-12-16, gate `G0`). A worker's PR may be merged by the orchestrator when CI (`pnpm check` and `pnpm qa:reference`) passes, the orchestrator's review passes, and the package is marked **auto-merge** below. Every other PR waits for an owner. After any merge the orchestrator reminds the owners to run `deploy/update.sh` on the internal server and names any new settings.

Never auto-merged: Pixel's prompt or safety rules, anything a child sees that is new wording about safety or money, schema changes that break saved games, new dependencies, new paid providers, anything that sends data to a new outside service, and production releases.

---

## 2. Phases

The phases are in priority order. A later phase can start where it does not depend on an earlier one, but the orchestrator keeps at least two of the three worker slots on the lowest open phase.

### Phase A: ready for the first kid test (now)

The next milestone is Matt running one kid through the app on a MacBook (`pnpm kid-test`). Everything here makes that test go well.

| Id  | Package                                                                                                                                                                                                     | Done when                                                                                                           | Cost                                                     | Gate          | Merge |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- | ------------- | ----- |
| A1  | **Builds never freeze taps.** Move the build loop out of the web server into a build worker process (queued builds in the database, lower CPU priority), or at least QA's static check into a worker thread | `pnpm perf` shows no server freeze over 200 ms during a build; a test proves a tap answers while a build is checked | free                                                     | none          | auto  |
| A2  | **Journey taps answer at once:** pressed state on cards, next step worked out in the browser, saved in the background                                                                                       | Tap to next step under 100 ms in a browser test with a build running                                                | free                                                     | none          | auto  |
| A3  | **`pnpm kid-test` serves the production build** (`next build` + `next start`)                                                                                                                               | The kid-test command starts the built app; e2e passes against it                                                    | free                                                     | none          | auto  |
| A4  | **Knockback when hurt** (TASKS item 9): push the hero away from what hurt it, deterministic, manual updated                                                                                                 | Unit tests; a reference game shows it; QA replays and fairness unchanged; mutation still 36/36                      | free                                                     | none          | auto  |
| A5  | **Ignore a message sent twice** by accident (Pixel answered both)                                                                                                                                           | A test sends the same message twice quickly and gets one answer                                                     | free                                                     | none          | auto  |
| A6  | **The look follows the kid's words** (from the other thread's list)                                                                                                                                         | Test cases: the kid's look words reach the plan, pictures and build                                                 | free                                                     | none          | auto  |
| A7  | **Find why looks fell 5.8 to 5.0** on the same games: compare builds and frames from 2026-11-22 and 2026-12-09 offline first                                                                                | A short write-up in `benchmark/` naming the cause, and a fix as its own package if found                            | free first; up to $5 for judged frames                   | credit        | auto  |
| A8  | **Keep the best attempt:** a fix attempt that breaks the build doesn't cost the last attempt that built and passed more                                                                                     | Unit test in the build loop                                                                                         | free                                                     | none          | auto  |
| A9  | **Made collectible as a model** (TASKS item 11) and **place cards show a built game frame** (7g-2)                                                                                                          | Fake-model tests; `pnpm cards` output reviewed                                                                      | free (cards) / credits for made models capped at 20 Ludo | none          | auto  |
| A10 | **Full rehearsal** with everything real, the way the kid test will run it                                                                                                                                   | A rehearsal write-up like `benchmark/results/rehearsal-*`; no page errors; game live; time and cost recorded        | about $5 plus credits                                    | **G1 credit** | n/a   |

Then: **Matt runs the kid test** (gate G2). Its transcript and the kid-test report (`/admin/report`) feed Phase A's follow-ups, which the orchestrator turns into new packages before moving on.

### Phase B: reliability, Stage 3 (test where kids play)

From `docs/RELIABILITY-PLAN.md`.

| Id  | Package                                                                                                                                              | Done when                                                           | Cost | Gate                                                                    | Merge                            |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- | ---- | ----------------------------------------------------------------------- | -------------------------------- |
| B1  | WebKit in smoke and the shipped check at iPad and iPhone sizes                                                                                       | Reference games pass in WebKit; a planted Safari-only bug is caught | free | none                                                                    | auto                             |
| B2  | Play signals from the SDK (load failure, time to first frame, median fps, time to first input, quit within 20 s, no progress 60 s); nothing personal | Unit tests; signals appear in `/admin/report`                       | free | none                                                                    | auto                             |
| B3  | Admin view of game versions with bad signals, and automatic rollback when a new version's load failures spike                                        | Test with planted bad signals rolls back to the previous version    | free | none                                                                    | owner (it changes what kids get) |
| B4  | Classify every failure in the export's QA reports (real bug, false failure, flaky)                                                                   | `benchmark/FAILURES.md` updated                                     | free | a fresh export from the server (Matt or Tyler runs `pnpm export-games`) | auto                             |
| B5  | Measure the rescue: how often launches need it, which step saves them, background build cost                                                         | Section in the kid-test report                                      | free | none                                                                    | auto                             |
| B6  | Proposal (not a purchase) for a nightly run on real iPads, with cost                                                                                 | A one-page proposal                                                 | free | none                                                                    | n/a                              |

### Phase C: faster and cheaper builds

Today a build takes 4-14 minutes and about $1. Targets: median build under 5 minutes, under $0.60 per launched game, measured on the looks benchmark.

| Id  | Package                                                                                                                              | Done when                                                                | Cost      | Gate                               | Merge |
| --- | ------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------ | --------- | ---------------------------------- | ----- |
| C1  | Prompt caching: cache the growing conversation; give the agent manual a 1-hour cache (TASKS: "Cut Claude spend with caching")        | One build's cache reads and writes before and after; cost per build down | about $2  | G1 credit                          | auto  |
| C2  | Start art earlier (pieces, world look and land from when the plan is ready, already partly done) and in parallel with coding         | Build timeline in the build log shows art finished before QA starts      | free      | none                               | auto  |
| C3  | A smaller, faster model for fix attempts                                                                                             | Benchmark: pass rate not lower, cost per passed launch lower             | about $15 | G1 credit; **G3** model choice     | owner |
| C4  | Pixel on a smaller, faster model; re-run `pnpm pixel:safety`                                                                         | 50/50 safety cases; `pnpm pixel:sim` no worse                            | about $3  | G1; **G4 safety** (Matt and Tyler) | owner |
| C5  | QA time: run layers in parallel where safe, reuse the built bundle between smoke and shipped check                                   | QA time per game down with the same verdicts on `pnpm qa:flake`          | free      | none                               | auto  |
| C6  | Smaller web app pieces: voice model code only when the mic is used; database open at server start; prefetch the next step's pictures | `pnpm perf` before and after                                             | free      | none                               | auto  |

### Phase D: looks good for anything (Stage 3 of the build plan)

Target: looks 7/10 or more on `pnpm bench:looks`, and picture match 7/10 for made worlds.

| Id  | Package                                                                                                                                                                                                                                                                   | Done when                                                                            | Cost                                    | Gate                             | Merge |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ | --------------------------------------- | -------------------------------- | ----- |
| D1  | Fix what A7 found                                                                                                                                                                                                                                                         | Looks back to 5.8 or above                                                           | about $15 a benchmark                   | G1                               | auto  |
| D2  | The built world closer to the picked picture (TASKS item 12), measured with `pnpm picture-match`                                                                                                                                                                          | Picture match up by 1 point on the benchmark's made worlds                           | about $15 + credits                     | G1                               | auto  |
| D3  | No placeholder shapes in games on a land; scenery off water and paths; hero starts on the biggest walkable area                                                                                                                                                           | `pnpm look-gallery` and a benchmark run                                              | about $15                               | G1                               | auto  |
| D4  | Every made piece keeps the kid's look: the look picked in the journey is the style (no separate house style) and Ludo is the 3D maker (Matt, 2026-12-21); prompts per look, a look check before making (built with fake makers; the paid check per look is in `TASKS.md`) | Fake makers and tests; then the paid check per look                                  | credits                                 | G5 decided; Ludo key and credits | auto  |
| D5  | Make any character, thing or place a kid names, when they name it: the made path is reliable, fast enough to finish before the build, and falls back cleanly; each made asset passes the safety and lookalike checks and joins the shared library                         | Benchmark of ideas with nothing in the library: every piece made, none a placeholder | about 20 Ludo credits per new character | G5                               | owner |
| D6  | Phone frame rate: profile walk-around 3D on a real tablet using the frame meter data                                                                                                                                                                                      | Median above 30 fps on the tested device                                             | free                                    | needs a device run (Matt)        | auto  |

### Phase E: more kinds of game, driven by demand

Only what kids asked for (the 2026-11-24 "demand first" decision). The orchestrator picks from the kid-test transcripts and the benchmark ideas.

| Id  | Package                                                                                     | Done when                                              | Cost                | Gate | Merge                     |
| --- | ------------------------------------------------------------------------------------------- | ------------------------------------------------------ | ------------------- | ---- | ------------------------- |
| E1  | General follower block (pet, friend) with a reference game and manual entry                 | `manual.test.ts`, reference game passes QA             | free                | none | auto                      |
| E2  | "Just play" goal (no win) with QA that doesn't expect a win                                 | New win type (non-breaking), reference game, QA passes | free                | none | auto                      |
| E3  | Solid things get a height in Rapier (stand on a crate); collectibles never inside landmarks | Reference game; mutation 36/36                         | free                | none | auto                      |
| E4  | Flat 2D card on the style step                                                              | Journey test; 3D-only parts skipped for 2D             | free                | none | owner (kid-facing choice) |
| E5  | New game types, one at a time, in the order kids asked: Build, Pets, Race, Live in a town   | Each: reference game, clip, QA bots, manual            | free per type       | none | owner per type            |
| E6  | Turn common custom-code patterns from real builds into SDK blocks                           | Benchmark shows less custom code, same pass rate       | free (uses exports) | none | auto                      |

### Phase F: changes and sharing (Stage 5)

| Id  | Package                                                                                                            | Done when                                             | Cost      | Gate                     | Merge |
| --- | ------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------- | --------- | ------------------------ | ----- |
| F1  | Changes after launch through the Director: update the design, then patch; drift from the launch spec               | Edit benchmark (`benchmark/edits`) pass rate measured | about $10 | G1                       | owner |
| F2  | Sharing design: game codes, friend requests, parent approval, preset reactions only, safety review of shared games | A design doc for Matt                                 | free      | **G6** safety and lawyer | n/a   |
| F3  | Build sharing to the approved design                                                                               | e2e tests; safety review                              | free      | G6                       | owner |

### Phase G: company agents (`AGENTS.md`)

Four agents exist as dry runs (chief of staff, finance analyst, marketing analyst, social). Product and engineering come first (`AGENTS.md`, build order), so these get at most one worker slot.

| Id  | Package                                                                                                                                                                          | Done when                                                                          | Cost      | Gate                       | Merge |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- | --------- | -------------------------- | ----- |
| G-1 | Decide where agents run (proposed: scheduled Claude Code tasks)                                                                                                                  | Decision in `PLANNING.md`                                                          | free      | **G7** Matt and Tyler      | n/a   |
| G-2 | Chief of staff reads the orchestrator's brief and the approval queue, and sends one weekly brief                                                                                 | Dry run output in `agents/out/` matches the format                                 | free      | none                       | auto  |
| G-3 | Wellbeing flags alert the trust-and-safety owner at once (today they only land on the admin page)                                                                                | Test: a flag sends an alert to the owner, never to the parent automatically        | free      | G6 for what parents see    | owner |
| G-4 | Closed-beta agents as dry runs, one at a time: trust and safety, customer support, compliance, product insights, platform ops and cost watchdog, lifecycle, strategist, creative | Folder per agent; the `packages/agents` test passes; dry run reviewed by its owner | free      | owner reviews each dry run | owner |
| G-5 | Real (non-dry) runs, per agent                                                                                                                                                   | Owner's written approval in the Decisions log                                      | per agent | owner per agent            | owner |

### Phase H: closed beta readiness (Phase 1 of the product roadmap)

Most of this needs owner decisions and outside people, so the orchestrator prepares the cases and builds only after the gate opens.

| Id  | Package                                                                                                       | Done when                                        | Cost              | Gate                    | Merge |
| --- | ------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ | ----------------- | ----------------------- | ----- |
| H1  | Real auth and verifiable parental consent behind the existing `Auth` interface                                | e2e tests; lawyer sign-off                       | provider cost     | **G8** lawyer, provider | owner |
| H2  | Production hosting: Vercel, Postgres, game bundles on R2/S3 + CDN on a separate game domain                   | Staging deploy works end to end                  | hosting cost      | **G9** Tyler, accounts  | owner |
| H3  | Build worker as its own service with a durable workflow (Temporal or Inngest) and a hosted sandbox (microVMs) | Builds survive a restart; sandbox has no network | provider cost     | G9                      | owner |
| H4  | Moderation at every layer (turns, assets, titles, shared content) with the escalation queue                   | Safety cases pass; admin queue works             | about $5          | G4                      | owner |
| H5  | Metering: dollar budget per family, rolling windows, parent top-ups, cost alerts, kill switch (Stage 6)       | Tests; admin alert fires                         | free              | **G10** pricing (Matt)  | owner |
| H6  | Stripe (web) and RevenueCat; purchases only in the parent area                                                | Test mode end to end                             | free in test mode | G10                     | owner |

### Phase I: public launch (Phase 2 of the product roadmap)

Mobile host app (iOS and Android WebView with cached bundles), app store kids-category rules, parent dashboard, ads operator and asset studio agents. Planned in detail when Phase H is done; store accounts, submissions and legal agreements stay with the owners.

---

## 3. Gates (where work waits for a person)

The orchestrator asks for each gate once, with a recommendation, and keeps other packages moving while it waits.

| Gate | Decision                                                                                                                            | Who            | Blocks                     |
| ---- | ----------------------------------------------------------------------------------------------------------------------------------- | -------------- | -------------------------- |
| G0   | Done 2026-12-16: plan and the auto-merge rule approved                                                                              | Matt           | everything                 |
| G1   | Done 2026-12-17: credit topped up, $150 a month (alert at 80%); cloud workers need `SPARKPLAY_ANTHROPIC_API_KEY` in the environment | Matt           | A10, C1, C3, C4, D1-D3, F1 |
| G2   | Run the kid test                                                                                                                    | Matt           | Phase A follow-ups         |
| G3   | Model choices for fix attempts                                                                                                      | Tyler          | C3                         |
| G4   | Any change to Pixel's prompt, model or safety rules                                                                                 | Matt and Tyler | C4, H4                     |
| G5   | Decided 2026-12-21: the kid's look is the style, Ludo is the 3D maker. Open: Tripo's paid plan before launch                        | Matt           | D4, D5                     |
| G6   | Sharing and wellbeing rules, with the privacy lawyer                                                                                | Matt           | F2, F3, G-3                |
| G7   | Where business agents run                                                                                                           | Matt and Tyler | G-2 onward for real runs   |
| G8   | Auth and consent provider; lawyer review                                                                                            | Matt           | H1                         |
| G9   | Production hosting accounts and releases                                                                                            | Tyler          | H2, H3                     |
| G10  | Pricing and tiers                                                                                                                   | Matt           | H5, H6                     |

---

## 4. Red flags (the orchestrator stops work and tells Matt at once)

- Any child-safety problem: a safety case fails, a game shows something it shouldn't, personal data could leak.
- A rule in `CLAUDE.md` is broken on `main` (determinism, lockdown, test API in a production build, secrets).
- Spend reaches 80% of the month's budget, or one package passes its cap.
- `main` is red for more than a day, or mutation testing drops below 36/36, or the build pass rate drops more than 10 points against the last row of `benchmark/HISTORY.md`.
- Two workers in a row fail the same package.

---

## 5. Scoreboard (in every weekly brief)

| Number                                 | Today                              | Target                   | Measured by                   |
| -------------------------------------- | ---------------------------------- | ------------------------ | ----------------------------- |
| Launches passing QA with the full idea | 93% (14/15)                        | 95%                      | `pnpm bench:looks --director` |
| First-try pass                         | 12/15                              | 13/15                    | same                          |
| False failures                         | 1/15 (fixed)                       | 0                        | same, `benchmark/FAILURES.md` |
| QA catches planted bugs                | 36/36                              | 36/36                    | `pnpm qa:mutation`            |
| Flaky verdicts                         | 0 in 90 runs                       | 0                        | `pnpm qa:flake`               |
| Looks                                  | 5.1                                | 7.0                      | `pnpm bench:looks`            |
| Cost per launched game                 | about $1                           | under $0.60              | same                          |
| Build time                             | 4-14 min                           | median under 5 min       | build logs                    |
| Journey tap                            | ~130-250 ms, freezes during builds | under 100 ms, no freezes | `pnpm perf`, browser test     |
| Safety cases                           | 50/50                              | 50/50                    | `pnpm pixel:safety`           |

---

## 6. Order of the first two weeks (if approved)

1. Week 1, all free: A1, A4, A5 in parallel; then A2, A3, A6, A8. A7's offline part.
2. As soon as G1 (credit) opens: A10 rehearsal, then C1 caching (it lowers the cost of everything after).
3. Week 2: B1, B2, E3, A9, C2, C5; the looks investigation's fix (D1) if A7 found the cause.
4. Matt's kid test whenever Matt is ready after A10; its findings jump the queue.
