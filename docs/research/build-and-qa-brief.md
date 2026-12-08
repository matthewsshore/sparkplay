# Sparkplay: why building games and testing them isn't reliable yet

A brief for research and brainstorming, written 2026-12-08.

## What Sparkplay is

Kids aged 5 to 12 make their own games by talking to an AI game designer called Pixel. AI agents then build, test and host each game, so a few minutes later the kid can play it on a phone or tablet. Everything runs on one internal server today, and kids from the owners' families are testing it.

The promise to the kid: **if we say the game is ready, it works.** A kid must never be stuck with a broken game or a dead end.

## How a game gets made today

1. **Pixel talks with the kid.** It fills in a game plan: the kind of game, the look, how you win, who you are (a picture), the world (a picture), and friends and dangers.
2. **A Game Director** turns the plan into a structured design for the builder to follow.
3. **Art is made in the background.** The kid's hero becomes an animated 3D model. The world picture becomes a backdrop, a ground, a model of the land and the things in it. This uses outside services: OpenAI for pictures, and Ludo or Tripo for 3D models.
4. **The coder agent (Claude) writes the game.** It writes a JSON manifest that puts our own SDK's building blocks together, plus optional custom TypeScript. All it knows is the agent manual, about 28,000 tokens long.
5. **The QA agent tests the game** in a sandbox with no network, using headless Chromium at phone size. Its layers:
   - **Static:** types, the allowed SDK features only, no network.
   - **Smoke:** it loads, has no errors, runs fast enough and responds to input.
   - **Play:** bots for each kind of movement, random-input fuzzing, and 3 to 8 test scenarios that a model writes from the spec.
   - **Win and fairness:** the win can happen, and the game isn't impossible.
   - **Matches the idea:** a vision model compares screenshots with the plan and also scores the looks.
6. **The coder fixes the game from QA's report,** for up to 3 attempts.
7. **The rescue:** if a launch keeps failing, the builder makes the failing part simpler (2 more attempts). If that fails too, it builds a hand-made reference game dressed in the kid's hero and world. Every version still has to pass QA. The full idea is then retried in the background on a budget.
8. **The shipped check:** the production files are opened the way the app serves them and must draw a game.

**Technical setup:**

- Games are deterministic: a seeded random number generator, clock and timers, so any failure can be replayed from a seed and an input log.
- The game world is a simple 2D simulation with box physics. Most games are drawn in 3D with three.js on top of it.
- Walk-around 3D games use Rapier physics for shaped and endless ground.
- The kinds of games: platformer (side-on), auto-runner, top-down or "behind the hero" walk-around, tap-to-move, and flying.

## The problems

### 1. QA has failed working games, many times

Most failures we investigated were QA being wrong, not the game. Each cost a kid their game or forced a rescue. Some examples, each fixed one at a time:

- Model-written test scenarios guessed wrong about things the coder chose, like spawn timing or a star placed right under the hero.
- A check read one frame after an action, while the game reacted a few frames later.
- Scenarios expected level 2 in a sneak peek that only plays level 1.
- QA applied the game's overall win rule to level 1.
- A test expected the game to restart itself after the last life. In our games the kid taps Play again.
- A screenshot was taken while the game was still loading.

**Pattern:** a model writes tests that guess about a game another model wrote. The builder can't change QA's tests, so every wrong guess is a failed attempt. Our rule now is that QA trusts what it can check in plain code (play the game's own win rule) over what a model predicted. But we keep finding new versions of the same problem.

### 2. Games pass QA but are broken or poor for the kid

- A game passed QA and shipped as a black screen. QA had only tested a separate test build, and nothing ever opened the files we host. This is now fixed with the shipped check.
- Games showed a black screen on the server because Cloudflare Access blocked the game's own files inside the sandboxed frame. Fixed with a setting.
- "The jumping goes through boxes": what was drawn didn't match what collided. The 3D models were drawn bigger than their physics boxes, and platforms you can jump through from below were drawn as solid blocks. Fixed for those cases. **QA has no idea of "feels right"** and can't see this kind of problem.
- Devices reported "Load failed" errors that QA never sees. QA only uses Chromium, not Safari or WebKit, while many kids are on iPads.
- 3D walk-around games run at about 7 frames a second in QA's software renderer, so QA's speed checks don't reflect real devices.

### 3. Builds often need several attempts, and some fail

- **The looks benchmark** (2026-11-22, 9 kid ideas as 3D launches): 5 of 9 built. Each game took 2 to 4 tries and cost $0.87 to $2.35.
- **An earlier benchmark:** about 8 of 10 ideas passed with Claude, and 9 of 10 with gpt-6.1-terra.
- **Repeat failures:**
  - Two launches never declared a win.
  - First-attempt platformers are often "too hard" for the test bot.
- **Speed:** builds take 4 to 14 minutes.
- **Outside services:** a picture service out of credit made a build fail.
- **Unknown:** we have **never measured the pass rate on today's code.** Most evidence comes from one real game at a time. We also don't know how flaky QA is, meaning whether the same game passes one run and fails the next.

### 4. The games look mediocre

- The mean looks score is 5.8 out of 10, and the goal is 7.
- Characters and things kids ask for often have no 3D model, so they show up as placeholder blocks.
- Scenery is sparse or placed oddly: collectibles end up in neat rows.
- Ground and terrain often look unclear.

### 5. There are many moving parts, and each one can fail

Every game combines several of these, and each is a separate way to fail:

- Made 3D characters and things.
- The land model.
- Endless generated ground.
- Scattered scenery.
- Backdrops and sky made from pictures.
- Sounds.
- The coder's custom code.
- Three outside AI services.

Each kind of game interacts with each of these differently.

## What we have tried

- Fixing every false QA failure at its cause. We added a rule check that plays the game's own win rule, gave checks up to a second to come true, and told the scenario writer about sneak peeks and game over.
- Mutation testing: QA catches all 36 deliberately broken versions of our reference games.
- The Game Director, so the builder follows a design instead of inventing the game from a thin plan.
- The rescue and the template fallback, so no kid ends with a dead end.
- The shipped check, on the exact files we host.
- Making what's drawn match what collides in 3D, and making scenery solid.
- Comparing models: Claude, gpt-6.1-terra, and Gemini (Gemini was dropped because its terms forbid apps likely to be used by under-18s).
- Tinker fine-tuning was considered and dropped for now: the models already write games that pass most of the time, and the recent failures were our own bugs.
- In progress: `pnpm export-games` pulls the kids' real games off the server (conversations, specs, builds with QA reports). The plan is to rerun QA on them to measure flakiness and sort each failure into a real bug, a false failure or a flaky check.

## Constraints any idea must respect

- Kids 5 to 12, so child safety comes first: no chat between players, no personal data, no real people, no franchise copies, and no Google generative AI (its terms).
- Games are deterministic and locked down: no network, no `eval`, only what our SDK offers.
- The experience is the same at every age.
- The hero and world always come from a picture.
- "Ready" must mean it works. We never ship a game with known bugs.
- Small team; the owners approve spending.
- Today's stack: TypeScript, our own SDK, three.js, Rapier, Vite, Vitest, Playwright, Claude.

## Questions to research and brainstorm

1. **How much should the AI write?** How do others make AI-generated games reliable? Compare:
   - Free-form code.
   - Building blocks the model fills in with data (a game-description language).
   - Templates with parameters.
   - A mix: verified blocks plus small, sandboxed custom rules.

   What's the best balance between reliability and kids' creative freedom?

2. **The test oracle problem.** How can we check that a game does what the kid asked without tests that guess? Ideas to look at:
   - Rules that must always hold for each kind of game.
   - Property-based and metamorphic testing.
   - The design document as an executable contract.
   - Tests that check the spec rather than the code.
   - Having the builder declare its own testable promises.
3. **Automated playtesting.** What's the state of the art in bots that play games like a kid would (search, reinforcement learning, LLM agents, vision models)? Can they judge "feel": jumping, collisions, fairness and difficulty?
4. **Flakiness and trust.** How do mature teams measure and remove flaky tests in browser and game testing? What should QA's reliability target be?
5. **Testing on real devices.** How can we cover iPads, Safari and slow Android phones cheaply? How can play data from real devices (stuck players, quitting early, errors, frame rate) catch broken games QA missed?
6. **Physics and engine.** Should one physics engine (Rapier, 2D and 3D) run every game, instead of our own box physics plus Rapier? Would an existing engine make "what you see is what collides" automatic?
7. **Fewer moving parts.** Which parts give kids the most delight for the risk they add? What's a smaller, reliable core to perfect first?
8. **Faster and cheaper builds.** Could we build fewer things per game, cache more, use smaller models for fixes, or start building early while the kid is still talking?
9. **Measuring the whole pipeline.** What's a good, cheap benchmark that tracks the pass rate, rescue rate, false-failure rate, looks score, time and cost after every change?

## What would help most

A ranked list of ideas. For each one:

- What it is and who uses it (with sources).
- Which of the problems above it addresses.
- Rough effort and risk for a small team.
- What to measure to know it worked.

Please also add any blunt observations about where our approach is fundamentally off.
