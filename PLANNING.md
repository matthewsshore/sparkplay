# PLANNING.md — Sparkplay

Working names: **Sparkplay** (platform) and **Pixel** (the AI game designer). Both may change.

## 1. Product in one paragraph

Kids aged 5–12 describe a game to Pixel by voice or text. Pixel asks the essential questions, keeps a living game plan, and decides when it has enough to build. AI agents then build a short **sneak peek**, and the kid can tweak it or **launch** the full game. Launched games can be played on the web and in the Sparkplay mobile app, and shared with parent-approved friends. Parents manage accounts, approvals and payments. The whole create → build → test → host pipeline is run by AI. Humans are only involved for major issues and child-safety escalations.

## 2. Users

- **Kids (5–12).** The UI must work for pre-readers (icons with labels, voice first, large touch targets) without feeling babyish to 12-year-olds. Pixel adapts its vocabulary and tone to the age the parent entered at signup.
- **Parents.** They own the kid accounts, give consent (COPPA/GDPR-K), approve friends, make all purchases, and set controls.
- **Admins.** They handle moderation escalations, subscriptions and refunds, and monitor build health and AI cost.

## 3. Game lifecycle

| Stage | What happens | Changes allowed |
|---|---|---|
| Draft | Conversation with Pixel builds the spec | Anything |
| Sneak peek | Short playable slice: core loop, first level, ~60–90 s cap, sketch art, not shareable | Anything; 3–5 previews per draft |
| Launched | Full game: all levels, final art, music, win screen, share link | Small edits only; core idea locked |

**Quotas.** Only launches count toward the monthly game quota. Sneak peeks don't, but they're capped per draft.

**Locked at launch:** the core action, how you win or lose, controls, and the main character's role.

**Editable after launch:**
- Colors and art style tweaks, speed, difficulty, lives, names, text, music and sound, and a character's look.
- Adding enemies or items that use existing mechanics.
- Gray zone (likely premium): extra levels and power-ups that use existing mechanics.

**Edit classifier.**
- Every post-launch request is classified as minor, extension, or new-game.
- Drift is measured against the spec as it was at launch, not the previous version, so many small edits can't add up to a different game.
- Each launched game gets an edit allowance per tier.

**Big change = new game.** Pixel redirects the kid to "start a new game", carrying over characters, world and sounds. The original stays untouched and playable.

**Versioning.** Every change creates a new version. Undo moves the "current" pointer back.

**Purchases.** When a kid is out of launches, they send an "ask a parent" request. Kids never see a purchase screen.

## 4. Platform architecture

```
Kid app (web + iOS/Android host app)
   │  voice/text
   ▼
Pixel (designer agent) ──► Game Spec (validated) ──► Orchestrator (durable workflow)
                                                        │
        ┌───────────────┬───────────────┬───────────────┼───────────────┐
        ▼               ▼               ▼               ▼               ▼
     Planner         Assets          Coder            QA            Safety
     (spec→plan)   (gen + check)   (sandboxed)   (5 layers, report)  (final review)
                                        ▲               │
                                        └── fix loop ───┘  (retry limit)
                                                        │
                                                        ▼
                                   Deploy (plain code): versioned static bundle
                                   → object storage + CDN → update DB pointer
```

**Orchestrator.**
- A durable workflow engine (Temporal or Inngest; decision pending).
- Handles retries, timeouts, resuming after crashes, and per-build cost caps.

**Coder sandbox.** An isolated container with no internet and no access to platform systems.

**Hosting.**
- The platform (web app, APIs, parent and admin dashboards) runs on Vercel.
- Games are static bundles on object storage plus a CDN (Cloudflare R2 or S3 + CloudFront). Never one Vercel project per game.
- Each version is immutable, so rollback is instant.

**Separate game domain.** Games are served from a separate domain (e.g. sparkplay-games.com) in a sandboxed iframe or WebView, so game code can never touch sessions or account data.

**Where kids play.**
- **Mobile:** one host app on iOS and Android runs games in a sandboxed WebView, with bundles cached for offline play. There are no per-game app store submissions.
- **Web:** a play page with a sandboxed frame.

**Shared games.** A friend opens the link or code, which opens in the app if installed, otherwise on the web. They must be logged in and parent-approved as a friend.

**Self-healing.**
- Fallback models if a provider is down.
- Crash telemetry from real plays feeds a repair agent, which pushes a fix through QA.
- Automatic rollback if a launched version's error rate spikes.

**Escalations queue (admin console).** Pages a human only for repeated build failures, outages, cost spikes, and uncertain high-severity safety cases.

## 5. Game spec (the contract between agents)

The spec is a structured, versioned object (zod schema in `packages/spec`).
- **Core fields** are required to build: hero, core action/goal, controls, and win/lose conditions.
- **Flavor fields** are optional: setting, enemies, art style, music, power-ups, and levels.
- **Freeform notes** capture unexpected ideas, like "the dragon sneezes rainbows".
- **Every field records** its source (`kid` or `assumed`) and whether it is `locked` after launch.

**Readiness check (Pixel's "I have what I need" moment).** Every turn, Pixel checks three things:
- All core fields are filled.
- There are no contradictions.
- The design is buildable with the available blocks.

Once all three hold, Pixel offers to build and states its assumptions to the kid.

## 6. SDK design

**Engine.** TypeScript, built with Vite. Games are 2D or 3D: 2D games draw with Phaser 3, 3D games with Three.js. Both run the same engine-free world (rules, physics, determinism, test API), so QA, replays and the manifest work the same for both.

**Games are a manifest plus small scripts.**
- The manifest describes scenes, entities, behaviors, rules and asset slots.
- Custom scripts use hooks for logic the blocks don't cover.
- This limits what the coder agent can get wrong, and it makes post-launch edits small patches.

**Determinism.** Seeded RNG, a fixed timestep, and SDK-provided clock and timers. A bug is reproducible from a seed plus an input log.

**Input layer.** Maps tap, swipe, tilt, keyboard and gamepad to game actions, so every game works on phone and desktop.

**Test API.** `window.__spark`, available in test builds only:
- read state (score, lives, entity positions, win/lose status)
- send inputs
- set the time scale (up to 10x)
- toggle cheats (invincibility, teleport)
- capture screenshots at checkpoints

**v0 building blocks (~15):**
- **Movement:** platformer, top-down, flying (tap to flap), auto-runner, tap-to-move
- **World:** physics and collisions, camera, tile maps, simple level generation
- **Things:** collectibles, hazards, enemies (patrol, chase, shoot, waves), spawners, power-ups
- **Rules:** score, lives, timers, win/lose conditions
- **Presentation:** HUD, text and dialogue, sound, particles

**Platform features built into the SDK:**
- **Sneak-peek mode:** time cap, first level only, sketch art, end card.
- **Crash and error reporting.**
- **Network lockdown.**
- **Standard asset slots:** hero, enemies, collectibles, hazards, terrain, background layers, sfx, music and UI. Slots are designed so future **asset packs** (purchasable themed art and sound sets) drop into any game. The asset agent can also generate custom pieces in a pack's style.

**Assets.**
- `assets-source/kenney/` holds individual Kenney packs (CC0 license, free for commercial use).
- Sonniss GDC sound effects will be added later (`assets-source/sonniss/`).
- Every pack keeps its license file alongside its contents.
- Games only use assets through the SDK's standard asset slots, never direct paths.
- `assets-source/` is large and kept out of git (see `.gitignore`).

**Agent manual (`docs/agent-manual`).** The API reference, rules and around 10 complete example games. The coder agent's quality depends on it.

## 7. QA agent

Most checks are plain code. AI is used only where judgment is needed. The QA agent uses a different prompt and context from the coder, so it never grades its own work.

1. **Static (code):** type-check, lint, allowed SDK features only, no network/eval, bundle size limit.
2. **Smoke (code):** loads in headless Chromium at a phone viewport, no console errors, acceptable FPS, responds to input.
3. **Play (code bots + AI-written scenarios):**
   - generic bots per movement style that seek goals and avoid hazards via the test API
   - random-input fuzzing to find crashes
   - scenario tests written from the spec (e.g. "collecting a star increases score")
4. **Win and fairness:**
   - With cheats on, the win condition triggers.
   - With cheats off, the bot makes real progress: the game is not impossible and not over instantly.
5. **Matches the idea (AI vision):** checkpoint screenshots are compared to the spec, and blank, broken or off-concept screens are flagged.

**Report.** Structured JSON containing:
- pass/fail
- each failure, with its layer and severity
- replay seed and input log
- the suspected code area
- screenshots

The report goes straight back to the coder agent.

## 8. Safety and compliance

- **Parent accounts own child accounts.** Verifiable parental consent (COPPA, GDPR-K) and data minimization. Get a children's privacy lawyer involved at the start of Phase 1.
- **Moderation at every layer:** each conversation turn, each generated asset, in-game text, titles, and shared content.
- **Redirect, don't refuse.** Pixel steers borderline ideas toward kid-appropriate versions. Clearly inappropriate requests get a firm, friendly no and are logged for review.
- **Social features are limited:** friend codes with parent approval, and preset reactions only. No free chat.
- **Human review** for uncertain, high-severity cases, which can be an outsourced trust & safety service.
- **App stores:** follow Apple Kids Category rules (analytics, external links, parental gates). Games run inside the host app as HTML5 mini-games.

## 9. Monetization (pricing TBD)

- **Subscription tiers** set the number of launches per month and the edit allowance per game.
- **Upsells:** better graphics, multiplayer, extra levels, larger edit allowances, and asset packs.
- **Payments:** Stripe on web and in-app purchases on mobile, unified through RevenueCat. All purchases happen in the parent account.
- **Track AI cost per sneak peek, launch and edit from day one.** Quotas must map to real cost.

## 10. Roadmap

- **Phase 0 (≈6 weeks, this repo's first goal):** SDK + QA agent + coder loop + benchmark. See `TASKS.md`.
- **Phase 1:** web MVP and closed beta (50–100 families). Covers accounts and consent, Pixel v1 with voice, full game lifecycle, moderation, Stripe, admin console v1.
- **Phase 2:** mobile host app, sharing and friends, parent dashboard, app store review, public launch.
- **Phase 3:** async then real-time multiplayer, premium graphics, asset packs, remixing others' shared games, and growing the SDK from patterns in custom code.

## 10a. Phase 0 summary (2026-11-02)

Phase 0 is built end to end and tested with fake models. What still needs a live run is listed
below; nothing in this summary comes from a real model call yet.

**What works**

- **SDK:** deterministic fixed-step world (seeded RNG, step timers, input log and replay); movement
  blocks (flying, platformer, top-down, tap-to-move, auto-runner); collisions and tiles; hazards,
  enemies (patrol, chase, shoot, waves), spawners, power-ups, blasters and stomping; win and lose
  rules, lives and time limits; HUD, sneak-peek mode with sketch art; asset slots and packs;
  lockdown (CSP, no network); test API only in test builds; a custom Phaser build (~235 KB gzip
  per game). The agent manual is checked against the SDK by a test.
- **QA agent:** five layers (static, smoke, play, fairness, spec match) with replayable failures,
  QA-written scenario tests from the spec, and a vision judge for checkpoint screenshots.
- **Coder agent:** spec → manifest + scripts with a validation fix loop; the build loop (coder →
  sandboxed QA → fix, at most 3 attempts) with cost and time per attempt; sneak-peek and launch
  modes (launch extends the approved peek); edit mode (JSON Patch, locked-core guard); the edit
  classifier with drift from the launch spec; a network-isolated sandbox.
- **Benchmark:** 50 kid ideas and `pnpm bench` (drafter → peek → launch → summary).

**Metrics**

| Metric | Result | Target |
| --- | --- | --- |
| QA catches planted bugs (mutation testing) | **36 / 36 (100%)** | ≥ 95% |
| QA wrongly fails good games | **0 / 30** QA runs on known-good games (6 reference games × 4 runs, plus a sneak-peek build of each), after fixing one false fail found this way (scenarios on sneak peeks) | < 10% |
| QA time per game, all five layers | 8–10 s without Safari (was 10–13 s; `docs/qa/qa-time.md`) | - |
| Benchmark ideas passing within 3 attempts | **not run** (needs `ANTHROPIC_API_KEY`) | ≥ 80% |
| Sneak-peek build time | **not run**; QA's share is ~15 s per attempt | ≤ ~3 min |
| Cost per sneak peek and per launch | **not run**; logged per attempt and summarized by `pnpm bench` | measured |
| Unit and browser tests | 590+ passing (`pnpm check`) | - |

**Risks**

- **The model is unmeasured.** Pass rate, build time and cost are the core business numbers and
  none is measured yet. The manual and prompts were written without a live model's feedback, so
  expect a round of manual fixes after the first benchmark.
- **The QA bots are simple.** Fairness thresholds were calibrated on 6 reference games and 36
  mutations. New genres may produce false fails (the bot loses because it plays badly) or misses.
  The "all three runs lost within 10 s" rule is deliberately conservative.
- **Spec match is shallow offline.** Without the vision judge, "on-concept" isn't checked at all.
  Placeholder art limits how much any judge can tell.
- **Sandbox.** Network namespaces share the host's kernel and filesystem. That's fine for Phase 0
  and not for production.
- **Pixel doesn't exist yet.** The benchmark's one-shot drafter stands in, so redirect accuracy and
  spec quality will change when Pixel is built.
- **Two dependencies were added while the owner was offline** (`@anthropic-ai/sdk`; Playwright was
  already planned), plus decisions in the log marked for review.

**Recommendations for Phase 1**

1. Run `pnpm bench` first and fix what it shows (manual clarity, SDK gaps, QA false fails) before
   building new features. Repeat until ≥ 80% pass.
2. Mine the benchmark's generated scripts for repeated patterns and turn them into SDK blocks.
3. Choose a hosted sandbox (microVMs) before any untrusted traffic.
4. Build Pixel with the edit classifier and redirect rules from day one. Tune drift weights on real
   kid requests.
5. Keep cost tracking per sneak peek, launch and edit (already logged) and set quotas from the
   measured numbers.
6. Add human review of a sample of passing games to calibrate the vision judge and the fairness
   thresholds.

## 10b. Build plan (agreed with Matt, 2026-11-22)

Where we are: builds pass about 80% (QA's false failures fixed 2026-11-21), games look about 5/10
(`benchmark/LOOKS.md`), a build takes 4-14 minutes and about $1, and Pixel is one smart model that
both talks with the kid and designs the game. The order below: make the first build reliable, then
guided, then good-looking for any idea, then grow into worlds like Tyler's Hometown Pals. Each stage
is measured with the benchmarks before the next, and kids test after stages 2 and 3.

- **Stage 1, a Game Director (first build is good).** Split designing from talking. A smart model,
  the Game Director, reads what Pixel collected and either writes a structured game design document
  (concept; characters and things named to match the model library; level plan with counts, places,
  a safe start and difficulty; rules with numbers; custom rules stated plainly; look; promises to
  test; what's not possible) or sends Pixel one to three questions for the kid, at most two rounds.
  The builder follows the design instead of inventing it, and QA tests the design's promises with
  the rule check and bots instead of model-written scenarios. Target: first builds pass 90% or more.
- **Stage 2, a guided Pixel.** About six steps of picture cards (kind of game, hero, place, goal,
  friends and dangers, look), each with "something else" by voice or text and "Surprise me", fewer
  steps for the youngest. Pixel moves to a smaller, faster model (re-run the child-safety cases);
  the Director's questions show as cards; a game card before building; a more fun wait. No sneak
  peek: the first build is the real game, and the kid changes it with edits afterwards. Cards are
  picked from what the model library, backdrops and themes do well today (one list, easy to
  change).
- **Stage 3, looks good for anything.** Quick wins (terrain always gets kit pieces that fit the
  place, scattered and glowing items, side-view framing), a style layer (mood presets that set
  shading, outlines, palette, lighting and music so everything matches), generated characters for
  anything missing (Tripo or Ludo, one locked house style, safety and lookalike checks, a shared
  library so the second dragon is instant), and a 2D path with generated sprites. Target: looks 7/10
  or more on average.
- **Stage 4, worlds like Tyler's, picture first.** A world is data (`packages/spec/src/world.ts`)
  that one world player runs (`packages/world`). Kids pick the look before anything is built:
  1. **Guided cards** collect the basics: your world, you, your pet, your home, what you collect, a
     secret place, something fun (`docs/worlds/hometown-pals.md`).
  2. **Picture rounds.** Pixel shows 3 or 4 pictures of the world, always drawn as a screenshot of a
     3D game in a look we can build. The kid taps one or asks for changes ("make it purple", "add a
     castle"), up to about five rounds. Changing a picture takes seconds and cents; changing a
     built world takes minutes and dollars.
  3. **The Director reads the chosen picture** and writes the world description: sky, ground,
     mood, places, creatures and things, and the look.
  4. **Art from the picture.** Each thing the library doesn't have is drawn in the picture's style,
     then turned into 3D (Tripo image-to-model), so the whole world is one art family. New art is
     capped at about 15 models per world (you, the pets, your home, the coins, a few landmarks);
     the rest comes from the shared library or the closest model. Everything made goes into the
     shared library, so the second dragon is instant.
  5. **The world plays at once** with library art and stand-ins, and improves as models arrive.

  Looks the picture can choose: **stylized** (smooth and rounded, like Tyler's game; the default),
  **toy** (blocky, like Kenney) or **more realistic**. One look per world. The world player also
  grows richer scenery in any look: hills, water, more plants, better light.

  Cost targets: about $3-4 per world at first (pictures under $1, about 15 new models at $0.20,
  the Director), falling to $1-2 as the shared library fills; a game build today is about $1.

  Also: measure Tyler's Godot web build and check the ithappy license; a by-hand decorate mode;
  then choose Godot or our engine.
- **Stage 5, changes and sharing.** Changes after launch go through the Director (update the design,
  the builder patches); sharing with friends and family with parent approval and safety review.
- **Stage 6, subscription and metering (last).** A dollar budget per family, rolling windows like
  Claude Code's limits, parent top-ups, admin cost alerts and a kill switch. Until then, a cost cap
  per build and today's allowances.

## 11. Open decisions

- Orchestrator: Temporal vs. Inngest
- Sandbox provider for the coder agent in production (Phase 0 uses Linux network namespaces; see the decisions log)
- Image and sound generation providers. Pictures for picture-first worlds: OpenAI's image model is the candidate (about $0.04 a picture; its terms allow minors with a parent's consent); Google's are ruled out by their terms. Being tested on the reef
- Tripo's paid plan before launch (Matt): it licenses generated models commercially
- Exact edit allowances per tier
- Final product and agent names
- Where business agents run (proposed: scheduled Claude Code tasks, which use the plan rather than API credit); needs Matt and Tyler
- Godot world player or our engine for worlds (stage 4; after measuring and the art license)
- Image generation provider for 2D sprites, and Tripo or Ludo for 3D characters (stage 3)

## 12. Decisions log

| Date | Decision | Why |
|---|---|---|
| 2026-11-01 | One host app runs all games; no per-game app store builds | App store spam rules, review delays, one build runs everywhere |
| 2026-11-01 | Games are static bundles on storage + CDN, served from a separate domain | Cheap, instant rollback, isolates game code from accounts |
| 2026-11-01 | Only launches count toward quota; sneak peeks are capped partial slices | Encourages experimenting, controls cost, prevents free full games |
| 2026-11-01 | Core idea locks at launch; big changes become new games | Fair quota model, protects shared games |
| 2026-11-01 | Purchases only in parent accounts | Regulatory and app store expectations for kids' products |
| 2026-11-01 | UI targets ages 5–12 (dark launcher style, Lexend + Space Grotesk) | First mocks felt too young |
| 2026-11-01 | SDK + QA agent built first, with a built-in test API | Generation reliability is the biggest risk |
| 2026-11-01 | Pin Phaser 3.90.0 (last 3.x; npm `latest` is now Phaser 4) | Plan specifies Phaser 3; revisit Phaser 4 after Phase 0 |
| 2026-11-01 | Pin TypeScript 6.0.x and Vitest 4.x (not TS 7 / Vitest 5) | typescript-eslint supports TS < 6.1; Vitest 5 doesn't support Node 25 |
| 2026-11-01 | Workspace packages export a `source` condition; games resolve SDK source directly in dev and build | No pre-build step, and one SDK bundle per game |
| 2026-11-01 | `createGame` returns a `SparkGame` handle, not the Phaser game | Games only use what the SDK exposes |
| 2026-11-01 | Game Spec core uses enums for movement/controls and typed win/lose conditions; flavor adds title, difficulty, collectibles and hazards | A valid spec only asks for what the SDK can build; Pixel's readiness check can be code |
| 2026-11-01 | Two spec schemas: complete (`GameSpec`) and draft (`GameSpecDraft`, core optional) | Pixel's living spec is incomplete until the readiness check passes |
| 2026-11-01 | Manifest refers to everything by id (asset slots, entities, scenes, script function names); no file paths anywhere | Asset packs stay swappable; scripts are registered functions, so static QA can check them |
| 2026-11-01 | Manifest validation includes cross-reference checks, which run only after the shape is valid; errors are one line with path, problem and fix ("did you mean") | The coder agent fixes errors from the message alone; shorter error lists |
| 2026-11-01 | Added a `terrain` asset slot kind (ground, walls, platforms) to the standard slots | Platforms didn't fit any existing kind |
| 2026-11-01 | Rules are `lives`, `timeLimit` and one `win` rule; scenes are levels played in order and can override `win` | Simple enough for the coder agent; covers every win/lose type in the spec |
| 2026-11-01 | The simulation (`World`, fixed 60 Hz steps) is plain TypeScript with no Phaser; Phaser only draws it. Blocks implement their own simple physics rather than Phaser Arcade | Determinism independent of frame rate, runs headless in Node for unit tests and fast QA |
| 2026-11-01 | `createGame` takes a manifest and validates it at load (zod ships in the game bundle) | Invalid manifests fail early with readable errors in smoke tests; cost ~32 KB gzip |
| 2026-11-01 | Script functions are passed to `createGame` by name; missing ones fail at load | Hooks never point at files; static QA can check names |
| 2026-11-01 | Input reaches the simulation only as named actions applied at a step (`world.setInput`); the world records changes into an input log, and `replay` re-runs seed + log | A run is fully described by seed + input log, independent of frame timing |
| 2026-11-01 | Timers are step-based and cleared on scene change; scripts get time, RNG, timers and input only through the script context | One deterministic source for each; nothing for game code to reach around |
| 2026-11-01 | Determinism lint rules live in `packages/qa` (`gameLintConfig`) and apply to `games/**/src` | Same rules for reference games and static QA of generated games |
| 2026-11-01 | Five standard input actions (`left` `right` `up` `down` `primary`) plus a pointer position, sampled once per step; swipes are one-step direction presses; Phaser's input is disabled | Every game works on phone and desktop with no per-game input code; blocks only read actions |
| 2026-11-01 | Manifest gets an optional `controls` field (spec's control schemes); tilt is only enabled for `tilt` | Avoids an iOS motion-permission prompt in games that don't tilt; additive, non-breaking |
| 2026-11-01 | Test API is gated by a build-time `__SPARK_TEST__` define (true only for `vite build --mode test`); a test builds a real game both ways and checks the production bundle has none of it | Bundler drops the code entirely; proof runs with `pnpm test` |
| 2026-11-01 | Test API adds synchronous `step(n)`; cheats and teleports apply on the next step and are recorded in the input log | QA runs as fast as possible and every test run, cheats included, replays exactly |
| 2026-11-01 | Placeholder art is generated at runtime from slot kind + slot id (shape per kind, palette color by hash), overridable by the manifest's `placeholder` | Games run with zero assets; similar slots still look different |
| 2026-11-01 | Asset packs map slot id → URL; only relative paths and `data:` URLs are accepted; missing or broken files fall back to placeholders | Packs stay swappable, no external hosts (lockdown), a bad asset never breaks a game |
| 2026-11-01 | Rules run in the world each step: contacts → hooks → win/lose; collected counts are per scene, score and lives per game; winning a scene loads the next; the world freezes when won or lost | Simple, deterministic, and matches the spec's win/lose types |
| 2026-11-01 | 1.5 s of invulnerability after losing a life | Standing in a hazard shouldn't drain all lives at once; fair for young kids |
| 2026-11-01 | Player movement and solid collisions are our own simple physics (axis-separated boxes, sub-stepped), in the world | Deterministic; small enough to test fully |
| 2026-11-01 | Touch controls: flying taps fly toward the finger; platformer jumps on a tap above the hero and walks toward a held finger | Every game works on phones without on-screen buttons |
| 2026-11-01 | The fixed-step loop uses Phaser's raw frame time and Phaser's frame-time smoothing is off | Smoothed time made games run at 1/3 speed at 20 fps |
| 2026-11-01 | The SDK draws the HUD and end screen from the manifest's rules (no per-game HUD code) | Consistent, readable for pre-readers (icons + numbers), nothing for the coder agent to get wrong |
| 2026-11-01 | Play again swaps in a fresh World (new seed unless createGame got one); restart needs a new press after ~0.75 s | No state leaks between runs; kids still tapping don't skip the end screen |
| 2026-11-01 | `@sparkplay/sdk/headless` entry: everything but Phaser and `createGame` | Games, QA bots and replays run in Node; a test proves it never imports Phaser |
| 2026-11-01 | Spawner and patrol were pulled forward from week 2 | Dragon Star Dash needs them to be playable as specced |
| 2026-11-02 | The camera lives in the world (eased follow, clamped to the scene); Phaser only shows its view; touches are converted to world pixels with it; scenes bigger than the screen must have a camera | Deterministic replays; the coder agent can't make unreachable areas |
| 2026-11-02 | Tile maps (text grids) and seeded level generators (platform towers, obstacle courses) with gaps derived from the player's jump | Easier for the coder agent to write levels; generated levels are always reachable |
| 2026-11-02 | Defeating enemies: `defeatable` (stomp from above and/or blaster shots) and a player `blaster` that auto-fires | No extra button for kids; makes `defeat` goals winnable |
| 2026-11-02 | Sounds, sparkle bursts and music changes are world "events" the renderer drains each frame (outputs, not state); sfx slots without files beep; text only from the manifest (`intro`) or scripts (`say`) | Determinism unaffected; feedback with zero assets; no free text |
| 2026-11-02 | Script memory lives in `context.state` (per run); lint bans top-level let/var in games | Play again and replays always start clean |
| 2026-11-02 | Sneak peek is a createGame option (not a manifest field): first scene only, time cap 30–120 s, sketch art, `peek-over` status, host notified by callback + postMessage | The same manifest builds both the peek and the launch |
| 2026-11-02 | Audio pipeline uses the system ffmpeg: OGG (Vorbis) + M4A (AAC) at -16 LUFS, license files copied, audio-index.json | No npm dependency; M4A covers Safari; even loudness across packs |
| 2026-11-02 | Error reports leave the game only via postMessage to the host frame (plus console and an `onError` callback); script errors are skipped so the game keeps running; stop after 50 | Respects network lockdown; kids keep playing; reports are replayable (seed + input log) |
| 2026-11-02 | Lockdown = runtime shims (own-origin + data:/blob: only for fetch/XHR; WebSocket, EventSource, WebRTC, sendBeacon, window.open blocked) + a CSP meta tag in every game page | Phaser can still load asset packs; the browser enforces it even if JS is bypassed |
| 2026-11-02 | Agent manual split into README, rules, manifest guide, blocks, API and examples; a test checks every block/hook/option/context member is documented | The coder agent reads it in order; the manual can't silently fall behind the SDK |
| 2026-11-02 | Asset packs are bundled: the asset pipeline writes `src/asset-pack.json` (slot → relative file) and `main.ts` passes it to `createGame` | No runtime fetch (no 404 console errors, works offline), and the pack is part of each immutable version |
| 2026-11-02 | `pnpm qa` builds the QA package (tsc) and runs it from dist; layers are modules with run(context); a manifest check runs first; a crashing layer becomes a blocker | No TS runner dependency; QA never crashes silently |
| 2026-11-02 | Smoke QA: test build served locally, Playwright Chromium at 390x844 with touch; errors grouped and listed first; speed judged by game steps per second (software rendering makes fps low); input judged by comparing player paths with and without held keys | Reliable in CI; root causes first; catches brief effects like a runner's jump |
| 2026-11-02 | Play bots run inside the page through window.__spark (synchronous step()), with real scripts; one real run and one invincible run per game; runs are kept for the fairness layer | Fast (a 90 s game in seconds), exercises the shipped build, one source of truth for fairness |
| 2026-11-02 | Scenario tests are JSON step lists (do / expect / save) run in the page, validated per step with readable errors | Safe for the QA agent to write (no code execution); easy to read and replay |
| 2026-11-02 | Custom Phaser build vendored in the SDK (phaser-core + the SDK's game objects; types from the phaser package); static-QA bundle limit 300 KB gzip | Games went from ~362 KB to ~242 KB gzip; the limit leaves ~25% for game code |
| 2026-11-02 | Coder agent uses the official `@anthropic-ai/sdk` 0.135.0 (newest release older than two weeks), model `claude-opus-5-5`, adaptive thinking, server-side refusal fallbacks; answers are fenced JSON + TS parsed and validated locally with a fix loop | Official SDK per Anthropic guidance; the manifest schema is too rich for strict structured outputs, and the readable validation errors make the fix loop work. **New dependency added while the owner was offline: please review.** |
| 2026-11-02 | Sandbox for Phase 0: Linux network namespaces (`unshare -rn`, loopback only), an env allow-list that never passes keys or tokens, and a time limit that kills the whole process group. The build and the whole QA run (Vite, Playwright) run inside it. A `Sandbox` interface lets a hosted provider replace it (recommendation for production: Firecracker microVMs, e.g. via a managed sandbox service, so untrusted builds don't share a kernel or filesystem with the host) | No new dependency or account needed; proven to block the internet while QA serves the game to its own browser. Shared filesystem and kernel are acceptable for Phase 0 (our own agent's output, run on dev machines/CI), not for production. **Production provider still needs the owner's choice.** |
| 2026-11-02 | Spec scenarios: the QA agent writes 3–8 JSON scenarios from the Game Spec plus a short "game facts" list (entity ids, scenes, rules; no scripts, no coder conversation), validated against the manifest's entity ids with one fix round. Written once per build, rewritten only if a rebuild renames an entity they use; a writer failure doesn't block the build. The writer lives in `packages/qa` and takes any model client, so QA has no model SDK dependency | Tests check the kid's promises, not the coder's choices; JSON keeps QA-written tests safe; stable tests across fix attempts make retries comparable |
| 2026-11-02 | Edit mode answers are a JSON Patch (RFC 6902, own ~100-line implementation, no dependency) against the launched manifest, at most 40 operations, plus a full scripts.ts only when scripts change. A guard rejects changes to the locked core (player, movement, controls, win types, presence of lives/time limit). Fixes are complete patches against the launched manifest, so every edit is one reviewable patch | Small, auditable edits; the locked core is enforced in code, not just in the prompt; one patch per version fits versioning and undo |
| 2026-11-02 | Edit classifier: a model only translates the kid's request into a Game Spec patch (or flags it, or says "different game"); the category is decided in code from the changed fields. Drift = weighted share of the spec that differs from the launch spec (setting, characters and items weigh most); drift ≥ 0.5 or any locked-core change = new game. Unparseable requests are flagged for a person | Deterministic and testable; the model can't talk its way past the locked core; follows "when unsure, flag it". Weights and threshold are first guesses to tune with real requests |
| 2026-11-02 | Fairness layer: static checks from the manifest (target counts vs. spawners, platformer jump reachability, runner obstacles vs. jump), a cheats-on run that must win, a no-input run that must not win within 3 s, and cheats-off runs on 3 seeds that must not *all* be lost within 10 s | Static checks give exact, fixable messages; "all runs within 10 s" separates broken games (lose the same way every time) from hard ones (Dragon Star Dash's bot loses after 8–19 s); catches the original Jelly Jump bug |
| 2026-11-02 | Spec match is split: deterministic checks inside QA (invisible entities, blank screens, player/things contrast measured on the inner box so placeholder outlines don't count) and a vision judge run by the build loop outside the sandbox (the sandbox has no network or secrets). Unreadable verdicts are minor, never a fail | Blank and invisible games are caught without a model; the vision model only judges what needs eyes; QA stays sandboxable |
| 2026-11-02 | Benchmark drafts specs with a one-shot "Pixel stand-in" prompt (idea → Game Spec or redirect) because Pixel isn't built in Phase 0; ideas expected to be redirected are never built, even if the drafter misses them | Lets the benchmark measure the build pipeline end to end now; redirect accuracy is measured separately. Real Pixel conversations will be better than one shot |
| 2026-11-02 | Phase 1 started alongside the Phase 0 benchmark (owner's call: no time to test games for a while). Stack: Next.js (App Router) + React + Tailwind in `apps/web`; Postgres + Drizzle, with embedded PGlite for dev and tests; a dev sign-in stub behind an auth interface until a real provider and parental consent are chosen | Matches the planned Vercel hosting; everything runs locally with no accounts or keys; real auth waits for the privacy lawyer |
| 2026-11-02 | The model client reads `SPARKPLAY_ANTHROPIC_API_KEY` first (with the public API as base URL unless `SPARKPLAY_ANTHROPIC_BASE_URL` is set), then falls back to the SDK defaults (`ANTHROPIC_API_KEY`, `ant auth`) | Claude Code cloud sessions drop a user-set `ANTHROPIC_API_KEY` and point `ANTHROPIC_BASE_URL` at their own endpoint, so live runs there need our own variable names |
| 2026-11-02 | Post-launch edits in Pixel take the edit classifier as an injected function; a minor or extension edit waits for the kid's yes, and `current` only moves after the rebuild passes; new-game and flagged requests change nothing and get fixed per-age replies | Pixel stays free of the build pipeline (no QA/Playwright dependency); nothing changes a launched game without a yes and passing QA; only the classifier's one-sentence summary is model text shown to the kid |
| 2026-11-02 | Web app pins Next.js 16.4.4, React 19.3.1, Tailwind 4.3.3; fonts are self-hosted (`@fontsource`), not Google Fonts; design tokens live in Tailwind's `@theme` CSS and a test checks text contrast (4.5:1) and touch-target size (56px+); components are tested by static rendering in Node (no jsdom) | No third-party requests from a kids' app; the kid-friendly rules are enforced, not just documented; fewer test dependencies |
| 2026-11-02 | Database: Drizzle 0.45 + PGlite 0.5 (dev: a local folder, tests: in memory), migrations generated by drizzle-kit and applied on open; kids store a first name or nickname and age (5–12, checked in the database); deleting a parent cascades to everything about their kids; safety events record the kind of personal information removed, never the value | No database server for dev or tests; the same Postgres SQL moves to the hosted provider; deletion requests are one row delete |
| 2026-11-02 | Sign-in is behind an `Auth` interface; the dev stub keeps the parent id in an http-only cookie and is refused in production unless `SPARKPLAY_DEV_AUTH=1`; the kid playing is picked per device and only accepted if they belong to the signed-in parent; adding kids needs a (stub) consent first; up to 8 kids per family | The real provider and verifiable parental consent replace one folder; one family can never reach another's kids; the consent step exists in the flow from day one |
| 2026-11-02 | Pixel's prompt will be versioned data editable in the admin console (prompt workbench), with the code prompt as the fallback | The owner wants to optimize Pixel quickly without code changes |
| 2026-11-02 | The app's builder is fake by default; real builds need `SPARKPLAY_BUILDER=real` and a key (not just a key, as TASKS.md first said); builds run in an in-process queue, one at a time, with at most one active build per game (enforced by a partial unique index); each passing build becomes a numbered version whose bundle and source are stored under `<game>/<build>`; launches extend the latest sneak peek, edits patch the latest version | A key is present in dev sessions, and clicking around the app must never spend money by accident; the orchestrator can replace the queue later without changing the data |
| 2026-11-02 | In the app, Pixel runs on a scripted dev model unless `SPARKPLAY_PIXEL=real` and a key are set | Same reason as the builder: no accidental spend; the whole flow works offline |
| 2026-11-02 | Games play in `<iframe sandbox="allow-scripts">` (no `allow-same-origin`), and the bundle route adds `Content-Security-Policy: sandbox allow-scripts` plus CORS on game files; bundles are addressed by game id + build id | Each game gets an opaque origin (no access to the app's cookies, storage or page) even before the separate game domain exists |
| 2026-11-02 | Server singletons (database, build runner, bundle store, Pixel model) live on `globalThis` | Next.js bundles pages, actions and route handlers separately; module variables gave each its own database on the same folder |
| 2026-11-02 | Undo never rewrites history: going back adds a `restore` version pointing at the earlier bundle and spec; the latest version is always what plays and what edits build on | Simple, auditable history; no "current version" pointer to keep in sync |
| 2026-11-02 | Launch approval is a per-family setting, off by default for now: when on, "Launch" asks the parent, who approves (starts the launch build) or declines | Launched games are only visible to the kid until sharing exists; revisit the default (probably on) when sharing with friends ships |
| 2026-11-02 | Pixel's prompt is data (`PixelPrompt`: template + per-age tone + safety; capabilities stay generated from the spec schema via `{{capabilities}}`); versions live in `prompt_versions` with at most one active (partial unique index); with none active the code prompt is used | The owner can edit, test, compare and ship Pixel prompts from the admin console without a deploy; capabilities can never drift from what the builders support |
| 2026-11-02 | `pnpm web` builds `@sparkplay/spec` and `@sparkplay/pixel` before starting Next.js; Next uses their built `dist` | Turbopack can't resolve the packages' NodeNext-style `./x.js` imports from source; a stale `dist` caused missing-export errors |
| 2026-11-02 | The edit classifier's instructions are versioned like Pixel's prompt (`prompt_versions.agent = 'edit-classifier'`, `{ role }`); the deterministic rules (locked core, drift) stay in code and can't be edited | Wording can be tuned quickly; what counts as a new game stays a product rule, not a prompt |
| 2026-11-02 | The UI follows the owner's mocks (`docs/design`): kid app dark (Lexend + Space Grotesk, orange actions), grown-ups light (Nunito + Fredoka, blue pill buttons); touch targets 44px minimum, 56px for main actions (was 56px everywhere) | The mocks are the product design; 44px matches WCAG's enhanced target size and the mocks' chips and secondary buttons |
| 2026-11-02 | Allowances (from the mocks): 5 launches per kid per month, 3 sneak peeks and 5 edits per game, counted from builds (failed builds don't count); a kid out of launches asks a grown-up, and a granted request adds 3 launches for the month (no payment yet) | The mocks show these limits and the ask-a-grown-up flow; the numbers live in one place until pricing is set |
| 2026-11-02 | Pixel's answers may include up to 3 short tap-to-answer `choices` (cleaned like replies); the greeting offers choices to kids under 11 | Pre-readers and slow typists can answer with a tap, as in the mocks |
| 2026-11-03 | Read-aloud uses the browser's own speech synthesis ("Listen" on Pixel's messages); voice input waits for a chosen provider, not the browser's speech recognition | Reading aloud needs no provider and keeps text on the device; browser speech recognition (Chrome) sends kids' audio to a third party |
| 2026-11-04 | Pixel's prompt always includes the plan's exact format, generated from the spec schema (`{{format}}`, appended to saved versions that lack it); a rejected answer's reply is never shown; rejected plan changes are a tracked metric | First live trial: without it the model guessed field names, 23% of turns were silently rejected and one conversation never became ready; with it 0% and 4.5× cheaper |
| 2026-11-04 | Sneak-peek sketch art draws outlines in each slot's own color; unset placeholder colors follow the slot's name (lava orange-red, coins gold); hazards never default to gray | The first live build's sketch art turned orange lava into a brown block that looked like a platform |
| 2026-11-04 | The vision judge is told how each checkpoint is taken (the end shot is a separate cheats-on run; the camera follows the player); QA's advice and the coder's fix request keep the kid's rules (lives, win, lose, named things) | The first live build lost a fix attempt to a false "Score: 0" alarm and to advice that suggested more lives than the kid chose |
| 2026-11-05 | The QA scenario writer is told when a build is a sneak peek (only scene 0 plays); scenarios that expect a later scene are sent back as errors | The Lava Knight rebuild failed all 3 attempts on scenarios that expected level 2, which a sneak peek never reaches |
| 2026-11-05 | In a sneak peek the HUD shows one countdown: the game's own (time limit or survive) or the sneak peek's, whichever ends first; the badge keeps saying "SNEAK PEEK" | A live top-down sneak peek showed a 60-second survive clock and a 75-second sneak peek clock at once |
| 2026-11-06 | `AGENTS.md` added as the source of truth for the company's business agents: owners (Tyler: tech; Matt: product, growth, customers and safety, finance), automation levels, rules for every agent, build order; their tasks are in `TASKS.md` under their phase | The cofounders' org plan for running Sparkplay with AI agents; product and engineering work stays first |
| 2026-11-06 | Building both 2D and 3D games is a requirement. 3D games get a Three.js drawing layer over the same engine-free world; each game picks `2d` or `3d`. First 3D step is "3D look" for today's game types; free-roaming 3D is a later game type | Owner requirement. The world was kept free of Phaser, so a second renderer reuses rules, QA bots, replays and the manifest instead of a rewrite |
| 2026-11-06 | 3D games: Three.js 0.186.1 (pinned); the 3D view is loaded on demand and each game's build defines `__SPARK_VIEW__` from its manifest, so a game ships only its own drawing layer; 3D models are `.glb` files in the asset pack, loaded before the game shows; sneak peeks stay pencil sketches without models | Keeps 3D games under the 300 KB budget (220 KB) and 2D games unchanged (244 KB); the real models stay a reward for launching |
| 2026-11-06 | The Game Spec gets `flavor.view` (`2d`/`3d`); Pixel defaults to 3D unless the kid wants a flat look. The platform, not the coder, sets `display.view` from the plan and picks 3D models for launches by slot kind and name from a model pack (plain code) | Owner prefers 3D; deterministic picks cost nothing and can't fail a build; the coder only writes the game |
| 2026-11-06 | Side-on games (platformer, auto-runner): the world camera may look 220 px below the scene and renderers draw ground there, so levels sit above the on-screen buttons | The vision judge flagged the level hidden behind the buttons in every live build; doing it in the world camera keeps 2D, 3D and QA's screen checks in agreement |
| 2026-11-10 | Model packs: one folder per Kenney kit (own texture, license, catalog) with `assets/packs/index.json` for order and fallbacks; games copy models into `public/models/<pack>/`. Kenney's FBX-only animated characters are converted to self-contained GLB in headless Chromium (three's FBXLoader + GLTFExporter); the "criminal" skin is left out | Kits share texture file names, so they can't be mixed in one folder; GLB is what the 3D view loads; a kids' product shouldn't offer a robber hero |
| 2026-11-10 | No fallback 3D models: a slot is matched by kind and name or keeps its colored shape; `ui` slots drawing the player or a chaser are matched as hero/enemy; the vision judge accepts library models of the right kind of thing | The mini benchmark showed default models turning a dinosaur into a bearded man, which the coder couldn't fix and dodged by building heroes from `ui` parts |
| 2026-11-10 | Change classifier: new things go in their flavor lists, changes to movement/goal/controls/win/lose go in the core field (and are judged by drift and locks), and only feel tweaks with no field of their own go in notes; plain-string notes are wrapped automatically. Model matching weighs the last word of a name double | The dress rehearsal turned "make the cat jump higher" into a new game and "add more fish" into a rejected change; a first fix let "can the cat fly" slip through as a note, which the 19-case eval caught |
| 2026-11-13 | Voice input runs on the kid's device: Whisper base.en through transformers.js in a web worker, with the model and engine served by Sparkplay (never a CDN or a speech API) | Kids' voices are personal data under COPPA: keeping audio on the device needs no provider contract or retention policy and costs nothing per use; the trade-off is a one-time ~77 MB download and possibly weaker accuracy on young voices, to be checked with real kids |
| 2026-11-14 | Built games get sounds from a committed library (`assets/sounds`): Kenney CC0 effects picked by what plays each slot and its name, and music loops generated by code, one per mood | No model calls or per-game cost, the same game always gets the same sounds, no licensing questions; a real music collection can be added to the catalog later |
| 2026-11-14 | Computers are a first-class platform, likely the most common one (Matt): the kid app has a computer layout (sidebar, wide screens used), and games show computer players which keys to press | Most families will try Sparkplay on a laptop first; a phone-width column with empty sides and no key instructions looked unfinished there. Phones and tablets keep the phone layout and on-screen buttons |
| 2026-11-14 | Walk-around 3D games (top-down and tap-to-move movement) are seen from behind the hero, with the camera facing a fixed direction; turning third-person stays the later free-roaming game type | Matt: a board seen from above wasn't what a kid means by a 3D game; a fixed-direction chase camera changes only the look, so controls, QA bots and replays stay the same |
| 2026-11-14 | Where the game is seen from is a required question before building (Matt): behind the hero, from the side, or from above, with an example for each; the answer (`flavor.camera`) decides which movements fit | Kids don't know game-type words like "top-down"; asking how they want to see it gets the game they picture, instead of Pixel guessing a view the kid never said |
| 2026-11-15 | How good a game looks is the platform's job, not the coder's: hand-made world themes (floor tiles, walls, furniture from a model kit, lighting, sky) are built round 3D walk-around games by plain code when the setting matches, and their kits supply the scenery models. Pixel steers kids toward places we do well; QA will judge the look; a looks benchmark measures it. First theme: space station (Kenney Space Station Kit) | Matt: "a space station" should feel like walking around a space station, not a gray floor. The coder only knows the manual and can't be trusted to dress a scene; plain-code themes cost nothing per game and always look the same |
| 2026-11-15 | Keep Claude for Pixel, the coder and the QA judge for now; once themes are in, compare Gemini and a cheaper Claude model for the coder only, on pass rate and cost per launch with `pnpm bench`. Pixel stays on Claude unless another model passes the child-safety cases and Matt and Tyler approve | The look comes from assets and the renderer, not the model; the AI part of a launch is about $0.30-0.40, so a switch only pays if it passes QA as often |
| 2026-11-15 | Where the game happens is a required question, answered by the kid (a place Pixel only assumed doesn't make the plan ready); Pixel offers the places with a full 3D world first for walk-around games | The place decides which world gets built, so it should be the kid's choice, and steering toward our best places is how most games end up looking great |
| 2026-11-15 | QA judges the look of launches (0-10) but looks never fail a game: below 7, a working launch gets one attempt to look better, and the build keeps the working version if that attempt breaks anything or looks worse | Quality should rise without kids losing working games or waiting on cosmetic retries that fail; the score is in the same vision call, so it costs nothing extra unless a retry runs (about $0.15-0.25) |
| 2026-11-21 | QA trusts what it can check in plain code over what a model predicted: a rule check plays the game's own win rule, and when it (or a bot) wins, model-written win scenarios become advice. Model-written scenarios still count for other rules | Matt's first real builds both failed three times on scenarios that guessed wrong (a spawn timing, a free star under the hero) while the game worked; the builder can't change QA's tests, so every wrong guess cost a kid their game. Mutation catch rate unchanged (36 of 36) |
| 2026-11-22 | The rule check plays a game level by level, each by its own win rule (a scene's `win`, else the game's): meeting one must move to the next level and the last must win | The first Director benchmark gave each level its own win, and QA failed two working games by trying the game's rule on level 1 |
| 2026-11-22 | No sneak peek: after the guided cards and the Director's design, Build makes the real game; kids change it with edits. The sneak-peeks-per-game allowance goes; launches per month and parent approval stay | Matt: kids can always edit the game once it's done, and one build is simpler and cheaper than a peek plus a launch |
| 2026-11-22 | Designing is split from talking: Pixel becomes a guided, cheaper interaction with the kid, and a smart Game Director writes a structured game design document the builder follows (or asks Pixel for more). QA tests the design's promises. Build plan in section 10b | The builder was inventing most of each game from a thin plan, and QA guessed about the builder's guesses; that gap caused most failures. A design made once, by a model that can ask the kid, is cheaper than failed attempts |
| 2026-11-22 | Unlimited imagination comes from generating what the library lacks in one locked house style, rendered with one shading style per mood, and adding it to a shared library; packs and kits are a starter library, not the limit. Metering and subscriptions come last | Matt: kits alone can't let a kid make "virtually anything" as good as Tyler's game; a consistent style is what made his look great |
| 2026-11-23 | Generated characters are shrunk before games use them (`pnpm shrink`, glTF-Transform plus meshoptimizer and sharp as dev dependencies, approved by Matt): one file per character with all its animations, about 0.5 MB. Rigged models keep their own proportions in 3D games instead of being stretched to their box | Tripo's files are about 100 MB per animated character; a game needs Kenney-sized files. Stretching a long dragon to a square box squashed it |
| 2026-11-23 | Stage 4 (worlds like Tyler's) starts before the rest of stage 3. A world is data (`packages/spec/src/world.ts`) that one world player runs; activities come from a fixed set of templates; the Game Director writes world descriptions from `docs/worlds/world-designer.md`; `pnpm worlds:check` measures whether the format and the art carry any kid's idea | Matt: we need to make Tyler's game for any kid's request, not polish platformer levels. Tyler's game is already data plus a few systems; the test showed the format carries far-off ideas and that art, not code, is the gap |
| 2026-11-23 | Shrunk Tripo models are committed (`assets/generated/models`) for development in the private repo. Tripo's paid plan licenses generated models commercially; Matt moves to it before launch | Matt is on pay-as-you-go; the repo is private and not commercial |
| 2026-11-23 | Picture-first worlds: the kid settles on a picture of their world (picture rounds after the guided cards), the Director writes the world from it, and missing art is drawn in the picture's style and turned into 3D, at most about 15 new models per world. Looks: stylized (default), toy or more realistic, one per world. Targets: $3-4 per world at first, $1-2 with a full shared library | Matt: building from asset packs will never look like what kids imagine. A picture is fast and cheap to change, sets the target for everything, and art made from it is one family; the reef test showed per-thing art works but costs about $11 without a cap |
| 2026-11-23 | Gemini draws world pictures (Gemini Flash Image, about $0.04 a picture) with our checks on what the kid asks for and on every picture; Gemini is also tested as the builder against Claude with `pnpm bench` (pass rate and cost per passed launch). Kids only see Gemini's work once Google's terms for products used by children are checked | Matt: Gemini is much cheaper than Claude. The consumer Gemini API's terms may not allow apps for under-18s, so that is checked first |
| 2026-11-23 | Gemini removed. Google's terms for both the Gemini API and Vertex AI forbid using their generative AI in anything "directed towards or likely to be accessed by individuals under the age of 18". OpenAI is tested instead, as the picture provider and as the builder (`--model gpt-*`); its Services Agreement allows minors with a parent's or guardian's consent. Claude stays the default: Anthropic allows products serving minors with safeguards (child-safety measures, COPPA compliance stated publicly, telling users they're talking to an AI) | Matt: we can't use a provider whose terms rule out kids, and there's no reason to keep Gemini for anything else |
| 2026-11-23 | One make-a-game journey; no separate world flow: game type → how you see it → how you win → characters → world → build. Card steps are swipeable clips recorded from real games, ordered by each age group's favorites; how you see it is asked at every age. Characters and worlds: ready ones first, or "Make my own" (the kid says or types it, Pixel shows pictures to pick from; ages 5-7 too, voice first), at most the hero plus one made character per game. Ready worlds show real screenshots. The world's pet, home, secret door and fun things are asked in every game; side-on games take the world's backdrop, ground and collectibles, explore games the whole world. A "Just play" goal; "Collect stars" with the world swapping in its own thing. First new game types: Build, Live in a town, Pets, Race | Matt: every game needs a world, so making a world is a step in making a game. Kids can't read game words but know them when they see them. The audit of popular kids' games showed building, town life, pets and racing missing |
| 2026-11-24 | Demand first: a new engine block, game type or question for kids is built only when real kid requests point to it (the benchmark ideas, kid-test transcripts, the audit of popular games), never just because a card asks a question. Applied at once: making a game no longer asks for a home or a magic door (0 of 55 kid ideas asked for a secret door, 1 for a home); it asks for the pet that follows you (every age) and fun things (8+), which become a general follower block and the existing helpers. Home and magic door stay for the town and pets game types, where they are the point | Matt: building a door no kid picks is work for nothing. Sparkplay is an extensible system, so its blocks should follow what kids ask for |
| 2026-11-24 | A world's look is generated from the picture the kid picked, not taken from hand-made backdrop kits. Each job goes to the tool made for it: Claude reads the picture into a short look (sky, ground, mood, the key things, what to collect); OpenAI draws the 2D art from the picture (a backdrop or sky painting with no characters, a tileable ground texture); Tripo makes up to 3 key things per world as models; plain code takes the palette from the picture's pixels; the builder puts it all in through the standard asset slots. Everything made is saved to the shared library under its words, so later worlds reuse it and cost per world falls. Ready worlds go through the same pipeline once. The engine gets one general capability: a picture backdrop and sky in 3D games | Matt: the rehearsal's candy-island picture was built as brown ground and pine trees. Hand-made kits always miss the next kid's world; generating from the picture works for any world and keeps ready and made worlds one art family |
| 2026-11-24 | Walk-around 3D games can have a shaped ground (`scene.ground`: a height grid and a land model), walked with Rapier's deterministic build (the character controller: slopes, steps, edges) instead of a flat floor with walls; the builder reads the heights from a model of the land with Rapier ray casts. Games' CSP allows `'wasm-unsafe-eval'` (WebAssembly only; game code still can't use `WebAssembly` or `eval`). The engine (~1.6 MB gzip, inlined) loads only for games with a ground and is counted apart from the 300 KB game budget | Matt: the built world must look like the kid's picture, and we should use existing engines rather than write our own. Rapier is the standard physics engine for three.js and has a cross-platform deterministic build, so replays still hold. Serving its WebAssembly as one shared, cached file is a follow-up |
| 2026-11-24 | 3D walk-around games are landscape everywhere (1280 x 720; the level keeps its size and the camera follows the hero); on a phone held upright they show a "turn your phone sideways" card and wait. Other games keep their shape. A made world's land model (a diorama of the kid's picture) is the ground of its walk-around games, and the builder lays the game out on it | Matt: landscape is the natural shape for a 3D world you explore (consoles, PCs, Roblox and Minecraft on tablets), and laptops are the most common platform; portrait showed one cramped corner of the world (picture match 5/10, 6/10 landscape and laid out) |
| 2026-11-24 | 3D launches are drawn with a lit, film-like look (soft light from the surroundings, color-keeping tone mapping, soft shadows) and without cartoon outlines; characters stay at 6,000 triangles and 512 px textures | Matt: characters looked like cartoons or toys, not a polished animated film. Measured: the outline was the main cause (character quality 4 → 6 without it, lit); more detail barely shows at play distance and ambient occlusion didn't pay |
| 2026-11-24 | A 3D world's look is data (`display.look`: a kind of light, colors, glowing things) set by the platform from the kid's picture, resolved by one function into recipes (day, golden hour, night, underwater, space, indoors) and drawn by one function every view uses; the day recipe follows Tyler's Hometown Pals; the hero is always easy to see; one house style for all generated art | Matt: keep Tyler's direction (one lighting setup, one art family) while staying extensible: new kinds of light are a recipe, new effects a module, and kids' worlds of any kind share one look |
| 2026-11-24 | One art family per made world: the 3D maker is a setting (`SPARKPLAY_CHARACTERS=ludo` or `tripo`; Matt hasn't picked one), and with it a world gets its own kinds of thing (Ludo: up to 30, read from the picture and drawn in its style; Tripo: 3) plus the game's pieces (the world's thing to collect and the kid's dangers) made in the picture's style instead of taken from the model packs; anything earlier worlds made is reused. The builder spreads the world's kinds over its land as decorations (a few of each, behind the start). Why: the packs' models are another art family, and a world has many more than a handful of things (Matt). Measured the same day on the candy world, it scored worse (things drawn one by one don't share a style; many copies clutter), so it is off (`ONE_FAMILY`) until the family is drawn together on one sheet. |
| 2026-11-25 | QA plays a landscape game on a phone held sideways, and its speed check fails slow game code, not slow drawing: when a game falls behind 60 steps a second, QA times the game's steps alone (`__spark.step`, no drawing); below about 4 fps the loop's 250 ms frame cap holds steps back whatever the code does. Without a GPU (QA's software renderer) the 3D view draws at half resolution and without shadows. Why: every 3D walk-around game is landscape and failed QA held upright, and a world's land draws at 2-4 fps in software. Each made thing has a triangle budget by size, and a land's scenery a total budget, so dozens of things stay quick to draw. |
| 2026-11-25 | After the first adult test (Matt): (1) every piece the plan names (dangers, including words the kid types, the thing to collect, power-ups, the pet) gets a model: the shared library and the model packs first, else drawn and made with the 3D maker in the background from when the plan is ready, and builds wait for it; a typed shark stayed a stand-in shape. (2) The journey asks "What should it look like?" after how it's seen and before the hero: Cartoon (the house style), Real life, Toys and clay, Storybook, Blocks, or the kid's own words (`ART_STYLES`, `styleText` in the spec); every picture and model for the game asks for that one style, so its art stays one family. (3) The game takes the keyboard in the app's frame (it only took the mouse). |
| 2026-11-25 | Expansive worlds (Matt, after the first adult test: "in just a couple seconds I had gone around the whole world"): the kid's land is twice as wide (`LAND_WIDTH` 3200, about 50 heroes) and sits in the middle of a scene four lands across (`scene.ground.area`); gentle ground all around it (`ground.around`: rolling hills from smooth noise, rising to meet the land's rim so the hero walks off it, climbing at the world's border), the game's pieces spread over a wide play area, and scenery scattered over it as a field the 3D view draws (`around.scatter`: the world's made things, the kinds its picture showed that the model packs or earlier worlds have, and the coder's decorations; never a stand-in shape). The same every time, so QA replays it. Not truly endless: about 12,800 world pixels across (a minute or more to cross), ending in hills. |
| 2026-11-25 | Endless worlds (Matt: build it all): a made world's land sits in the middle of a scene 400,000 pixels across (`ENDLESS_SIZE`; about half an hour's walk to any edge) on endless ground (`ground.endless`: gentle hills from a seed, rising to meet the land; nothing stored), made in chunks around the hero as it walks: its physics (Rapier colliders in the 3 x 3 chunks around the hero) and its drawing (hills and scattered scenery in the 7 x 7 chunks around the camera), the same every time, so QA replays it. Scenes bigger than 20,000 pixels are only allowed with endless ground. The thing to collect keeps appearing ahead of the hero (`spawner.around`). Every game played in the app reports its frame rate on the device, so the kid test measures every tablet. |
| 2026-11-25 | Endless worlds change as you walk: a slow seeded noise splits endless ground into regions, each tinting the world's floor picture a little differently and showing its own share of the world's kinds of thing (`scatter[].region`), and big kinds are landmarks, a small group far apart (`scatter[].cluster`). Made from the world's own things, so no new art and no cost per world. |
| 2026-11-25 | Pixel no longer steers kids toward the heroes it has ready models for: anything a kid names is made for their game. On a land the coder's own ground (water, rocks, houses that only block or are drawn) leaves the layout: the land shows its own, and without a model it was a plain box. |
| 2026-11-25 | Games stay 3D by default (the 2026-11-06 decision): the guided journey has no 2D choice, and the camera question (behind, side, above) is about where it is seen from, not 2D or 3D. Later (Matt): a "Flat, like a drawing" card on the style step lets a kid pick 2D (TASKS.md, 2D and 3D games) | Matt prefers 3D and most new work (made characters, the land, endless worlds) is 3D only; a flat choice belongs with the look, not a new question |
| 2026-11-25 | Internal hosting before launch: one DigitalOcean server (US) runs the whole app as it runs locally, reached only through Cloudflare Tunnel with Cloudflare Access limited to the owners' emails (`docs/hosting.md`). Vercel stays the launch plan | Builds run 4-14 minutes in the web server, data lives on local disk and QA needs Chromium and a network sandbox, none of which Vercel runs without a hosted database, object storage and a separate build machine; Hobby is non-commercial. Matt: cheapest simple way for the owners to see the admin pages and games |
| 2026-11-25 | Games start by talking (V2, Matt): Pixel asks "Tell me a little bit about the game you want to play!", fills in what the kid said and asks only what is missing (kind, look, how you win, who you are, world; friends and dangers only if unmentioned), each with a gallery and a "Make my own" bar. The same at every age, no "Surprise me". Who you are and the world are always picked from a picture, never words alone. Camera and controls come from the kind of game; the camera, pet and fun-things steps go; looks are Cartoon (bright classic platform-game look), Toys and clay, Blocks. Pixel becomes a character (a spark creature, concept) | Kids say a lot at once, so asking only what is missing is shorter; a picture is what gets built, so the kid must see and pick it; one flow for every age is simpler to build and test |
| 2026-11-25 | V2 built: the journey replaces the picture-card steps for every age. Cartoon is now the bright classic platform-game look; the soft animated-film look (Tyler's) stays the house style for what no kid picked (the shared library). Gallery clips are recorded from real games by the QA bot (`pnpm clips`), so they can be re-recorded as games improve. Pixel is a small blue robot (Matt's pick), drawn as a stand-in until the real character is made | The journey asks only what is missing, so the steps no longer differ by age; clips from our own games show kids what they will really get |
| 2026-11-25 | While a game builds, kids can watch the robot crew show (Episode 1, "How AI builds your game", about 4 minutes): one fixed concept video on the build screen, started with a tap, that the game replaces when it's ready. It replaces the hero buddy. The real show comes later as 3D scenes from scripts (Ludo crew, the kid's own pieces, real taps); the title card, Real or AI? and Tell the robot follow | Matt: keep kids engaged during the 4-14 minute wait with educational benefit; a concept to show colleagues first, refined later |
| 2026-11-27 | Never a dead-end build (Matt): a launch that keeps failing QA is made simpler (2 attempts), then built from the kind's reference game dressed in the kid's hero and world, and the kid is told plainly what was made simpler. We don't ship a game with known bugs and call it ready: every version passed QA. The full idea is then tried once in the background (an edit, at most 3 attempts, stopping when stuck; daily and per-family budgets). A QA failure that recurs across games is flagged in /admin as a likely builder bug | Kids must never be stuck, and "ready" must mean it works; recurring failures are our bugs to fix at the cause, not costs to keep paying |
| 2026-11-26 | While it builds, the kid names the game and picks the title card's lettering; the card's pictures are the hero and world they already picked, never recolored. Pixel's name ideas come from the plan's words in plain code (no model); a typed name is turned down with personal details, then checked by Pixel's model. The lettering is one of four treatments of the app's own fonts (no new font dependency) | Matt: name it and make a title card, without changing colors so it matches the built game |
| 2026-11-26 | Real photo or made by AI? is for every age (pictures picked for kids: animals, nature and things, never people), with a clue after every answer. Real photos come from Wikimedia Commons with free licences that allow reuse (CC0, public domain, CC BY, CC BY-SA), each credited under the photo; AI pictures are our own, drawn with OpenAI. A few real photos look made up on purpose, so the lesson is to look for details, not to call everything strange fake | Matt: all ages, free-licence photos |
| 2026-11-30 | A QA check right after an action (teleport, tap, input, cheat) gives the game up to one second to come true before it fails; a check already true passes at once | The chicken rebuild failed 3 times on checks read one frame after a teleport while the game took the life a few frames later; QA shouldn't fail working games on its own timing (the 2026-11-21 principle). Mutation catch rate unchanged (36 of 36) |
| 2026-12-02 | The shipped check: after the production build, the exact files kids get are opened the way the app serves them (sandboxed, phone size) and must draw a game with no errors before a build is ready. An edit that fails it fails (the kid keeps the version that works); a launch falls back to the guaranteed version, checked the same way | A background edit passed QA (which plays the test build) and shipped as a black screen: nothing ever opened the files we host |
| 2026-12-03 | What you see is what collides: in 3D games characters' boxes are bigger (the size they used to be drawn at) and models are drawn exactly their box; jump-through platforms are drawn as thin ledges; scattered scenery 64 px or taller is solid in Rapier. We keep three.js + Rapier (no engine switch): the bugs were our sizing and drawing rules, and Rapier's deterministic build keeps exact replays | Matt: "jumping goes through boxes"; a new engine would have carried the same rules over and cost weeks |
| 2026-12-08 | The reliability plan (`docs/RELIABILITY-PLAN.md`): measure first (a scoreboard of pass, rescue, false-failure and flake rates on today's code and kids' real games), then make QA's verdict rest only on what plain code can check (rules per game kind, the Director's machine-checkable promises, model-written scenarios as advice), then test where kids play (WebKit, play signals from devices, rollback). Stage 1 changes no behavior; Stages 2 and 3 wait for the owner to read the baseline | A research review of the brief found the failures structural (QA guessing, no scoreboard, too many unmeasured parts), not the coding model; every recent failure we chased was ours, found one game at a time |
| 2026-12-09 | Stage 2 step 1: the Director gives each promise it can a `check` from a fixed vocabulary (collect, touch costs a life / slows / stops / pushes, stomp, follows, win, lose-all-lives, levels-harder), and QA plays those in plain code instead of a model-written test. A check fails only when it saw the promise broken; one it couldn't try is noted, never failed. Optional on the promise, so older designs still read (no version bump) | Model-written scenarios caused 10 false failures and caught 4 real bugs; code checks for the same promises keep the catches without the guesses, so step 2 (scenarios as advice) can follow safely |
| 2026-12-09 | Stage 2 steps 2 and 3: every model-written scenario is advice (minor), never failing a game; hand-written scenarios still gate. Positions compare within 2 px, the writer is told the scene's size, the hero's start and an endless world, and `finishLevel` gets a one-second window | Step 1 put the promises they could get wrong under plain-code checks, so their false failures can stop without letting the bugs they caught through |
| 2026-12-09 | A promise about a thing that first comes in a later level is checked in that level: QA wins the levels before it the way the rule check does and replays that route at each start. Touching what costs a life counts a second of real contact, waiting for a danger that blinks off to come back | The benchmark's "couldn't try" notes were all things QA never reached (level-2 dangers) or caught in an off moment (blinking panels); the second could also fail a working game outright |
| 2026-12-16 | Long-running work follows `docs/ROADMAP.md`: an orchestrator thread runs up to three worker threads, one work package each, with check-ins (start, PR, blocked, off plan, done), a daily review and a weekly brief; the orchestrator merges PRs marked auto once CI and its review pass, and every other PR waits for an owner | Matt: let Claude work for a long time without Matt, with agents checking back with the orchestrator |
| 2026-12-16 | Journey taps are answered in the browser: a card tap, how many or "That's it" works out the next step on the kid's device with the same plain code the server runs (`apps/web/src/kid/journey-screen.ts`, `@sparkplay/pixel/journey`), and the server saves it in the background; only words, the ready plan and drawing a named hero or world wait for the server. A tap says which way it goes (pick or unpick), so a double tap or a resent tap can't undo itself | Matt: "everything is very slow, even tapping an option in the journey"; roadmap A2. A tap took ~130 ms idle and seconds while a build was checked; now 22-32 ms in a browser test with the server held 1.5 s per save |
| 2026-12-16 | Real builds run in a build worker: the web server starts one process per build-loop call (build, edit, template rescue, shipped check) through `nice -n 10`, sends it the job over IPC and gets each attempt's log and the result back; the worker makes its own model. The production build (`vite build`) runs at the same priority. The server imports only `@sparkplay/coder-agent/worker` | QA already ran in its own sandboxed process, so measured stalls came from the server loading the coder agent (~0.7 s on first build) and the build loop's own work (~0.3 s at each start), and from builds taking the 2-CPU server's CPU from taps. A queue in the database is not needed yet: builds already queue in the runner |
| 2026-12-17 | The kid's own words for the look win: a light or a sky or ground color they named (in chat, a made world's words, the plan's notes, an edit) is read by plain code and written into the manifest last, over the coder, the Director's mood, a ready world's look and the light read from a world's picture. Pixel keeps the chat's look words as a plan note in code, not by asking the model | A kid asked for a black background and got a blue sky (2026-12-03): the words were in the conversation but nothing after Pixel carried them, and every later step had a default that won |
| 2026-12-17 | A world's look adds to the hand-made dressing instead of replacing it (roadmap D1): a side-view game keeps its backdrop kit's rows of models in front of the painted backdrop, an indoor theme keeps its room, and only plain ground terrain wears the world's ground picture; terrain with a model named for it keeps the model. Since 2026-11-24 the look stripped them and side-view looks fell 6.7 to 5.0 (`benchmark/LOOKS-DROP.md`) | Restores the scenery the judge missed ("only a painted backdrop") without losing the world's own look |
| 2026-12-17 | The looks judge scores what kids see: QA's spec-match checkpoints of a 3D game are drawn as a GPU device draws them (full resolution, shadows, glow, reflections), while QA's own checks and play keep the fast half-resolution frames (`benchmark/results/judge-frames-2026-12-17/`) | Since 2026-11-25 the judge scored QA's plainer software frames, lowering every 3D looks score without the game changing (`benchmark/LOOKS-DROP.md`); about +1.4 s per 3D QA run |
| 2026-12-17 | What you see is what collides, for solid things on a walk-around ground (roadmap E3): a `solid` entity in a game with a shaped ground is a Rapier box as tall as the view draws it (`standingHeight`: twice a terrain slot's longest side, else the box's shorter side), sitting on the lowest ground under it (`footprintBase`, drawn there too); the hero bumps its sides, steps onto low ones and stands on its top (`z`), and is let out of one that appears on top of it. Copies a spawner makes (`around` or `area`) and things the layout places over an expansive world are kept clear of solids and solid scattered scenery (`insideScenery`). Walk-around games on a flat floor (no `ground`) still block solids in the plane only | A crate looked like something to climb but only blocked in the plane; a coin could appear inside a house's post, out of reach. Lowest ground, so a crate on a slope never floats |
| 2026-12-17 | The server pins each game page's network rule to the game's own folder: when the app serves a game's `index.html` it rewrites the lockdown CSP's `connect-src 'self'` to `http(s)://<host>/bundles/<game>/<build>/` (`packages/spec/src/bundle-csp.ts`). Games' own `index.html` (and `GAME_CSP`, static QA) are unchanged | Safari matches `'self'` to nothing in the app's sandboxed (opaque-origin) frame, so 3D games couldn't load their models on iPads and iPhones. Pinning is narrower than `'self'` in every browser and fixes already-built games |
| 2026-12-17 | QA runs its independent parts alongside each other: a layer names the layers it waits for, a slow part with no blocker (the type check, Safari smoke) finishes in the background, and nothing runs alongside smoke's timed speed check. The report stays what running the layers one by one gives (a layer after a blocker is skipped, even if it already ran). The app hosts QA's own production build when the game's files are unchanged since QA built it | QA time is most of a build's wait and of CI (roadmap C5). Results must not change: timed checks stay alone, and a source hash decides reuse |
| 2026-12-17 | Pets and friends that go along with the hero are one SDK block, `follow` (roadmap E1; new and optional, so no manifest version bump): the follower keeps a set distance behind the player (along the way it faces side-on, standing on the floor the player last stood on; behind the way it last walked in walk-around games), eases in, always fast enough to keep up, waits beside a resting player, hops back if far behind, passes through everything and never hurts or collects; several walk in a line. Plain arithmetic, no randomness. The builder makes the plan's pet ("Pet that follows the hero: ...", `petOf`, now in `@sparkplay/spec`) such an entity in plain code (`withPet` in the coder agent), also in the rescue's reference game, whose pup is dressed as the kid's pet | Kids pick a pet in the journey, but it reached games as a figure standing still beside the hero's start. One block serves pets, friends and the Director's `follows` helpers in every kind of game |
| 2026-12-17 | "Just play" is a new win type, `just-play`, in the game spec and the manifest (roadmap E2; new and optional, so no version bump): no winning, the game goes on until the kid stops (or loses, with lives); only a script's `win()` ends it with a win, and it can't have a `timeLimit` (it could only lose). QA doesn't expect a win: the rule check plays a just-play level invincibly for 20 s and it must still be going (and stops there, since only a script moves on), and the cheats-on fairness run must still be playing after 20 s. The journey's "How do you win?" step offers a "Just play" card (clip from the new `pup-park-3d` reference game); it adds the place's thing to pick up for points. The rescue keeps a just-play game with no winning. Pixel's prompt doesn't list it yet (gate G4) | Kids asked for games with nothing to win (TASKS.md, One flow part 4); a win type keeps every QA and HUD path explicit instead of faking a win that never comes |
| 2026-12-17 | Matt answers only in the project chat: workers send every question to the orchestrator, which answers from the plan or puts it to Matt through the coordinator (`docs/ROADMAP.md`) | Matt: "I don't have to check into each thread to answer" |
| 2026-12-17 | A launched game rolls back on its own when its current version keeps failing to load (roadmap B3): 3 or more `load-failed` play signals that are at least half its opens since it became the current version. It goes back to the newest earlier version with a different bundle that hasn't failed to load itself, as a restore version (history only grows, like a kid's undo), checked on the server each time a launched game reports a load failure, logged as a `version-rollback` activity event (server-written only) and shown in `/admin/versions`. No earlier version that loads, or a build running: nothing changes and the next failure checks again. Sneak peeks never roll back | A broken edit leaves a kid with a game that won't open until someone notices; the threshold needs several failures so one flaky connection never undoes a kid's change |
| 2026-12-17 | Kids can pick a flat (2D) game on the look step: "Flat, like a drawing" is the fourth look and the only one that makes the game flat; a flat walk-around game is seen from above, and nothing 3D is made for it (hero model, world art, things, land, pieces) (roadmap E4) | Matt asked for the flat card (2026-11-25); a flat game draws none of the 3D parts, so making them would only cost money |
| 2026-12-17 | Wellbeing flags alert the owners, not parents: a red alert on every admin page until reviewed (roadmap G-3), and the parent dashboard's weekly safety summary leaves wellbeing flags out (other kinds still count). Both wait for the privacy lawyer (gate G6); an email alert waits for an email provider | Matt decided it on 2026-12-17: the parent may be the problem |
| 2026-12-17 | Model spend is one monthly figure (UTC month) against `SPARKPLAY_MONTHLY_BUDGET_USD` (default $150, the G1 budget), with a warning at 80% on `/admin` and in the chief of staff's brief: builds and simulator runs from their own rows, every other app call (Pixel, Director, pictures, workbench) in a new `model_spend` table, plus benchmark runs. Claude Code sessions and 3D maker credits are not counted | Roadmap Phase C (Matt's $150 budget) |
| 2026-12-17 | Everything is built to extend: assume whatever a kid asks for is not in the library and is made new with the 3D maker (Ludo or Tripo) when they ask. Ready-made models are a shortcut and fallback, not the plan; made assets join the shared library; benchmarks measure ideas with no ready models (roadmap, "Build for anything a kid asks") | Matt decided it on 2026-12-17 |
| 2026-12-21 | No house style: the look the kid picks in the journey (Cartoon, Toys and clay, Blocks, Flat) is the style, and every piece made for their game keeps it (roadmap D4). Ludo is the 3D maker for made pieces (Tripo stays supported, off by default) | Matt: kids pick the look as they go through onboarding; Matt chose Ludo on 2026-12-21 (about a fifth of Tripo's cost per piece) |
| 2026-12-17 | The made path (roadmap D5): every piece the library lacks is drawn, checked for safety and lookalikes (a new check, `checkPiecePicture`, on every drawn piece before it becomes a model; a failure is never made or shared), made with the 3D maker, rigged and animated when it moves (hero, friend, pet, helper, enemy: about 20 Ludo credits each instead of 4), then added to the shared library. One deadline (6 min) bounds the pieces, and a build waits at most 10 minutes (`SPARKPLAY_MADE_WAIT_S`) for anything being made; what's late falls back for that build and still joins the library | Matt: build for anything a kid asks; the path must work for any idea, fall back cleanly and never stall a build |
| 2026-12-18 | In a game on a world's land, a piece no model matches gets a plain stand-in model for what it does (a star to collect, spikes, a blob character, a pet) instead of a placeholder shape, and a decoration with no model is left out (roadmap D3). Other games keep the old rule (no match keeps its shape) | Among made models on a made land, a colored box reads as broken (the 2026-11-25 judges' top complaint); the made path (D5) is still the main way a piece gets its own model |
| 2026-12-19 | The build loop can score passing launches set in a world with a picture with the picture-match judge (about 2 cents an attempt): always in the benchmarks, in the web app only with `SPARKPLAY_BUILD_PICTURE_MATCH=on` (off by default: new spend in the app waits for the owners). The delivered game's looks and picture-match scores are kept on the build row and shown, whenever present, in the kid-test report and `benchmark/RESULTS.md` | Phase D's target (picture match 7/10 for made worlds) was measured only on the benchmark's ready worlds; turning it on for kids' own worlds is Matt's call |
| 2026-12-21 | Ludo is the default 3D maker (`SPARKPLAY_CHARACTERS=on`; making stays off until that is set, so a deploy never starts spending credits by itself), and the look the kid picks in the journey is the style of everything made for the game; there is no separate house style to choose (roadmap D4). Each look has its own sentence for one thing drawn alone, the picture check also refuses a drawing in another look (drawn again up to twice, then the packs step in), and the shared library keeps each piece's look so only games with that look reuse it. The house style is only for a game with no look picked | Matt picked Ludo on a decision card and asked why the kid shouldn't pick the look in onboarding: they do, so what is made must keep it |
| 2026-12-22 | Only human-shaped creatures are rigged with Ludo; any other body, or a rig that fails, keeps its model and is moved in code by the SDK (`motion` on an image slot: `hop`, `bob` or `slither`; optional, so saved games don't change). A small vision call reads the body from the checked picture before a rig is paid for, and no answer means no rig | Ludo refuses to animate any other body after the model is paid for: all 7 heroes and enemies of the 2026-12-21 made benchmark were lost. A paid model is never dropped, and kids mostly ask for toasters and snails, not people |
| 2026-12-22 | A flat game's named pieces (dangers, things to collect, power-ups, the pet) are drawn, checked and cut out as sprites, replacing "no pieces" for flat games (2026-12-17). It needs the same switch as 3D pieces (`SPARKPLAY_CHARACTERS`), so a deploy never starts new spending by itself, and flat pieces are shared only with flat games of the same look | They were plain shapes beside the kid's own hero; now a flat game draws them, so the pictures (about 5 cents each) aren't wasted |
| 2026-12-23 | Made models are mended in code, for free, rather than made again: vehicles get a `roll` motion (optional value, saved games don't change), flat models never turn edge-on to the camera, and a thin sheet's washed-out back takes its front's color when the model is shrunk | The 3D maker sees only the front picture and guesses the back; a second picture or a retry would cost credits and time on every piece |
| 2026-12-24 | A flat walk-around game in a world with a picture is drawn inside that picture's land (`display.look.layout`, optional, so saved games don't change; roadmap D2 part 1): what is on each side, the path, the waterfall and the picture's things from the packs, with a lower camera. Drawing only: the play area, rules and collisions stay flat. Ready worlds' plans were read from their pictures by hand; a kid's own world without a land model gets open hills until a plan can be read from its picture | The 2026-12-21 looks run's walk-around games scored 1 to 2 of 10 against their pictures: a flat box with none of the picture's land or things. A shaped ground the hero walks on would need new physics and layouts for every game; land around the play area gets most of the view for free, with nothing for QA to break. The lower camera was worse on made lands (2026-11-24), where near things hide the land, so those keep theirs |
