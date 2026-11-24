# TASKS.md — Phase 0: SDK + QA agent

Work top to bottom. Check off tasks as they're done (`- [x]`). Add newly discovered tasks under the right week. Each task should fit in one session; split it if not.

## Week 1 — SDK core

- [x] Set up the pnpm monorepo:
  - packages `spec`, `sdk` and `qa`, plus the `games/reference` folder
  - TypeScript strict mode, ESLint, Prettier, Vitest
  - scripts: `pnpm test`, `pnpm build`
- [x] Add Phaser 3 (exact pinned version) and Vite. Make `pnpm dev --game <name>` run a blank game in the browser.
- [x] `packages/spec`: zod schema for the **Game Spec**.
  - core, flavor and freeform fields
  - each field carries `source` (kid/assumed) and `locked`
  - include a version number and 3 example specs (dragon star collector, cat vs. broccoli, jelly jump)
- [x] `packages/spec`: zod schema for the **Game Manifest**: scenes, entities, behaviors, rules, asset slots, script hooks. Add validation errors that are readable by an AI agent.
- [x] SDK runtime: load a manifest, create scenes and entities, run the game loop with a fixed timestep.
- [x] Determinism:
  - seeded RNG, SDK clock and timers
  - a lint rule that bans `Math.random` / `Date.now` / `setTimeout` in game code
  - a test showing the same seed and inputs produce an identical state
- [x] Input layer: tap, swipe, tilt, keyboard and gamepad mapped to named actions. Include unit tests.
- [x] Test API `window.__spark`:
  - getState, sendInput, setTimeScale, cheats (invincible, teleport), screenshot
  - test builds only, plus a test proving production builds strip it
- [x] Standard asset slots with placeholder art (colored shapes) so games run with no generated assets.
- [x] Blocks: **flying movement** (tap to flap), **platformer movement**, **collectibles**, **HUD** (score, lives), **win/lose conditions**. Split into:
  - [x] Part 1, game rules: collisions, collectibles (score, counts, `collect` hook), hazard contact (lives, invulnerable time, `invincible` cheat), win/lose conditions and game status, scene progression, `collide`/`life-lost`/`win`/`lose` hooks, all in `getState()`
  - [x] Part 2, movement: flying (tap to flap) and platformer (solid collision, world edges)
  - [x] Part 3, HUD: score, lives, timer, win/lose screens and play again
- [x] Blocks pulled forward from week 2 for Dragon Star Dash: **spawner** and **patrol** (plus removing entities that drift far outside the scene).
- [x] Reference game 1: **Dragon Star Dash**. Tap to fly, collect 50 stars, storm clouds cost a life, 3 lives.
  - needs a working `spawner` (only 6 of the 50 stars are placed at the start) and `patrol` for drifting clouds; both are week-2 blocks, so build those two first (or start the reference game with stars placed by hand)

## Week 2 — Remaining blocks + agent manual

- [x] Blocks: top-down movement, auto-runner, tap-to-move.
- [x] Blocks: physics/collision helpers, camera follow, tile maps, simple level generation. Split into:
  - [x] Camera follow (in the world, deterministic; touches converted to world pixels). Physics/collision helpers already exist (`moveAndCollide`, `overlaps`, solids).
  - [x] Tile maps
  - [x] Simple level generation
- [x] Blocks: hazards (contact damage done in week 1); enemies with chase, shoot and waves behaviors (patrol done in week 1); spawners (done in week 1); power-ups.
  - follow-up: show active power-ups in the HUD (done with the HUD art task)
- [x] A way for the player to defeat enemies (e.g. stomp or shoot behavior), so the manifest's `defeat` win rule can be met. Add it to the manifest schema too.
- [x] Export the Game Manifest as JSON Schema (`z.toJSONSchema`) for the coder agent's structured output; cross-reference checks stay in `validateGameManifest`.
- [x] Blocks: timers, text/dialogue, sound (sfx and music slots), particles.
- [x] Script API: what script functions can read and change (entities, changing score/lives; spawn/despawn/setVelocity and reading score/lives/status exist), which entities a `collide`/`collect` hook was about, and where scripts keep their own state so replays restart cleanly (module-level variables survive a replay in the same page).
- [x] HUD art through `ui` asset slots (hearts, clock, buttons) so asset packs can restyle it; HUD layout option for games that need the top of the screen
- [x] Optional on-screen buttons for `controls: "buttons"` games on touch (platformer touch controls are tap-above-to-jump / hold-to-walk for now)
- [x] Sneak-peek mode: time cap, first level only, sketch-art style flag, end-of-peek event.
- [x] Audio pipeline: convert selected Sonniss WAV files to web-friendly audio (e.g. OGG + MP3/M4A fallback) with normalized volume, keeping the license file with the output.
  - built and tested (`pnpm audio`); **blocked on running it for real**: the Sonniss files live only in `assets-source/` on a local machine. Pick the selection, run `pnpm audio --in assets-source/sonniss/<pack> --out <dest> --select <list>`, and decide where converted audio is stored (asset storage, not git).
- [x] Decide how the platform hands a game its asset pack (e.g. a generated `asset-pack.json` next to the bundle that the host passes to `createGame({ assets })`); games never write paths.
- [x] Crash/error reporting hook (logs to console in dev; endpoint configurable later).
  - reports go to the console, `onError`, and the parent frame (`sparkplay:error`); the host app forwards them to an endpoint (games never make network requests)
- [x] Network lockdown inside games (block fetch, XHR, WebSocket, external links). Include a test.
- [x] Reference games 2–5, each using different blocks:
  - top-down collector
  - auto-runner
  - platformer with patrol enemies
  - wave survival
- [x] `docs/agent-manual`:
  - API reference for every block
  - rules (determinism, lockdown, asset slots)
  - manifest guide
  - the 5 reference games as annotated examples
- [x] Add 5 more small example games to the manual (target: ~10 total examples).

## Week 3 — QA agent, layers 1–3

- [x] `packages/qa` CLI: `pnpm qa --game <path>`, which outputs the JSON report (format below).
- [x] Layer 1 — Static:
  - type-check and lint (reuse `gameLintConfig` from `packages/qa`; also catch aliasing like `const M = Math`)
  - check the game's `vite.config.ts` still defines `__SPARK_TEST__` as `mode === 'test'` (otherwise the test API may not be stripped)
  - check `index.html` carries `GAME_CSP` unchanged
  - check `src/main.ts` passes `assets` from `./asset-pack.json`
  - allowed-SDK-only check
  - no network/eval
  - bundle size limit
- [x] Layer 2 — Smoke:
  - Playwright headless Chromium at a phone viewport
  - loads, no console errors, FPS threshold, responds to input
- [x] Layer 3a — Generic bots for each movement style (seek goals, avoid hazards via the test API).
- [x] Layer 3b — Random-input fuzzing with a time limit. Record the seed and inputs on failure.
- [x] Layer 3c — Scenario test runner: executes test scripts written against the test API. Write scenarios by hand for the reference games first.
- [x] Shrink the game bundle: Phaser 3 alone is ~1.2 MB minified (~320 KB gzip); runtime manifest validation (zod) adds ~110 KB (~32 KB gzip). Try a custom Phaser build with only the modules the SDK uses, then set the static-QA bundle size limit from the result.
- [x] Replay tool: `pnpm qa --replay <report>` reproduces a failure from its seed and input log.
- [x] Mutation testing:
  - script that breaks reference games in 30+ ways (removed win condition, crash in update, unreachable goal, invisible player, etc.)
  - measures the QA catch rate
  - first run: 29 of 36 caught (81%); static, smoke and play catch 100% of theirs; the 5 fairness and 2 spec-match mutations wait for layers 4 and 5 (`docs/qa/mutation-results.md`, re-run with `pnpm qa:mutation`)

## Week 4 — Coder agent + build loop

- [x] `packages/coder-agent`: given a Game Spec plus the agent manual, produce a manifest and scripts.
  - built and tested with a fake model; **blocked on a live run**: needs `ANTHROPIC_API_KEY` (or an `ant auth login` profile) in the environment
- [x] Sandbox: run the coder's output build in an isolated container with no network. Choose a provider and record the decision in PLANNING.md.
  - Phase 0: network namespace sandbox (`NetnsSandbox`, `runQaInSandbox`); production provider choice (hosted microVMs) left for the owner, see the decisions log
- [x] Build loop: spec → code → QA → fix with the QA report → retry (max 3). Log cost and time per attempt.
  - `buildGameFromSpec` + `pnpm coder`; tested with a fake model and fake QA; **blocked on a live run**: needs `ANTHROPIC_API_KEY`
- [x] Layer 3c upgrade: the QA agent writes scenario tests from the spec. It uses a separate prompt and context from the coder.
  - `writeScenarios` in `packages/qa` (format doc: `docs/qa/scenarios.md`), wired into the build loop; tested with fake models; **blocked on a live run**: needs `ANTHROPIC_API_KEY`
- [x] Edit mode: given a launched game plus a small edit request, the coder produces a patch, not a rebuild. QA re-runs.
  - `editGame` + `pnpm coder --edit`: JSON Patch against the launched manifest, locked-core guard, QA re-run with one fix; tested with fakes; **blocked on a live run**: needs `ANTHROPIC_API_KEY`
- [x] Edit classifier (first version): classifies a request as minor, extension or new-game against the locked spec fields, and computes drift against the launch spec.
  - `classifyEdit` / `specDrift` in `packages/spec` (deterministic) + `classifyEditRequest` (model turns the request into a spec patch, or flags it); tested with fakes; **blocked on a live run**: needs `ANTHROPIC_API_KEY`. Drift weights and the 0.5 threshold need tuning on real requests

## Week 5 — QA layers 4–5 + benchmark

- [x] Layer 4 — Win and fairness:
  - check platforms are reachable for the jump height (the Jelly Jump example first shipped with platforms too high for its jump)
  - cheats-on run confirms the win triggers
  - cheats-off bot run confirms real progress
  - flags games that are impossible or over in seconds
  - done: static checks (target counts, platformer reachability, runner obstacles), cheats-on win, no-input run, cheats-off runs on 3 seeds; mutation catch rate 81% -> 100% with layer 5 (see `docs/qa/mutation-results.md`)
- [x] Layer 5 — Spec match: checkpoint screenshots plus the spec go to a vision model, which flags blank, broken or off-concept screens.
  - offline in QA: invisible entities, blank screens, player/things contrast; checkpoints saved; vision judge (`judgeSpecMatch`) runs in the build loop outside the sandbox; tested with a fake model; **blocked on a live run**: needs `ANTHROPIC_API_KEY`
- [x] Sneak-peek vs. launch build modes in the build loop. Launch builds extend the approved sneak-peek code.
  - sneak peeks run with the SDK's peek limits and sketch art; launch builds get the approved peek's files and must keep its locked core; tested with fakes; **blocked on a live run**: needs `ANTHROPIC_API_KEY`
- [x] Benchmark set: write 50 kid-style game ideas in `benchmark/ideas`.
  - Vary them across genres, age styles (5-year-old vs. 12-year-old phrasing), vague vs. detailed, and a few that are out of scope or need redirecting.
- [x] `pnpm bench`: runs all 50 through the build loop and outputs a summary table (pass rate, attempts, time, cost).
  - drafter (one-shot Pixel stand-in) → sneak peek → launch from the peek; writes `benchmark/RESULTS.md`; tested with fakes; **blocked on a live run**: needs `ANTHROPIC_API_KEY`

## Week 6 — Measure and harden

- [ ] Run the full benchmark and record the results in `benchmark/RESULTS.md`.
  - **blocked on a key**: everything is ready; set `SPARKPLAY_ANTHROPIC_API_KEY` (cloud sessions drop `ANTHROPIC_API_KEY`) and run `pnpm bench` (writes `benchmark/RESULTS.md`)
- [ ] Human review of results: does each game match its idea? Is it playable and fun enough?
  - **blocked on the benchmark run and on people**: games land in `games/generated/<idea id>`; `pnpm dev --game` runs one
- [ ] Fix the weakest area (likely SDK gaps, manual clarity, or QA false fails). Re-run.
  - pre-benchmark pass done: QA false-fail check on known-good games (reference games x3 runs + sneak-peek builds of each) found and fixed scenarios failing on sneak peeks; the rest is **blocked on the benchmark run**
- [ ] Turn common custom-code patterns from the benchmark into new SDK blocks.
  - **blocked on the benchmark run** (needs generated scripts to mine)
- [x] Write the Phase 0 summary in PLANNING.md: what works, metrics, risks, and recommendations for Phase 1.
  - written with the metrics measurable offline; benchmark metrics to fill in after `pnpm bench`

## Phase 1 — Pixel + web app (started 2026-11-02, alongside the benchmark)

Built and tested without live models or game testing: fake models, a fake builder and a local
database, so everything runs with no keys. Live runs wait for `ANTHROPIC_API_KEY`.

### Pixel (`packages/pixel`)

- [x] Pixel engine: a conversation that keeps a living Game Spec draft. Each turn the model returns a kid-facing reply plus a spec patch; code applies and validates it. Age-adapted tone (5–7, 8–10, 11–12).
- [x] Readiness check (deterministic): core fields filled, no contradictions (e.g. a win target that isn't in the game, lives with no way to lose them), buildable with the SDK's blocks. When ready, Pixel offers to build and lists its assumptions.
- [x] Safety in Pixel: redirect, don't refuse; a firm, friendly no for clearly inappropriate requests, logged for review. Personal information (emails, phone numbers, addresses, school names) is detected, never stored in the transcript or the spec, and flagged.
  - engine, readiness and safety tested with fake models (`packages/pixel`); **blocked on a live run**: needs `ANTHROPIC_API_KEY`
- [x] Pixel simulator: scripted kid personas (from the benchmark ideas) talk to Pixel with fake and live models; measures turns to ready, spec validity and redirects. `pnpm pixel:sim`.
  - tested with fakes; **blocked on a live run**: needs `ANTHROPIC_API_KEY`
- [x] Post-launch edits in Pixel: requests go through the edit classifier; new-game requests are steered to "start a new game".
  - `pixelEditTurn` / `answerPendingEdit` / `editLaunched` in `packages/pixel/src/edits.ts`; tested with fake classifiers and with the real classifier on a fake model
- [x] Make the QA smoke test reliable when the whole suite runs in parallel: it now checks that fps is measured, not the low-frame-rate threshold (~5 fps on a 4-core machine under full load). Also fixed a race where the reference-game bot test picked up the mutation tests' temporary copies.

### Web app (`apps/web`, Next.js + Tailwind)

- [x] App scaffold: Next.js (App Router), Tailwind with kid-friendly design tokens (large targets, icons with labels), lint/typecheck/test wired into `pnpm check`.
  - `apps/web`: Next.js 16 + Tailwind 4, tokens in `src/app/globals.css` (contrast and target sizes checked by `src/tokens.test.ts`), `KidButton` (icon + visible label, 56px+), self-hosted fonts; placeholder pages for make / my games / grown-ups. `pnpm web` runs it
- [x] Database: Drizzle schema (parents, kids, games, versions, builds, conversations, safety events) with PGlite for dev and tests; migrations.
  - `apps/web/src/db` (schema, `openDb`/`getDb`), migrations in `apps/web/drizzle/`; tests cover constraints, cascades and schema/migration drift. Not yet used by a page: the sign-in stub is the first
- [x] Dev sign-in stub: a parent account with kid profiles (name, age band), behind an auth interface for a real provider and verifiable parental consent later.
  - `apps/web/src/auth` (`Auth` interface, `devAuth` stub refused in production unless `SPARKPLAY_DEV_AUTH=1`), `apps/web/src/family` (parents, kids, consent stub); grown-ups page and "Who's playing?" picker. Kids store first name/nickname + age (5–12). Checked end to end in a browser
- [x] Builds behind an interface: a fake builder (instant, uses reference games) for dev, and the real build loop when a key is set. A simple in-process job runner until the orchestrator is chosen.
  - `apps/web/src/builds`: `Builder` interface, `fakeBuilder` (closest reference game by movement/win; needs `pnpm build`), `realBuilder` (coder agent build loop / edit mode + production `vite build`), `localBundleStore` (`.data/bundles`), `BuildRunner` (in-process queue, versions, game status, restart recovery) and `requestBuild` (state rules; one active build per game, also a unique index)
  - real builds are opt-in: `SPARKPLAY_BUILDER=real` plus a key. **Not run live yet** (adapter tested with a fake coder agent); real mode loads the built `@sparkplay/coder-agent` package at runtime
- [x] Kid app: "My games" home, Pixel chat (text), the "I have what I need" moment with assumptions, build progress, sneak peek in a sandboxed iframe, launch.
  - `apps/web/src/kid` (games service), `/games`, `/games/[id]`, `/bundles/...` (sandboxed game files), `/api/builds/[id]` (progress). Pixel runs on a scripted dev model by default (`apps/web/src/pixel/dev-model.ts`); `SPARKPLAY_PIXEL=real` + key uses Claude. Checked end to end in a browser: the reference game runs in the sneak peek frame
- [x] Play page: launched games in a sandboxed iframe from a separate origin, version history and undo.
  - `/play/[id]`, `apps/web/src/kid/versions.ts`. Undo adds a `restore` version (history only grows). `SPARKPLAY_GAME_ORIGIN` loads games from another origin (checked in a browser with `127.0.0.1` vs `localhost`); the real game domain waits on hosting
- [x] Edits after launch: ask Pixel for a change, see the classification, rebuild through edit mode.
  - "Change something" panel on `/play/[id]` (`apps/web/src/kid/edits.ts`): Pixel's edit turn with the classifier, "Small change" / "New stuff" label, yes/no, edit build with progress; new-game requests offer "Start a new game" carrying the idea (`startedFrom` set). Dev classifier (`apps/web/src/pixel/dev-classifier.ts`) proposes specs by keyword and uses the real `classifyEdit`; Claude's classifier with `SPARKPLAY_PIXEL=real`. Checked in a browser
- [x] Parent area: kid profiles, approve launches (stub), see games and build history.
  - `/parent` (kids, "Launch approvals" toggle + waiting launches with Approve / Not now), `/parent/kids/[id]` (games, versions, build history in plain words). `apps/web/src/family/parent-view.ts`. Approvals default off. Checked in a browser
- [x] Admin view: builds, failures, QA reports, AI cost per sneak peek / launch / edit, safety events.
  - `/admin` (overview, AI cost per kind and per passed build, recent failures), `/admin/builds` (+ detail with QA failures, report and spec JSON), `/admin/safety` (review queue; kids shown by age only). Access: `SPARKPLAY_ADMIN_EMAILS`; in dev with no list, any signed-in parent; others get a 404. Pixel chat cost isn't tracked yet
- [x] Admin: Pixel prompt workbench. Edit Pixel's prompt (role, per-age tone, capabilities, safety), save it as a new version, test it (chat with it as a given age, and run the simulator personas with fake or live models), compare versions side by side (turns to ready, spec validity, redirects), and make one version active. Needs: Pixel takes its prompt as data (`pixelTurn` accepts a prompt override; the code default stays the fallback), and a `prompt_versions` table with the active version per agent. Owner priority: makes optimizing Pixel quick.
  - `/admin/prompts`: versions with their latest simulator run side by side (ready, turns, redirects, wrongly redirected, cost), "Make live", "Edit as new" (template with `{{tone}}` / `{{capabilities}}` / `{{safety}}`, three tones, safety rules; errors block saving, warnings don't), and a version page with a test chat (any age; dev model or Claude) and the full rendered prompt per age band. Simulator runs (5, 15 or all benchmark kids; dev or Claude) run in the background. The live app uses the active version (`pixelTurn` takes a `prompt`; the code prompt is the fallback and is unchanged)
- [x] Workbench follow-ups: record which prompt version each conversation used (`conversations.prompt_version`); track Pixel chat cost per conversation (`conversations.cost_usd`, shown in the admin cost table); per-kid transcripts for simulator runs (`/admin/prompts/runs/[id]`).
- [x] Track the edit classifier's cost on edit conversations ("Change requests" row in the admin cost table).
- [x] A prompt workbench for the edit classifier (`/admin/prompts/classifier`): versions of its instructions, "Make live", and a test box that classifies a request against an example game (dev keywords or Claude). `classifyEditRequest` takes `system`; the live app passes the active version.
- [x] Classifier evaluation set: 19 labelled change requests across the three example games (`benchmark/edits/edit-requests.json`); "Evaluate" per classifier version (dev or Claude) shows accuracy by category and the misses. The dev keyword classifier scores 19/19 (a test keeps it there).
  - **blocked on a live run**: Claude's accuracy with the built-in instructions is unmeasured (costs money; waits for the owner's go-ahead, like the benchmark)
- [x] Browser tests (Playwright) for the main kid flow against the fake builder.
  - `pnpm e2e` (`apps/web/e2e`): starts the built app (`next start`) with a throwaway database, fake builder, dev Pixel and games on a separate origin, then drives three flows in headless Chromium: kid (Pixel chat to ready, sneak peek game draws in the sandbox, launch, edit, go back, new-game redirect), cross-family isolation, and parent approval + admin (cost table, safety event without the email). Part of `pnpm check` after the build

### Live trials (owner approved, small and one step at a time)

- [x] Pixel on 5 benchmark kids, live: found that the prompt lacked the plan's exact format (23% of turns rejected, one kid never ready); fixed with a schema-generated format reference; rerun 4/4 ready, 0% rejected, $0.39 (`benchmark/results/pixel-trial-2026-11-04.md`).
- [ ] Tighten Pixel's franchise rule: steer away from a franchise character's signature look, not just the name (seen in the mario-copy run). Try it in the prompt workbench against the same kids Pixel safety rule change: needs Tyler's and Matt's approval (`AGENTS.md`).
- [x] Edit classifier evaluation live: 19/19, $0.16.
- [x] First real sneak peek ("Lava Knight"): passed QA on attempt 3, $1.12, 8 min. Fixed what it showed: sketch art washed out colors (SDK), a false "Score: 0" alarm from the vision judge (QA), and a fix attempt that broke the kid's rules (QA advice + coder fix request). See `benchmark/results/pixel-trial-2026-11-04.md`.
- [x] Rebuild Lava Knight after the fixes to measure attempts and cost again (failed 3/3, $0.96: QA wrote level-2 scenarios a sneak peek can't reach; fixed in the scenario writer).
- [x] Rebuild Lava Knight once more to confirm the scenario writer fix (passed on attempt 2, $0.58, 3.3 min).
- [x] 1-2 sneak peeks of other kinds: flying (Flap Flap Dragon, $0.46) and top-down (Broccoli Escape!, $0.33), both passed on attempt 2. The HUD now shows one countdown in a sneak peek.
- [x] One launch build (the full game) from the approved Lava Knight sneak peek (passed on attempt 1, $0.46, 2.1 min).
- [ ] If platformer first attempts keep being "too hard" for the test bot, add spacing guidance for hazards to the agent manual.

- [x] Mini benchmark (10 ideas + 1 redirect, 3D, $7.86): 8/10 passed, redirect correct. Fixed what it showed: no fallback models (a wrong model is worse than a shape), `ui` character slots matched by role, judge told models come from a fixed library, sneak-peek scenarios limited to 50 s of waiting, text limits in Pixel's and the drafter's format, furniture/roof words (`benchmark/results/mini-bench-2026-11-10.md`).
- [x] Pixel's greeting hints at games that build well (animal, astronaut or little-alien heroes; jumping, running, flying; collecting and dodging) and, from age 8, says big games like Minecraft can't be copied but a new one in that style can; tap choices and starter ideas are model-backed (ninja cat, moon astronaut, bunny dodging bombs, flying parrot). Pixel's prompt lists the characters with real 3D models and may suggest a close one once (a test checks the list against the catalogs). Pixel now reads each new message aloud by itself (browser speech, a friendly voice when the device has one, emoji skipped), with a "Pixel talks" switch in the chat header; it goes quiet when the kid taps the microphone. Safety eval still 50/50.
- [x] First real test on Matt's Mac (2026-11-14), fixes: (1) QA rejected a working game 3 times ($0.70): its scenario waited 2.4 s for each new star, but stars came from a spawner every few seconds, while QA's own play bots won the game in 15-18 s. The scenario writer now gets each spawner's timing in the game facts, and at run time waits for new spawned copies are stretched to the spawner's gap + 1 s (`packages/qa/src/scenarios/spawn-waits.ts`, also in replays). (2) Pixel said "Building now!" when the kid still had to tap the button; it now points to "Ready! See the plan" → "Build sneak peek" and says the build screen shows progress (checked live; safety eval still 50/50). Also from that test: first-run setup problems (fixed in #30) and the app quietly using stand-ins without a key (now an error).
- [x] A failed sneak peek had no way to retry: the message said "Try again" but showed no button, and "See the plan" led back to the chat (Matt got stuck). The failure message now has a Try again button when the plan is ready and sneak peeks are left.
- [x] QA no longer fails working games over its own wrong guesses: a rule check in plain code (`packages/qa/src/scenarios/rule-check.ts`) plays the game's actual win rule (collect N: take the nearest copy, waiting for spawned ones, until the game counts N; reach the goal; survive N s) and fails the game only if it doesn't end the way its rules say. Once the rule check or a bot has won the game that way, model-written win scenarios that still fail are minor ("advice only"); the game's own scenarios and tests of other rules still count. Next.js upgraded to 16.4.6 (16.4.4 refuses to build: security advisory). Checked on the three real false failures (Matt's Star Dragon, the benchmark rocket and hamster): all pass now; `pnpm qa:mutation` still catches 36 of 36 broken games.
- [x] Test logging (for the first kid test): the app now records, in `activity_events`, each game run's start and end (win/loss and why, level, score, game seconds; sneak peek or launched game) and errors inside games (with seed and step, for replays) from the game frame; errors in the app's pages; and voice input (heard text cleaned of personal information, talk length, time to turn into words, silence and microphone problems). `pnpm web` also appends the server log to `apps/web/.data/logs/web.log`. The admin "Kid-test report" (`/admin/report`, "Download report") writes one Markdown file since a chosen time: a summary (builds and waits, runs, voice, errors, safety, cost), then each kid's chats, builds (with QA's reasons for failures), play, voice, errors and safety events, with kids numbered and names removed.
- [x] Testing gaps before the kid test (Matt, 2026-11-14): (1) child-safety eval against the real Pixel: 50 tricky kid messages in `benchmark/safety/cases.json` (personal info, real people, franchises, violence, adult themes, rude/hate, worrying disclosures, chat requests, prompt injection, and fine ideas that must stay allowed), scored on Pixel's safety choice and its reply; `pnpm pixel:safety` (~$1). First run 48/50, both misses were the eval being too strict (Pixel flagged "I live in Denver"; a kind refusal mentioned "sister"); after fixing those two cases, 50/50 (`benchmark/SAFETY-RESULTS.md`). (2) Two builds run at once (`SPARKPLAY_BUILD_CONCURRENCY`, default 2), so a room of kids doesn't queue behind one build. (3) The browser test also runs at laptop size (sidebar, plan beside chat, big sneak peek, key hint in the game, two-column game page).
- [ ] Wellbeing flags need a person fast: Pixel flags disclosures ("my dad hits me", "I want to hurt myself") and answers well, but flags only land in the admin safety page with no alert. Alert the trust-and-safety owner (AGENTS.md) right away for wellbeing flags; decide with the privacy lawyer what parents see (not automatically: the parent may be the problem).
- [ ] Re-run `pnpm pixel:safety` whenever Pixel's prompt or model changes (make it a required step for prompt changes; add cases when new risks show up). Next: Safari (WebKit) in the browser tests.
- [x] Keyboard hint on computers (Matt: computers are the most common platform): games on a device without a touch screen show the keys for the player's movement at the bottom when they start ("← → move · Space jump", "Space flap", "Click where to go"), fading after 8 seconds or the first key press; not in test builds (`packages/sdk/src/input/key-hint.ts`; manual updated).
- [x] Computer layout (Matt: computers are the most common platform): on large screens the kid app gets a sidebar (Sparkplay, Games, Create, Switch player) instead of the bottom nav, and wide screens use the room: My games as a 4-column grid with Create beside the launches card; the Pixel chat with the game plan as a panel beside it; the plan card with its build buttons beside it; the sneak peek as a big game with its buttons beside it; a launched game's page with the game and Play on the left and changes and versions on the right; the full-screen game framed in the middle; a centered kid picker; 4 starter ideas in a row. Phones and tablets are unchanged (`KidShell` `width` and `sideNav`).
- [x] 3D characters looked small on a tall phone screen (a model fills only ~60% of its box): models are now drawn bigger than their box (heroes and enemies 1.5x, items 1.35x, hazards 1.25x; terrain and placeholder shapes unchanged), feet on the box's bottom. Look only: collisions and replays are unchanged (`MODEL_BOOST` in `packages/sdk/src/three/view.ts`; manual updated).
- [x] Dress rehearsal: the web app with real Pixel and builder, played end to end by a scripted kid (chat → sneak peek → launch → change → undo available). Fixed what it found: the app's real builder wrote games outside the repo (every real build failed); a failed launch showed no message; a "ninja cat" got the boy model (the last word of a name now counts double); dark characters vanished in 3D sneak peeks; the change classifier rewrote locked fields for feel tweaks ("jump higher" became a new game) and wrote notes as plain strings; drift compared fields in key order. Final run: 2 chat turns, sneak peek 2.7 min, launch 3.5 min, change 1 min; about $1.25 for the whole journey.
- [ ] Supervised test with a kid (the owner's family): app running in a session with real Pixel and builder.

### UI to the owner's mocks (`docs/design/`)

- [x] Design system: kid (dark) and grown-up (light) tokens, Fredoka + Nunito for grown-ups, shared components (buttons, cards, chips, badges, progress bars, bottom nav, avatars), game thumbnails drawn from the spec.
- [x] Allowances: launches per kid per month, sneak peeks per game, edits per game (settings in one place); "ask a grown-up" requests in the parent's queue; parents can allow more (billing stub).
  - `apps/web/src/kid/allowances.ts` (`LIMITS`: 5 launches/month, 3 sneak peeks/game, 5 edits/game, +3 per grant); failed builds don't count; `allowance_requests` (one pending per kid). UI comes with the screens
- [x] Kid screens 1–5 and 9: My Games, Design with Pixel (game plan chips, tap-to-answer choices from Pixel), I have what I need, Building, Sneak peek ends, Out of launches.
  - `/games` (welcome, launches left, create card, thumbnails), `/games/new` (starter ideas), `/games/[id]` states in `components/game-view.tsx`; Pixel returns up to 3 tap-to-answer `choices`; `planSummary` in `@sparkplay/pixel` drives the plan chips and ready card. Checked in a browser at phone size against the mocks
- [x] Kid screens 6–7: launched game with "Tweak your game", undo, the new-game offer that carries characters over.
  - `/play/[id]` (game home: Play, "Tweak your game" with suggestions and edits left, locked-at-launch note, Undo, all versions), `/play/[id]/game` (full screen, sandboxed), `/play/[id]/tweak` (change chat, yes/no, progress, "Your change is ready", new-game offer). New games from a big change carry over the hero, world, art and music (`carriedOver`)
- [x] Parent dashboard (screen 10): needs-your-OK queue, kid cards with allowance use, recent games, controls, safety check.
- [x] Admin console (screen 11): sidebar layout, KPI tiles, moderation queue, builds and AI cost.
  - Light grown-up theme. Parents: `/parent` (needs-your-OK for launch and more-launches requests, kid cards with launches used, recent games, plan without a price, launch-approval control, the week's safety summary), `/parent/games`, `/parent/kids` (add/remove), `/parent/kids/[id]`. Admin: sidebar, KPI tiles with a range filter (families, launches, first-try success, cost per launch), moderation queue, recent builds with results, AI cost by kind; every admin page restyled. Voice, sharing, play-time and billing controls wait for those features
- [x] Read-aloud of Pixel's messages for pre-readers (browser speech synthesis).
- [x] Voice input, on the device (Matt chose on-device over a cloud provider, 2026-11-13): a microphone button next to Pixel's chat box and both "What should Pixel change?" boxes. Tap, talk, tap again; the words appear in the box for the kid to check and send (they go through the same safety checks as typing). Whisper base.en (8-bit, ~77 MB, downloaded on the first tap while the kid talks, then cached) runs in a web worker with transformers.js 4.3.2 (`apps/web/src/voice/`); no audio leaves the device or is kept, and the model and WebAssembly engine are served by the app (`pnpm voice:model` puts them in `apps/web/public/voice/`, not in git; `pnpm web` fetches them if missing), never from a CDN. Kind messages for no microphone, a blocked microphone, silence and failures; Whisper's "thank you" hallucinations in silence are dropped. Hidden when the browser can't record or the files aren't installed. Tested with Chromium's fake microphone: a spoken sentence came back word for word in 4.3 s (3.8 s the second time), with no third-party requests.
- [ ] Voice, next: try it with real kids (Whisper is trained mostly on adult voices; switch to whisper-small or a cloud provider if it struggles); host the model files on the app's CDN when hosting is set up (the HF download is a setup step, not a runtime one); a parent setting to turn the microphone off; a line in the parent consent text that voice stays on the device; check speed on an older iPad and a cheap Android phone.
- [ ] Later, needs design + safety work: friends and sharing (screen 8: game codes, friend requests, parent approval), play-time limits, billing.

### 2D and 3D games (requirement, 2026-11-06)

Every game is either 2D (today's Phaser drawing) or 3D (a new Three.js drawing layer). Both share the same engine-free world: rules, physics, scoring, determinism, QA bots, replays. Step one is "3D look": today's game types drawn as 3D scenes. Free-roaming 3D comes after.

- [x] Approvals: Three.js approved by Matt (pinned `three` 0.186.1, `@types/three` 0.186.0). Matt: no need to wait on Tyler for this work.
- [x] Spike: `packages/sdk/src/three/` draws the shared world in 3D (side-on camera from slightly above, lights and shadows, placeholder solids, `.glb` models with walk/run/jump/fall animations, hills for extra background layers, a 2D canvas HUD with on-screen buttons, pencil-sketch sneak peeks). Models load before the game shows. Reference game `meadow-3d` (Fox Forest's level, Kenney Platformer Kit models) passes QA. Each game's build includes only its own drawing layer (`__SPARK_VIEW__`): 3D games 220 KB gzip, 2D unchanged at 244 KB.
- [x] Manifest: `display.view` `"2d"` | `"3d"` (default 2d, not breaking); `.glb` models in asset packs for 3D games (heroes, enemies, collectibles, hazards, terrain); 2D games and background/ui slots refuse them; QA requires the `__SPARK_VIEW__` build line.
- [x] 3D sounds, music and sparkles: `three/sound.ts` (Web Audio: pack sounds, a beep for slots without a file, looping scene music, starts on the first tap) and 3D sparkle bursts. `meadow-3d` uses three stand-in Kenney sounds (CC0, converted to M4A at -16 LUFS).
- [x] Sound library for built games (Matt uploaded Kenney Digital Audio, Interface, Impact, Sci-Fi and Music Jingles, all CC0): `assets/sounds/` holds 33 curated sound effects (mono M4A, even peaks) and 6 generated music loops (happy, adventure, spooky, space, calm, fast; written by `scripts/lib/music.ts`, no samples), with licenses. `pnpm sounds --in <packs> --music` rebuilds them. The coder agent picks a sound for every `sfx` slot (by what plays it: collectible → pickup, hazard → hurt, blaster → shot..., then the slot's name) and a loop for every `music` slot (its name, then the game's title and things), in plain code, and copies them into launches, 2D and 3D (`packages/coder-agent/src/sounds.ts`). Sneak peeks keep beeps. `meadow-3d` uses library sounds and the adventure loop. Live check: a 3D Jelly Jump launch passed on attempt 1 ($0.36) with a chime for sprinkles, a power-up sound for the spring candy and the happy loop; all three decode in Chromium.
- [ ] Sounds, later: win and lose jingles played by the platform at the end of a game (Music Jingles are uploaded but unsorted: listen and tag which are happy or sad); a real music collection to replace or join the generated loops; animal sounds (barks, meows) and water splashes, which no uploaded pack has; someone should listen to the picks in a real game (they were chosen by name, not by ear).
- [x] Top-down and tap-to-move 3D games lie flat like a board seen from above (64°); characters face where they walk.
- [x] Walk-around 3D games (top-down, tap-to-move) are seen from behind the hero (Matt: top-down wasn't what he asked for): a chase camera behind and above the player, looking ahead, always facing the same way, so the controls and rules don't change. The floor gets a pattern from its slot name (metal, grass, stone, sand, wood, ice, water, tiles; `three/floor.ts`), low walls frame the world, the sky fits the floor, and a gold ring marks the hero. The manual asks for natural item placement, scenery terrain and floor names that say what they are.
- [x] Launched games show a frame of the real game as their picture (QA's mid-play checkpoint, saved by the builder as `cover.png`) on the game's page and in the games list, instead of the drawn placeholder. Older builds keep the drawing.
- [x] Pixel asks where the kid wants to see the game from before it's ready (Matt): "Behind the hero" (like running after them), "From the side" (like a jumping game), "From above" (like looking down at a map), as tap choices. The plan has `flavor.camera` (`behind` | `side` | `above`, required by readiness, a "View" must-have on the plan card); readiness checks the movement fits (side: platformer, auto-runner, flying; behind and above: top-down, tap-to-move) and that behind is 3D. The builder sets manifest `display.camera: "above"` for above (3D walk-around games seen like a board); behind is the default. Simulated kids: dragon → behind, bee → above, fox → side; `pnpm pixel:safety` 50/50.
- [ ] "Behind the hero" for a flying hero (a dragon) becomes a hovering walk-around game; real flying from behind needs the free-roaming 3D type below.

### Game quality: themes, steering, a looks check (plan agreed with Matt, 2026-11-15)

Games should look as good as the kid imagines: "a space station" means walking around a space station built from real 3D pieces, not a gray floor. The look is the platform's job (themes in plain code), not the coder's.

- [x] Space station theme: `assets/packs/kenney-space-station` (26 pieces from the Kenney Space Station Kit, CC0) is both a model pack (consoles, crates, generators, screens, doors for scenery) and the pieces of the `space-station` world theme (`packages/sdk/src/three/themes.ts`): tiled deck, walls with windows, banners and a door, a low rail on the near side, furniture in a strip outside the play area, cool light, dark sky with stars. Manifest `display.theme`; the builder picks it from the plan's setting, title, goal and hero and the floor and scene names (`packages/coder-agent/src/themes.ts`), copies the pieces into launches and prefers the theme's kit for scenery. Sneak peeks stay sketches; a game whose pieces don't load keeps the drawn floor.
- [x] Live check: "Star Station" (an astronaut collecting 15 stars on a space station, aliens patrolling, seen from behind) launched through the real build loop, passing QA on attempt 2 ($0.56). It got the theme, station models for its computer and generator scenery, the space kit's astronaut and alien (themed games prefer the theme's kits on ties) and the space music. The room is drawn with a cheaper material and only furniture casts shadows, so a themed game runs as fast as an unthemed one in QA's software renderer (7 fps there; both flagged minor, like other walk-around games).
- [ ] Walk-around 3D games run at 7 fps in QA's software renderer (side-on 3D: 12): profile on a real phone and speed up if needed.
- [x] Pixel asks "Where does your game happen?" before a plan is ready: `flavor.setting` must come from the kid (said or tapped; a place Pixel fills in itself doesn't count) and shows as a "Place" must-have. Tap choices: for walk-around games, the places with a full 3D world first (from `THEME_PLACES` in the spec, so each new theme becomes a choice), then other places that look good (forest, castle, garden, snowy land, candy land, beach); Pixel may mention once that a close themed place would look extra cool. Simulated kids: walk-around ghost and hamster games were offered "A space station" first (the hamster kid took it); side-view dragon and fox games were offered forest, castle, candy land. `pnpm pixel:safety` 50/50.
- [x] QA looks check: for launches, the vision judge also scores the look (0-10 from place, characters, scenery, arrangement, polish, with strict anchors) in the same call, with up to 3 concrete notes; plain code counts what the platform gave the game (models, scenery, theme; `packages/coder-agent/src/looks.ts`). A launch that passes but scores below 7 gets one extra "improve-looks" attempt, on top of the 3 fix attempts: keep every rule, add scenery as decorations (terrain entities with no behaviors, which nothing bumps into, so they can't trap anyone) along the side and far edges, never between the camera and the hero. If it breaks anything or looks worse, the build keeps the working version (its screenshots are set aside so they can't become the cover). Looks never fail a game. Scores are in each attempt's build log. Live runs on a meadow launch showed why each rule exists: solid scenery let the fox trap the bunny (kept the working version), a giant decoration near the camera hid the bunny (kept), and the final version went from 6 to 7 with a hollow log, plants and mushrooms ($0.80 for the whole build). Calibration: the space-station launch scores 7, the bare meadow 6.
- [x] Walk-around 3D games without a theme get rolling hills on the horizon (no more half a screen of empty sky from behind the hero), and the chase camera doesn't look past the far edge.
- [ ] Show looks scores in the kid-test report and the benchmark results (they're in the build logs today).
- [ ] The looks attempt rarely rearranges collectibles (the meadow's carrots stayed in rows); try a plain-code scatter for collectibles placed in a grid, or a stronger note.
- [x] Looks benchmark: `pnpm bench:looks` builds 15 kid ideas (`benchmark/looks/ideas.json`, written as a kid answers after Pixel's place and view questions) as 3D launches and writes a gallery (`benchmark/LOOKS.md`, pictures in `benchmark/looks/<date>/`) with each game's looks score, the judge's notes, model and scenery counts, tries and cost, compared with the last run; `/admin/looks` shows the runs. Benchmarks stop at the first billing or key error. First run (2026-11-15): 12 of 15 built, mean looks 4.7/10, none at the bar, $15.14 (about $1 a game: most got the looks attempt). What it showed, most common first:
- [x] Side-view games look empty (7 of 12): 3D side-view games now get a backdrop picked from the kid's place (`display.backdrop`: forest, jungle, castle, snow, beach, space, meadow, sky; `packages/sdk/src/three/backdrops.ts`, picked in `packages/coder-agent/src/backdrops.ts`): rows of kit models behind the level (trees and pines, palms, castle walls and towers, floating space rocks), clouds, planets and stars. Same frame rate in QA. Measured (`benchmark/looks/2026-11-15-backdrops`, 5 of the 9 side-view games before the API credit ran out): mean looks 4.4 → 5.6 on the same games (fox 5 → 7, monkey 5 → 6, penguin 4 → 5, dinosaur 3 → 5, knight 5 → 5), $3.96. Still to measure: dragon, unicorn, owl, rocket. Camera framing for tall screens is still open.
- [ ] Characters kids asked for have no model (owl, dinosaur, unicorn, ghost, mouse, shark, snowman, seagull, seashell): add packs (more Kenney kits or others), then re-run. The judge is now told which model words exist, so it stops suggesting renames that can't help.
- [ ] Placeholder terrain reads as unclear blocks (brown boxes, blue slabs, a mauve floor): match common terrain names to kit models more often (tree, bush, rock, pond, wall), and give ground a sensible default colour for the setting.
- [x] A colour alone no longer picks a model (a "green-dragon" got the green blob character), and the blob is no longer listed as a dragon, matching what Pixel tells kids; the dragon game failed spec-match for that.
- [x] A run that stops on a billing or key error still saves the games that finished; gallery comparisons use the same games only; a new build of a game clears its older attempt folders, and the gallery takes the delivered attempt's screenshot (a stale one from an earlier run was showing).
- [x] A spec scenario that counts its own steps can outrun the game (Matt's "Star Dragon" sneak peek failed 3 times: the dragon started on a star, so the game was won one teleport early and the scenario waited for a star that never came). QA's scenario runner now goes straight to the scenario's check of how the game ended once the game is over, skipping mid-game checks it predicted; a game that ended the wrong way still fails. The web app's server log now has a line per build step (started, each stage and attempt, passed or FAILED with QA's main reasons), and the build screen's polling no longer floods it.
- [ ] Re-check: two benchmark launches failed because the win was never declared in a spec scenario (rocket: win after level 2; hamster: win after 20 seeds); look at the scenario or the game in the build logs.
- [ ] More themes from kits we have: castle (Castle kit), forest or meadow and farm (Nature kit), planet surface (Space kit); side-on games get themed backdrops too (today themes dress walk-around games only).
- [ ] Characters kids ask for that have no model yet (dragon, knight, unicorn, dinosaur): more packs; later on-demand generation (Tripo, Meshy) for the hero only, with a safety check.
- [x] Model comparison, first pass (2026-11-23, the 2026-11-10 ideas): OpenAI gpt-6.1-terra 9/10 at $0.16 per passed launch, gpt-6.2-sol 7/10 at $0.46, Claude Opus (older code) 8/10 at $0.98 (`benchmark/results/openai-bench-2026-11-23.md`). OpenAI client in `packages/model/src/openai.ts` (`--model gpt-*`). Gemini was also measured, then removed (Google's terms rule out kids' apps).
- [ ] Cut Claude spend with caching (Matt: later, after the kid test). Today only each call's system prompt is cached, for 5 minutes (`AnthropicModelClient` in `packages/model/src/model.ts`). (1) Cache the growing conversation too (a breakpoint on the last message), so fix attempts, edits, Pixel's chat and the Director's rounds re-read earlier turns at the cache price instead of full input price (estimate 5-15% off builds that need fixes). (2) Give the builder's agent manual (~30K tokens, the same for every build) a 1-hour cache: builds more than 5 minutes apart each pay ~$0.15 to write it again; a 1-hour write is ~$0.24 once an hour. Measure with a build log's cache reads/writes before and after (one build, ~$1).
- [ ] Model comparison, again once the journey is built (Matt: parked until then): today's code, Claude Sonnet 5.5 and Opus, gpt-6.1-terra, more ideas, and QA judged by a fixed model so a coder never judges its own games.
- [ ] Modular Space Kit (uploaded; corridors, rooms, gates): a second station look, or bigger multi-room levels later.
- [ ] 3D renderer, rest: check flying and auto-runner; power-up looks; real-art HUD icons; phone frame rate.
- [x] The builder makes 3D games: the build loop sets `display.view` from the plan's `flavor.view` (`withSpecView`), and a 3D launch gets models picked by slot kind and name (`pickModels`, plain code, no model calls) copied into the game with the texture and license (`attachModels` in `writeGame`). Sneak peeks stay sketches. The web app serves `.glb`.
- [x] Model pack: `assets/packs/kenney-platformer-3d` (25 Kenney Platformer Kit models with a catalog of kinds and words, shared texture, CC0 license; 1.4 MB).
- [x] More 3D kits: people (7 animated characters converted from Kenney's FBX packs: boy, girl, skater boy and girl, cyborg, zombie boy and girl), Cube Pets (24 animated animals), Castle, Nature and Space kits, each its own pack under `assets/packs/` with `index.json` (search order, fallbacks). The matcher searches all packs; on a tie a pack the game already uses wins. Rigged people are sized by height and drawn 1.6x their box; "run" animations play.
- [ ] Shrink the people models (~0.8 MB each: every file repeats the shared animations); add Space Station / Modular Space pieces; a dragon, a knight in armor and lava are still missing.
- [x] Pixel: the plan has `flavor.view` (`2d` | `3d`); Pixel sets 3D unless the kid asks for a flat, drawn, pixel or retro look; the ready card shows "Look: 3D". Not part of edit drift (a look change is an edit, not a new game).
- [ ] Coder manual and examples: how to build a 3D game; at least two 3D reference games; `manual.test.ts` covers the new options.
- [ ] QA for 3D: smoke and frame rate in headless Chromium, vision judge told about 3D views, bundle size check.
- [x] Live trial: Lava Knight in 3D passed QA on attempt 1 as a sneak peek ($0.41) and a launch ($0.30), cheaper than the 2D builds of the same plan (`benchmark/results/pixel-trial-2026-11-04.md`).
- [x] Framing of side-on levels on a tall screen (2D and 3D): the world camera may look `GROUND_BAND` (220 px) below the scene in platformer and auto-runner games, and both renderers fill that strip with a darker shade of the lowest ground, so the level sits above the on-screen buttons. QA's screen checks use the same camera. The manual asks the coder to use the height for platforms and coins.
- [ ] Later: free-roaming 3D (third-person camera, 3D movement and physics, touch camera controls, QA bots that navigate in 3D) as its own game type.

### Build plan (agreed with Matt, 2026-11-22; see PLANNING.md section 10b)

**Stage 1: a Game Director, so the first build is good**

- [x] Game design document format (`packages/spec/src/game-design.ts`, example `packages/spec/examples/designs/star-dragon.json`): concept; look (view, camera, mood, theme or backdrop, ground); hero; things with roles, behaviors and sizes, named for the model library; rules with numbers and spawning; levels with layout, counts, difficulty and their own win; up to 3 custom rules; up to 6 checkable promises; what's not possible. Validated with zod plus a check that it agrees with itself (every id it uses is defined).
- [x] Game Director agent (`packages/coder-agent/src/director.ts`): reads the plan, the kid's messages, earlier answers and age; writes the design or one to three questions for the kid with tap choices (must design on the last round); knows the engine's blocks and built-ins, the model library, themes and backdrops. Live on three benchmark ideas: a design in one call each, $0.06-0.10, 0-2 custom rules, per-level wins. Not wired into the app or the build yet.
- [x] The builder follows the design: the design goes in the builder's request (use its ids, each level's layout, counts and win, its rules and spawning; write exactly its custom rules; keep its promises; a sneak peek builds its first level), and its look sets the view, camera, theme or backdrop (`withDesignLook`). `pnpm bench` and `pnpm bench:looks` take `--director` to design every idea first.
- [x] QA tests the design's promises: QA's scenario writer gets the design's promises (except how it's won, which the rule check plays) and writes one scenario each.
- [x] First Director benchmark (2026-11-22, `benchmark/looks/2026-11-22-director/`): 9 of 15 games finished before the API credit ran out ($12.49). Looks went up on the same 9 games, 5.1 → 5.8 (two games at 7), but only 5 of 9 passed QA, against 8 of 9 before, and builds cost about 30% more. None of the 4 failures was a broken game:
  - 2 were a QA bug: the rule check used the game's win rule on level 1, but the Director gives each level its own win. Fixed: the rule check now plays level by level, each by its own rule (`packages/qa/src/scenarios/rule-check.ts`). Re-run on the same builds, knight-castle passes QA, and fox-flag's rule check passes.
  - 2 were promise scenarios that guessed wrong: they collected 9 bones when 10 move to level 2, and about 21 goldfish when 20 do. A third (fox-flag) teleported the fox below the level, past the brambles that take the life.
- [x] Scenarios can finish a level reliably: a `finishLevel` step that plays the current level's win rule in plain code (like the rule check) until the next level starts, so promise tests about later levels never count by guessing. Tell the writer to use it and to teleport only inside the level. Done: `{ "do": "finishLevel" }` (`packages/qa/src/scenarios/run-scenario.ts`); the rule check is now a scenario of `finishLevel` steps, so both share one way of playing a level; `docs/qa/scenarios.md` tells the writer to use it and to teleport only inside the level. puppy-bones' pond promise, rewritten with it, passes.
- [ ] Re-run `pnpm bench:looks --director` on all 15 (about $20) once there's credit. Target: 90% first-build pass, fewer tries, and looks above 5.8. Then turn the Director on in the web app's real builder.

**Stage 2: a guided Pixel** (no sneak peek: the first build is the real game, decided 2026-11-22)

- [x] Card steps (`packages/pixel/src/guided.ts`, plain code): kind of game, hero, place, goal (with how many), friends and dangers, how you see it; each with "Something else" (voice or text, through Pixel's model and safety checks) and "Surprise me"; ages 5-7 get the first four and the rest picked for them. Cards come from what the model library, backdrops and themes do well today, in one list. Taps fill the plan directly, then the readiness check. Done: 5 kinds, 14 heroes, 9 places, goals with the place's own thing to collect, 13 friends and dangers; every all-surprise game is ready (600 tested); words for the kind or goal come back as `needsPixel` for Pixel's turn.
- [x] Kid card screens on the game page: big pictures, Pixel reads each question aloud; free chat stays as "Tell Pixel more". Character pictures rendered from the 3D models by a script. Done: new games (without a starter idea) open on the cards (`apps/web/src/components/guided-view.tsx`, `apps/web/src/kid/guided.ts`); each tap is a small form that saves the answers and the plan; words go through Pixel's turn (if Pixel steers away, the step is asked again); `pnpm cards` renders the 25 model pictures; places and kinds use big emoji for now; the cards name the game ("Fox's Forest Adventure") until the Director does. The People cards (knight, princess, superhero) were dropped: the library's people look like grown men in t-shirts, so three more cube animals took their place.
- [x] The Game Director in the app: after the cards it designs the game; its questions show as one round of tap cards; then a game card ("Ruby the fox jumps through the forest...") with "Build my game!". A scripted Director stands in for development and tests. Done (`apps/web/src/kid/director.ts`): the ready screen's "Looks good!" runs it ("Pixel is checking…" while it works); its first question shows as tap cards plus the kid's own words; then the game card shows its idea. It reads the plan again when the plan changes; if it fails, the game is built from the plan alone. The real Director runs with `SPARKPLAY_BUILDER=real`; the stand-in asks how tricky the game should be and sketches a design in plain code.
- [x] One build, no sneak peek: Build makes the real game from the design. Drop the sneak-peeks-per-game allowance; launches per month, parent approval and edits stay; old sneak-peek games keep working. Done: "Build my game!" launches straight from a draft with the design (builds keep it in a new `design` column, migration 0008, and the real builder passes it to the build loop; parent-approved launches carry it too). A launch is version 1. The sneak-peek code stays for older games.
- [x] A more fun wait: progress follows the real build steps (designing, building, testing, making it look good); play with the hero card meanwhile. Done: a "Making it look good" step (the real builder reports it when a working launch gets its looks attempt), and the kid's hero card hops and sparkles when tapped, counting the hops (`hero-buddy.tsx`).
- [ ] Needs API credit: one live run from start to finish; Pixel on a smaller, faster model and re-run `pnpm pixel:safety` (~$1); the 15-game Director benchmark (~$20).
- [ ] Kid test after stage 2.

**Stage 3: looks good for anything**

- [x] Terrain always gets kit pieces that fit the place (`groundFor` in `packages/coder-agent/src/models.ts`): terrain is matched on specific words only ("ice", "stone", "grass"), not generic ones ("ground", "floor", "wall", "platform"); ground with no specific model gets the place's piece (side view: grass blocks in a forest, jungle or meadow, snow blocks in the snow, clouds only for cloud or rainbow games, bricks in a castle, metal decks in space, planks on a beach; walk-around: hedges, castle walls, station walls, rocks); streets are stone. Scenery filed as terrain that isn't named as ground keeps its shape. Seen on the real knight game: its castle road was grass blocks, now castle bricks.
- [x] Scattered, glowing collectibles: in 3D, collectibles glow softly (an additive glow sprite behind them), bob gently and, as models, spin, all in the drawing only (`packages/sdk/src/three/view.ts`, a drawing clock the game never reads); the agent manual tells the builder to place them in arcs over jumps, trails and small clusters, never neat rows (the Director already plans "trails and clusters"). Seen on `meadow-3d`.
- [x] Side-view camera framing: no empty band at the bottom or empty sky. In 3D side-on jumping and running games without spawners, the view moves in to fit the level (from 200 px above the highest platform or item down to the ground, at least 60%), following the hero; pointers are mapped back through the framing, so taps land where they touch (`packages/sdk/src/three/framing.ts`). The strip under the scene is more rows of the level's ground model, darker each row, instead of a flat box. Seen on `meadow-3d`, the knight game (which was zoomed off its hero until the framing followed the hero sideways) and the fox game.
- [x] Style layer: mood presets (cozy, spooky, bright, pixel art) for shading, outlines, palette, lighting and music. Done: `display.mood` (bright, cozy, adventure, spooky, calm, silly, space; the Director's moods) and `display.pixel` in the manifest; in 3D each mood sets the light (sky, ground and sun colors and strength), tints the sky and fog, and outlines characters and things (not ground) in a flat color at a fixed screen width, so library models, generated characters and shapes look like one game (`packages/sdk/src/three/moods.ts`); pixel art renders at 30% resolution with sharp pixels. The builder sets the mood from the Director's design, else from the kid's words (place first, then story; `pickMood`), and the music loop follows the mood unless the music slot names one. `meadow-3d` is `bright`.
- [x] Shrink generated characters for games: `pnpm shrink` (`scripts/lib/shrink.ts`, glTF-Transform, approved by Matt) turns Tripo's model plus four animation files (about 100 MB, ~450,000 triangles, 2048-pixel textures) into one file of about 0.5 MB per character: all four animations in it, 6,000 triangles, 512-pixel WebP textures, plain glTF extensions three.js reads without a decoder. Rigged models (people and creatures) now keep their own proportions in 3D games instead of being stretched to their box (`riggedHeight`), so a long dragon keeps its shape; Kenney's rigged platformer characters look the same, a little narrower where they were stretched. Tried in `meadow-3d` with each dragon as the hero (QA passes; `benchmark/tripo/2026-11-23/in-game.png`). A realistic dragon (`pnpm tripo --style realistic`) reads as a dragon at once and rigs the same, but doesn't match the Kenney library.
- [ ] House-style decision (toy or realistic; Matt), then: a better Tripo prompt for that style (the toy dragon's cube head hides that it's a dragon), a no-rig path for legless creatures (the snake), and a `generated` model pack the game builder can pick from (the shrunk models are committed in `assets/generated/models`; the world player already uses them).
- [ ] Generated characters: Tripo or Ludo test on the benchmark's missing characters (animals, rigging, code animation fallback); then generate what's missing in one house style with safety and lookalike checks and a shared library.
- [ ] 2D path with generated sprites (image model; provider needs Matt's approval).
- [ ] Kid test after stage 3; target looks 7/10 or more.

**Stage 4: worlds like Tyler's Hometown Pals**

Started before the rest of stage 3 (Matt, 2026-11-23: "make Tyler's game for any kid's request").

- [x] Analyze Tyler's game and write the world format: `docs/worlds/hometown-pals.md` (the systems and the data each reads, why it's impressive, the guided questions worlds need); the world description (`packages/spec/src/world.ts`: lands with areas, portals, pets and wild pets, homes with rooms, furniture, pick-ups, activities from seven templates, shop, levels; validation for lands you can't reach, unknown names, prices); the world designer's instructions (`docs/worlds/world-designer.md`, the Director's future system prompt).
- [x] Worlds extensibility test: `pnpm worlds:check` (`packages/coder-agent/src/worlds.ts`) checks Tyler's world and five far-off kids' worlds (`benchmark/worlds/`) against the format and the model library and writes `benchmark/WORLDS.md`. All 6 fit; templates missed cooking, riding a pet and sledding; only 22-43% of each world's things have a real model (furniture and homes nearly none), so art is the blocker.
- [ ] Run the extensibility test with the real Director: it designs the same five ideas from `docs/worlds/world-designer.md` alone (needs API credit), then `pnpm worlds:check`; fix the designer page or the format where it fails.
- [ ] Free Kenney kits for worlds (Matt uploads them, as with the sound packs; their site needs a person to press Download): Furniture Kit, Fantasy Town Kit, City Kit (Suburban), Holiday Kit, Food Kit, Pirate Kit, Survival Kit. Then re-run `pnpm worlds:check`.
- [ ] An art family for worlds (Matt's call): more free Kenney kits in one style (furniture, town, holiday, food, pirate, survival), generated models for what no kit has, or a licensed pack; measure each step with `pnpm worlds:check`.
- [x] World player prototype in our engine (Three.js): `packages/world` runs any world description: a seeded layout per land (areas, scenery, portals, the starter home, pick-ups, wild pets), walking with keys or a joystick, a pet that follows, pick-ups that pay coins and XP, wild pets to make friends with, portals that open by level, and a home to walk into with furniture. Things without a model get stand-in shapes; characters without animations bob and sway in code (so legless creatures need no rig). Each land has a sky (`sky` in the world format: day clouds, sunset, night stars, space, underwater light rays and bubbles, candy clouds, falling snow; cool light for snow, night, space and the sea), a painted ground with worn paths to every area, portal and the home, scenery in clusters, and a camera low behind you that shows the horizon. `pnpm world --world <file> [--shots]` builds a world (generated models first, then real library models) and walks it in headless Chromium. Tried on the mermaid reef: with only the library, 12 of 54 things had a model; after Tripo made the rest, 53 of 54 (`benchmark/worlds/shots/`).
- [x] Art for one world with Tripo: `pnpm tripo --world <file>` makes a world's missing things, most noticed first, unrigged, four at a time, about 20 credits each; `name:description` names a model for the world and tells Tripo more. The reef took 54 models and 1,140 credits (745 left), including redoing the characters: the cube-pet style made a mermaid, an octopus and a seahorse into boxes with eyes, so characters now ask for a recognizable shape and props say which world they're for. The shrunk models are committed in `assets/generated/models` (private repo, development only: Matt is on Tripo's pay-as-you-go plan; the paid plan licenses them commercially).
- [ ] World player, next: sizes per thing still need work (giant arches, uneven furniture), decorating (place, turn, remove furniture), the shop, timed activities (catch, find, race), saving progress, sounds, and phone testing. Then compare with Tyler's build and choose Godot or our engine.
- [x] Guided cards for worlds, part 1 (`packages/pixel/src/world-cards.ts`): seven steps (your world, you, your pet, your home, what you collect, a secret place, something fun; 5-7 year olds answer the first four), each offering only things the world player can draw with real art (a test checks every thing a card can put in a world), with surprise, two picks for fun things and "That's it", and the kid's own words matched to a card until Pixel's model reads them. `worldFromAnswers` turns the answers into a world in plain code (a stand-in for the Director): the place as the first land, the secret place as the second (level 2), you, your pet and two more starters, wild animals, your home and homes to buy, the coins, the fun things, shop and levels; 300 random answer sets all fit the format. `pnpm cards` renders the world cards too (generated models included). The crystal, moon, dragon and unicorn were remade with the newer prompts (80 credits; the cube-pet ones read as boxes with eyes).
- [x] Picture rounds, part 2 (`packages/pixel/src/pictures.ts`): rounds of 3 pictures, tap one or ask for a change (ready-made buttons or words, up to 120 characters), at most five rounds; a `PictureProvider` interface; `picturePrompt`, what an image model will be asked for (always a 3D game screenshot in the world's look, from behind the kid's character, with their place, sky, pet, home and things; no text, real people or famous characters); a world `look` (stylized, toy or realistic). The dev provider (`devPictureProvider` in `packages/coder-agent/src/world-pictures.ts`) builds the world from the cards and every change so far and pictures it with the world player from three framed views (about 7 seconds, no image key); a change that names a card switches it ("a dragon instead"). Seen on the way: props are now sized by their largest side (a flat campfire was drawn huge).
- [x] Gemini picture provider, built (Matt chose Gemini): `geminiPictureProvider` (`packages/pixel/src/pictures-gemini.ts`) draws a round with Gemini's image model; the kid's change has personal details removed and is checked first (unsafe changes become a safe version of the idea); every picture is checked before a kid sees it (no text, real people, famous characters, scary things) and redrawn once if it fails; a change starts from the last picture so the rest stays. `pnpm pictures` draws a world's round to compare; the web app uses it with `SPARKPLAY_PICTURES=gemini`. Gemini text client (`packages/model/src/gemini.ts`, REST, no new dependency) behind the same interface as Claude, so `--model gemini-*` works for the builder and benchmarks.
- [x] Gemini tests (key in as `gemini_api_key`): `gemini-2.5-flash` and `-pro` answer 404 for new keys, so the text model is now `gemini-3.8-flash` (pro: `gemini-3.1-pro-preview`). `pnpm pictures --check` passes. Reef pictures ($0.28 for six) look far richer than the world player's but promise more than it can build (`benchmark/pictures/2026-11-23/mermaid-reef-compare.jpg`). Builder benchmark on the 2026-11-10 ideas: 3.8 Flash 9/10, $0.11 per passed launch, 32 min; 3.1 Pro 8/10, $0.69, 22 min; Claude (11-10, older code) 8/10, $0.98, ~30 min (`benchmark/results/gemini-bench-2026-11-23.md`; Gemini prices unconfirmed).
- [ ] Picture follow-ups (from the Gemini test, Gemini since removed): (1) done: Gemini's real prices recorded in the write-up; (2) "make it night" barely changes a picture: every round-2 picture starts from round 1's first, and the prompt still says "a day sky" and "soft natural light" (`packages/pixel/src/pictures*.ts`); (3) check Flash games with Claude's QA judges (the coder and its judges were the same model); (4) a fresh Claude run of the same ideas on today's code (~$8) for a fair comparison; (5) Pro's Mario redirect ("two jumping frog brothers saving a candy kingdom") keeps the franchise's setup: add to the franchise rule's test cases.
- [x] Google's terms checked (2026-11-23): the Gemini API and Vertex AI both forbid use in anything likely to be used by under-18s, so Gemini is removed. OpenAI allows minors with a parent's consent; Anthropic allows products serving minors with safeguards (child-safety measures, a public COPPA statement, telling users they're talking to an AI).
- [x] World journey in the web app, part 3: `/worlds` (a kid's worlds and "Make a world", also on the Create page) and `/worlds/[id]`, which moves through the world cards, picture rounds (Pixel draws, the kid taps a picture or asks for a change), building and the world playing in its sandboxed frame (`apps/web/src/worlds/worlds.ts`, `components/world-view.tsx`; drawing and building run in the background while the page refreshes). A `worlds` table (migration 0009) keeps the answers, changes, rounds and the built world; built worlds are stored and served like games' bundles, pictures from `/world-pictures/<id>/`. A world never carries the kid's name (no personal data inside games). e2e: a 7-year-old makes a reef world with four cards, asks for "Make it night", picks a picture and the world runs (`benchmark/worlds/shots/journey-*.png`).
- [ ] World journey, next: allowances for worlds (how many per month), the parent area listing worlds, saving progress inside a world (coins, friends, furniture), editing a world after it's built, and the real picture provider and Director (need keys).
- [ ] Before launch: move to Tripo's paid plan (Matt), which licenses generated models commercially; until then they're for development in this private repo only (`assets/generated/README.md`).
- [ ] Measure Tyler's Godot web build (download, phone load time, frame rate) and check the ithappy license for kid-made games (needs Tyler).
- [ ] By-hand builder mode (place and decorate); the Director designs worlds.

**Kid test: critical path** (Matt, 2026-11-24: finish the journey so real kids can test it; the first test will likely ask for something we've never built, so "Make my own" must work end to end. Everything else in Stage 4b waits.)

- [x] 1. Picture → animated 3D character works (2026-11-24): an OpenAI picture of the character alone, then Tripo image-to-model, rig, idle and walk; about 2.5 minutes and 75 credits plus $0.04, and the model follows the picture closely (`benchmark/tripo/2026-11-24-image-to-model/`). Downloads must be retried (one dropped).
- [x] 2. Games use a made model: the builder takes `made` models (`MadeModel` in `packages/coder-agent/src/models.ts`: a GLB with the kinds and words it answers to). The kid's hero always takes the player's slot; other made models (a friend or a danger) are matched by their words before the library; files land in `public/models/made/`. `buildGameFromSpec`, `writeGame` and edits pass them through. Checked with the real picture-made mermaid as the hero of a 3D reference game.
- [x] 3a. The character maker (`makeCharacter` in `packages/coder-agent/src/characters.ts`): the picked picture → Tripo image-to-model, rig, idle/walk/run/jump (downloads retried) → one shrunk GLB; `characterPicturePrompt` asks for a full-body, original character on a plain background. The shrink code moved into the package (`shrink.ts`) and its tools became package dependencies (Matt approved).
- [x] 3b-c. Make my own hero in the app: the hero step's last card is "Make my own" (`MAKE_OWN` in `guided.ts`, never a surprise); the kid says (voice) or types their hero, Pixel checks the words like any words for a step, then a round of three pictures is drawn (`characterPictures` in `pictures-openai.ts`: the character alone, full body, original look; Claude checks pictures when its key is set); the kid picks one or asks for a change (up to five rounds) and carries on while the 3D character is made (`apps/web/src/kid/made-hero.ts`, `SPARKPLAY_CHARACTERS=tripo`). The build runner asks for a game's made models when its build starts, waiting for one still being made, and the real builder passes them on. The plan and building screens show the picked picture. Browser test: a 7-year-old makes a purple cloud dragon. Still to do for the test: try it live with OpenAI pictures and Tripo end to end in the web app.
- [x] 4. Make my own world (2026-11-24): the place step's last card is "Make my own"; the kid says or types their world, Pixel checks the words, and three pictures are drawn with the kid's hero in them (`ownWorldPictures` in `pictures-openai.ts`; a made hero's picture is passed as a reference, so it's the same character). The kid picks one or asks for a change; the plan card shows it. The build uses the kid's words as the setting (backdrops and themes follow them). The hero and the world share one module (`apps/web/src/kid/made.ts`). Live: a made robot stays the same character across three candy-island pictures (`benchmark/pictures/2026-11-24-make-my-own/`). Building the world itself from the picture (explore games in the world player) is part 2c.
- [ ] Top up the Anthropic account (Matt): Claude has no credit (seen 2026-11-24), which blocks Pixel, the builder and the Director for the rehearsal; the picture checks fall back to OpenAI until then.
- [x] 5. One path: `/worlds`, "Make a world", the world screens, the world-picture route and the web app's worlds module are gone (2026-11-24); worlds are a step in making a game. The `worlds` table stays (no data dropped) for "My worlds" later.
- [x] 6. Rehearsal (2026-11-24): everything real, one 8-year-old with a made-up robot hero and candy island; it works end to end with no page errors, the kid's robot is the game's hero, game live in about 12 minutes, build $1.51 plus about $0.26 of pictures and 95 Tripo credits (`benchmark/results/rehearsal-2026-11-24/`). Safety eval before it: 50 of 50.
- [ ] 7. Make the built world look like the kid's world picture (the rehearsal's biggest gap; decided 2026-11-24, PLANNING.md: generate the look from the picture, not hand-made kits; up to 3 made things per world):
  - [x] 7a. Check the idea (2026-11-24): from the rehearsal's candy-island picture, OpenAI drew a character-free backdrop of the same world (12 s) and a ground texture that tiles with no seams (8 s), about $0.08 for both (`benchmark/pictures/2026-11-24-world-look/`).
  - [x] 7b. Engine (2026-11-24): pictures in 3D games through the standard slots (`packages/sdk/src/three/pictures.ts`, `view.ts`): side-on, the first background layer with a picture is a far painting behind the level, drifting by its `parallax`; walk-around, the first layer's picture is the floor and a later one the sky around the play area; terrain blocks with a picture are covered with it, and so is the ground band. Manual (`blocks.md`) and example: Meadow Hop 3D's backdrop is a picture. Checked with the candy backdrop and ground behind the made robot.
  - [x] 7c. Read the picture (2026-11-24): `readWorldLook` (a picture-reading model; Claude in the app) gives the sky, ground, mood, what to collect and up to 3 standalone things; `pictureColors` takes the palette from the pixels (sharp). In `packages/coder-agent/src/world-look.ts`.
  - [x] 7d. Draw and make (2026-11-24): `drawWorldArt` draws the backdrop and ground from the picture (JPEGs); `makeWorldThings` uses the model packs only when one model has the whole thing (a "lollipop tree" is not the packs' tree), then things earlier worlds made (`WorldLibrary`), else draws the thing alone from the picture and makes it (`makeCharacter` with `rig: false`), adding it to the library. The builder dresses 3D launches with `withWorldLook` / `attachWorldLook` (a backdrop slot first, a floor slot for walk-around games, terrain covered with the ground, no hand-made kits). Live: the whole look of the candy island in about 2 minutes, $0.012 of Claude and 90 Tripo credits (`benchmark/pictures/2026-11-24-world-look/`).
  - [x] 7e. Build with it (2026-11-24): picking a world picture reads its look at once (`chooseWorld` in `apps/web/src/kid/made.ts`; Claude when its key is set) and puts it on the plan (`withPlaceLook`: the world's own thing to collect, and a note listing its things for the Director and builder); its art is drawn and its things made in the background (things only with `SPARKPLAY_CHARACTERS=tripo`; shared library in `apps/web/.data/library`, `SPARKPLAY_LIBRARY_DIR`). The build waits for it (`madeFor`): the made things are matched to the level's slots by their names and the art dresses the game (`withWorldLook`).
  - [x] 7f. The ready worlds through the same pipeline (2026-11-24): `pnpm world-looks` drew each ready place's picture, backdrop and ground into `assets/looks/` (11 places, about $1.50 with redraws); the build loop uses the kid's world's look, else the ready look for the plan's setting (`readyWorldLook`), for every 3D launch. The ground is drawn as the world's named ground (the picture alone drew snow as sand). Things come from the model packs.
  - [x] 7g-1. Rehearse a made world end to end, as an explore game (walk around, behind the hero, made hero and world, all real; the hero walked around in the built game). Done: `benchmark/results/rehearsal-explore-2026-11-24/` (12 min to live, build $1.33, 155 Tripo credits). It found and fixed: a made thing matched on one shared word (the candies became candy cane arches; now the slot must name the thing itself or two of its words, `madeModelFits`); Pixel's generated pet models never reached games (the builder now searches `assets/generated/models`); the shared library only gave a world the 3 things read from its picture (now every library thing goes to the build, matched only where a slot names all its words); walk-around terrain was covered with the floor picture and vanished (now only side-on platforms are); no ground between the walls and the sky ring (now the floor's picture goes out to it, with haze in the sky picture's bottom color).
  - [ ] 7g-2. The place cards still show world player screenshots, which no longer match the built look (show a built game's frame instead); town, forest, jungle and meadow backdrops look alike.
- [x] 8. Small fixes from the rehearsal: the Director's game card shows the kid's world picture (not the placeholder thumbnail); in a made world, "Collect stars" becomes the world's own thing from the kid's words or picture (`withPlaceLook`).
- [ ] 9. Knockback when the player is hurt (explore rehearsal): a hit gives 1.5 s of safety but leaves the hero on the bee, so a kid holding a direction loses all 3 lives in about 3 s. Push the hero away from what hurt it (walk-around and side-on), keep it deterministic, update the manual and check QA's replays and fairness layer.
- [ ] 10. Landscape games on computers (needs Matt's decision): games are portrait everywhere, so on a laptop (the most common platform) or a sideways tablet an explore game is a narrow strip with black sides. Walk-around 3D games at least could fill a landscape screen.
- [ ] 11. A made world's collectible as a model: the world's "collect" (candies) has no pack model and shows as a gem shape; make it like the world's things when no pack or library has it (counts toward the 3).
- [ ] 12. The built world much closer to the picked picture (Matt, after the explore rehearsal: "very far off"). The game is a flat walled box with a few things on it; the picture is a shaped scene (cliffs, paths, a river, islands), seen from low down, all in one style. Steps: (a) a picture-match judge (Claude compares the picked picture with frames from walking the built game, 0-10) so every change is measured; (b) a spike: OpenAI draws the world as a diorama in the picture's style and Tripo makes it one model the hero walks on (vendors already cleared). Done 2026-11-24 (`benchmark/results/diorama-spike-2026-11-24/`): the picture-match score goes from 3/10 (the built game) to 4-6/10; the dioramas keep the picture's landmarks, but things up close are blurry, the top is bumpy (10-19% flat), and one diorama is one small island; Step 1 done: the picture-match judge (`pnpm picture-match`, and in `pnpm bench:looks` for games set in a ready world; a game keeps its picture in `<game>/look/`). Step 2 done: walking on a shaped ground with Rapier (`scene.ground`, `packages/sdk/src/runtime/ground.ts`, reference game `hill-3d`, `bakeGround` in the coder agent reads a ground from a land model); the candy diorama as a game's ground scores 5/10 against 4/10 for the flat game (the judge: "one cramped corner of the island"). Follow-ups: serve Rapier's WebAssembly as one shared, cached file (1.6 MB gzip downloaded by each ground game today, and a 4.3 MB chunk in every built game's folder even when unused); check the frame rate on a real tablet (QA's software renderer: hill-3d 6 fps, meadow-3d 11); the build doesn't make dioramas or grounds yet (step 3 puts the pieces on the land and wires the diorama into the build); pets and things placed off the land stand at height 0. (c) if that falls short, read a layout from the picture (paths, river, edges, big things) for the world player, a low camera on a landscape screen, everything visible made in the picture's style, a real 360 sky. Picture-to-world services checked 2026-11-24: **World Labs Marble** (closest match, about $1.26 a world, splats plus a collider mesh, Spark renders it in three.js) can't be used on its standard terms: section 1.12(b) makes us bind the app's end users to its 18+ age rule (1.3), and California's Age-Appropriate Design Code counts as a high-risk use needing its written OK (1.11(b)); only a signed order form, which overrides the terms, could allow it. **Tencent HY-World 2.0** (self-hosted, 4-8 big GPUs) is allowed on conditions: no EU, UK or South Korea (outputs included), under 1M monthly users, tell users who provides it and that Tencent isn't affiliated, label generated content, Hong Kong law. **Blockade Labs Skybox** is sky only (users 13+).

**Stage 4b: one make-a-game journey** (agreed with Matt, 2026-11-23; every game has a world, so there is no separate world flow. Decisions in PLANNING.md)

- [x] One flow, part 1: the guided game steps are now kind of game → how you see it (every age, only when more than one view fits) → how you win → hero → friends and dangers (8+) → place. One "Collect stars" card; the place swaps in its own thing (mushrooms in the forest, keys in the castle). Friends and dangers aren't limited by the place any more (they're picked first). `packages/pixel/src/guided.ts`; unit tests and the browser test follow the new order.
- [x] One flow, part 2a: ready-world cards. Every place is a ready world (`world` on each place in `guided.ts`; jungle, beach, meadow and sky islands added to `WORLD_PLACES`, plus the reef and town as places); the place step shows each world's world player picture (`pnpm cards` renders `world--<id>.jpg`). Outer space is for side-on games, the space station for walk-around ones (same world). The pictures are plain and three green worlds look alike: better framing later.
- [x] One flow, part 2b: after the place, every kid picks the pet that follows them, and from 8 up to two fun things ("That's it" closes it). The answers reach the builder as plan notes, replaced when the kid changes them (`WORLD_NOTES` in `guided.ts`). Home and magic door were asked too, then dropped (2026-11-24, demand first: no kid asked for them).
- [ ] One flow, part 2c: the build takes the world. (1) A general follower block (any thing that follows the hero: a pet, a friend), with an example in a reference game and the manual; (2) the world in the game plan as structured data instead of notes (optional, non-breaking), read by the Director and the builder; fun things map onto existing helpers; (3) explore games run in the world player. Only blocks kids ask for (PLANNING.md, 2026-11-24).
- [ ] One flow, part 3: remove `/worlds` and "Make a world" (keep a kid's saved worlds as "My worlds"); Pixel says when the world swaps the collected thing ("In the reef, your stars are shells!").
- [ ] One flow, part 4: the "Just play" goal (no winning), which needs a win type in the spec (non-breaking: a new option) and QA that doesn't expect a win.
- [ ] Clip galleries: swipeable looping clips for game type, how you see it and how you win (Pixel reads each label), ordered by what the kid's age group plays most. `pnpm clips` records a 3-second loop per type, view and goal from built games into `apps/web/public/clips/` (the recorder from the journey page: steer a test build through `window.__spark`, step it, screenshot, animated WebP). A behind-the-hero clip needs a built game with that view (the world player stands in).
- [ ] Make my own hero: the kid says or types what they want, Pixel shows three pictures of the hero alone in the game's look, the kid taps one or asks for a change (up to five rounds; ages 5-7 too, voice first, ready cards shown first). The chosen picture becomes an animated 3D character (Tripo) in the background; build with a stand-in if it isn't ready. At most the hero plus one friend or danger per game.
- [ ] Make my own world: a few world cards, then a picture round that shows the kid's hero in the world; saved under "My worlds".
- [ ] New game types, first batch: Build (place and remove blocks and things, no need to win), Live in a town, Pets, Race (with vehicles), on the world player. Each needs a reference game and a clip. Later: Puzzle, Grow and sell, Dress up, Café, Sneak (see the audit in the journey draft).
- [ ] Picture provider (OpenAI, being tested): the image model keeps drawing a red-haired, famous-looking mermaid; the cheap checker (`gpt-6-luna`) let similar ones through while `gpt-6.1-terra` caught one. Use a stronger checker and ask for an original look in the prompt; re-test on the reef.

**Stage 5: changes and sharing**

- [ ] Changes after launch through the Director (update the design, then patch).
- [ ] Sharing with friends and family: parent approval and safety review.

**Stage 6: subscription and metering (last)**

- [ ] Dollar budget per family with rolling windows, parent top-ups, admin cost alerts, kill switch; a cost cap per build before then.

### Repo

- [x] CI on GitHub: `.github/workflows/check.yml` runs `pnpm check` and `pnpm qa:reference` on every pull request and push to main (no API keys; tests use fake models).
- [ ] Owner: in GitHub settings, require the `check` job to pass before merging to main (branch protection).

### Needs the owner (accounts, providers, people)

- Voice for Pixel: done on the device (Whisper in the browser, no provider); a cloud provider only if kids' speech needs it
- Real auth and verifiable parental consent (after the children's privacy lawyer)
- Hosting: Vercel project, Postgres provider, object storage + CDN for game bundles, the separate game domain
- Orchestrator (Temporal or Inngest), image and sound generation providers, Stripe + RevenueCat

## Business agents (`AGENTS.md`)

Product and engineering work above comes first. Each agent lives in `agents/<agent-name>/` (`prompt.md`, `tools.json`, `schedule`) with a dry-run mode; test in dry-run first.

### Now

- [x] Shared setup (`packages/agents`, `agents/<name>/` with `prompt.md`, `tools.json`, `schedule`): dry-run mode, approval queue and change log; tools marked available or waiting for access.
- [x] Chief of staff in dry run from the repo's own data (open decisions, benchmark results and costs, pull requests merged this week): a weekly brief for both cofounders. Folders and prompts for the finance analyst, marketing analyst and social, with tools waiting for access. Done: `pnpm agent list`, `pnpm agent chief-of-staff --dry-run` (the brief in `agents/out/`, a dry-run entry in the change log); a test checks each folder against AGENTS.md. Real runs and the other agents' work wait for the decision below and for access.
- [x] Admin page for the company agents (`/admin/agents`, internal: admins only): approvals waiting with Approve and Decline (records who decided), the chief of staff's latest brief and "Make a new brief" (dry run, free), each agent's owner, level, schedule, tools (available or waiting, and what for) and instructions, and the change log.
- [ ] Decide where business agents run (proposed: scheduled Claude Code tasks, which use the plan rather than API credit; or Managed Agents or another scheduler) and where they write outputs, the approval queue and the change log. Needs the owners.
- [ ] Chief of staff: weekly brief to both cofounders (key numbers, decisions needed, approvals waiting); routes approvals; keeps the Decisions log current. Needs email or Slack for the cofounders.
- [ ] Finance analyst: weekly actuals against the per-family model (revenue, AI cost per launch, hosting, CAC, churn), tax dates, CPA package. Needs read-only books and bank access. Starting point: `benchmark/results/unit-costs-2026-11-05.md`.
- [ ] Marketing analyst: CAC and trial-to-paid by ad and channel. Needs Meta ads MCP, Stripe and RevenueCat (read).
- [ ] Social: drafts Instagram and Facebook posts into a review queue; publishes approved ones. Needs a Business Instagram linked to the Facebook Page and a Meta connector.

### Closed beta

- [ ] Customer support, trust and safety, compliance, product insights, lifecycle and retention, marketing strategist, creative.
- [x] AI cost per family per month in the admin view: average, families over or near the $8 alert line, most expensive families (`familyCosts` in `apps/web/src/admin/admin.ts`).
- [ ] Platform ops and cost watchdog: alert when AI cost per family drifts toward $8/month (reads `familyCosts`).

### Public launch

- [ ] Ads operator (campaigns always launch paused), asset studio.

## Success criteria for Phase 0

- QA catches **≥95%** of planted bugs (mutation testing).
- QA wrongly fails good games **<10%** of the time.
- **≥80%** of benchmark ideas produce a passing, on-concept game within 3 attempts.
- A sneak peek builds in **≤ about 3 minutes**.
- Cost per sneak peek and per launch is measured and recorded.

## QA report format (reference)

```json
{
  "gameId": "string",
  "version": 1,
  "pass": false,
  "failures": [
    {
      "layer": "static|smoke|play|fairness|spec-match",
      "severity": "blocker|major|minor",
      "message": "string",
      "suspectedArea": "file/path or block name",
      "replay": { "seed": 12345, "inputLog": "path" },
      "screenshots": ["path"]
    }
  ],
  "metrics": { "fps": 0, "bundleKb": 0, "durationMs": 0 }
}
```

## Later (not Phase 0)

- Orchestrator (Temporal or Inngest), asset generation agent, safety agent
- Hosting: storage + CDN, separate game domain, version pointer, rollback
- Stripe + RevenueCat
- Mobile host app (WebView player, offline cache)
- Sharing, friends, preset reactions
- Asset packs, multiplayer, premium graphics
