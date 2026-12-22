# CLAUDE.md — Sparkplay

Sparkplay lets kids aged 5–12 create their own games by talking to an AI game designer ("Pixel"). AI agents then build, test and host the game. This repo starts with the two foundations everything else depends on: the **game SDK** and the **QA agent**.

## Start of every session

1. Read `PLANNING.md` (what we're building and why) and `TASKS.md` (what to do next). `AGENTS.md` defines the company's business agents (marketing, finance, support, safety) and who approves what; follow it when building or changing any of them.
2. Work on the **first unchecked task** in `TASKS.md` unless told otherwise. Do one task at a time.
3. When a task is done, check it off in `TASKS.md`. If you discovered new work, add it as a new task in the right place.
4. If a decision changes the design, add it to the Decisions log in `PLANNING.md`.

## Stack

- TypeScript (strict mode) everywhere
- Phaser 3 for the game runtime (pin an exact version; no ranges)
- Vite for builds, Vitest for unit tests, Playwright (headless Chromium) for game QA
- pnpm workspaces (monorepo)

## Repo layout (target)

```
packages/
  spec/          Game spec + manifest schemas (zod), validation, versioning
  sdk/           Game runtime: building blocks, input layer, determinism, test API
  qa/            QA agent: static, smoke, play, win/fairness, spec-match checks
  coder-agent/   Spec -> game code loop (added in week 4)
  model/         Model client (Claude via the official SDK), fake for tests, cost tracking
  pixel/         Pixel: the designer agent kids talk to (living spec, picture cards, readiness, safety, edits)
  agents/        Business agents' shared code (AGENTS.md): agent folders, dry runs, approval queue, change log, the chief of staff's brief
  world/         The world player (Stage 4): runs any world description (packages/spec world.ts) in 3D; template/ is its page
apps/
  web/           Web app (Next.js + Tailwind): kid app, play page, parent area, admin view
games/
  reference/     Hand-built reference games (also used as agent examples)
agents/          One folder per business agent: prompt.md, tools.json, schedule
benchmark/
  ideas/         50 kid-style game ideas used to measure the whole pipeline
docs/
  agent-manual/  The coder agent's manual: API reference, rules, examples
```

## Commands (create these as the repo grows; keep this list accurate)

- `pnpm install`: install everything
- `pnpm test`: unit tests for all packages (Vitest; `pnpm test:watch` for watch mode)
- `pnpm build`: build all packages and reference games
- `pnpm typecheck`: type-check all packages, including test files
- `pnpm lint`: ESLint (type-aware) across the repo
- `pnpm format` / `pnpm format:check`: Prettier (root planning docs are excluded)
- `pnpm check`: format check, lint, typecheck, tests, build and browser tests (run before every commit); GitHub runs it, plus `pnpm qa:reference`, on every pull request (`.github/workflows/check.yml`)
- `pnpm e2e`: browser tests of the web app's main flows (Playwright, headless Chromium) against the built app, and that a real build (fake model, in the build worker) never freezes taps; run `pnpm build` first
- `pnpm dev --game <name>`: run a game locally in the browser
- `pnpm web`: run the web app (`apps/web`, Next.js) at http://localhost:3000 (builds `@sparkplay/pixel` and the packages it and the builder use first, about 20 s, and fetches the voice files if missing). Builds use the fake builder (reference games; run `pnpm build` first); `SPARKPLAY_BUILDER=real` with a key uses the real build loop and the real Game Director, and `SPARKPLAY_PIXEL=real` makes Pixel use Claude instead of the scripted dev model (both cost money). Two builds run at once (`SPARKPLAY_BUILD_CONCURRENCY`, 1-4)
- `pnpm web:start`: serve the built web app (`next start`, run `pnpm build` first) with the same voice files and log as `pnpm web`
- `pnpm kid-test [--quick]`: start the web app for a real kid test in one command. Keys go in `.env.kid-test` at the repo root (ignored by git; made empty the first time): `SPARKPLAY_ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, `LUDO_API_KEY`. It checks each key (Claude with one tiny request, so an account out of credit is caught; OpenAI and Ludo for free, and how many kids Ludo's credits cover), installs and builds (`--quick` skips that, unless the app was never built, and says when the build is older than the code), then serves the production build (`pnpm web:start`: `next start` at http://localhost:3000, also reachable from a tablet at the laptop's network address) with everything real (`SPARKPLAY_BUILDER=real`, `SPARKPLAY_PIXEL=real`, `SPARKPLAY_PICTURES=openai`, `SPARKPLAY_CHARACTERS=ludo`; the file can change a setting). `SPARKPLAY_KID_TEST=1` lets that build use the dev sign-in over plain http and opens `/admin` to any signed-in parent when `SPARKPLAY_ADMIN_EMAILS` is empty
- Making a game is the talk-first journey (`packages/pixel/src/journey.ts`, `apps/web/src/components/journey-view.tsx`), the same at every age: Pixel (drawn as a small blue robot, `pixel-character.tsx`) asks "Tell me a little bit about the game you want to play!", fills in what the kid said, then asks only what is still missing, in order: kind of game, look, how you win, who you are, world, and friends and dangers only if none were named. Each question is a gallery (clips for the kind of game and how you win) with a "Make my own" bar under it. Who you are and the world only count from a picture: a ready card, or pictures drawn from the kid's words (started on their own once it's that step, `drawWhatTheyNamed`). Camera, controls and how you lose follow the answers (`withJourneyDefaults`)
- The look is Cartoon (the bright classic platform-game look), Toys and clay, Blocks, or Flat, like a drawing (`ART_STYLES` and `styleText` in `packages/spec`): every picture and model made for the game asks for it (one thing drawn alone to become a model uses the look's `piece` sentence, `pieceStyle`). Flat is the one flat (2D) game (`styleView`): seen from above when it walks around, and nothing 3D is made for it (`madeDrawing`): the pieces the plan names are drawn, checked and cut out as sprites instead (`makeSprite`, `attachSprites` in `packages/coder-agent/src/sprites.ts`; about 5 cents each; only with `SPARKPLAY_PICTURES=openai` and `SPARKPLAY_CHARACTERS` set, the same switch as 3D pieces, though Ludo isn't called), put in the slots that name them, and shared with other flat games. With a 3D maker set, every piece the plan names (dangers, the thing to collect, power-ups, the pet) that neither the shared library nor the model packs has is drawn and made in the background from when the plan is ready (`startPieces`, kept in `apps/web/.data/made/<game id>/pieces/`), and builds wait for it. Every made piece goes through the made path (`packages/coder-agent/src/made-path.ts`): drawn, checked for safety, lookalikes and the kid's look (`checkPiecePicture`; one that fails is never made or shared; one in another look is drawn again first), made with the 3D maker (if it moves: rigged and animated when its body is human-shaped, asked from its picture before Ludo is paid, `body-plan.ts`; any other body, or a rig that fails, keeps its model and the SDK moves it in code, the slot's `motion`: hop, bob or slither), then added to the shared library under its look (`lookId`: only games with the same look reuse it, and a piece is made again if the kid changes the look); a failure falls back to the packs or a shape. Nothing waits forever: the pieces stop at a 6-minute deadline, and a build waits at most `SPARKPLAY_MADE_WAIT_S` (default 600) for anything being made; a late piece still joins the library and the game's next build. `benchmark/made/ideas.json` lists ideas with nothing in the library (tested with the fake makers, `fakeMakers`)
- "Make my own" hero and world in the web app (the last card on the hero and place steps): the kid says or types their idea, Pixel checks the words and draws three pictures (a world shows the kid's hero in it; dev pictures from the cards unless `SPARKPLAY_PICTURES=openai`; pictures are checked by Claude when a Claude key is set, else OpenAI's `gpt-6.1-terra`), the kid picks one or asks for a change, and with a 3D maker set (off unless `SPARKPLAY_CHARACTERS` is set: `on` or `ludo` is Ludo, the default maker, about 18 Ludo credits; `tripo` about 95 Tripo credits; `makeLudoModel` and `makeCharacter` in the coder agent take the same options) the picked hero becomes an animated 3D character in the background that the build puts in the game as the player (and that joins the shared library once its picture passes the made path's piece check); in a flat game the picked picture itself, cut out from its background, is the player's sprite (`cutOutSprite`, `attachSprites` in `packages/coder-agent/src/sprites.ts`). A picked world's look is read from its picture (what to collect, its key things), and its backdrop and ground are drawn from it and its things and its land made (with a 3D maker set; one art family per world, with many kinds spread over the land, is built but off until it measures better: `SPARKPLAY_ONE_FAMILY=on` tries it; the land is the picture drawn as a diorama and made into a model, about 4 Ludo or 30 Tripo credits) for the build to dress the game with: 3D walk-around games are played on the land, in landscape, in an endless world: the land in the middle of endless gentle hills made from a seed as the hero walks, with the world's things scattered over them and more to collect appearing ahead (`endlessWorld` in `packages/coder-agent/src/ground-layout.ts`, `ground.endless` in the spec). Every game played in the app reports how smoothly it runs on the device (frames a second, in `/admin/report`) and its play signals (load failures, time to first frame and first press, quits within 20 s, runs with no progress for 60 s; game and version only, `packages/sdk/src/play-signals.ts`, `apps/web/src/activity/play-signals.ts`), summed up per version in `/admin/report` and `/admin/versions` (versions with bad signals, worst first); a launched game whose current version fails to load 3 or more times, and at least half its opens, goes back on its own to the newest earlier version that loads (`apps/web/src/activity/rollback.ts`, logged as a `version-rollback` event and a `[rollback]` server log line). Kept in `apps/web/.data/made/<game id>/` (`SPARKPLAY_MADE_DIR`); things worlds made are shared in `apps/web/.data/library` (`SPARKPLAY_LIBRARY_DIR`)
- A build never ends in a dead end (the rescue, `apps/web/src/builds/real.ts`): when a launch keeps failing QA, the builder makes the failing part simpler for 2 more attempts (`rescue` in the build loop; the kid is told what changed), then builds the kind's reference game dressed in the kid's hero and world (`buildFromTemplate` in the coder agent); either still has to pass QA. A rescued game's full idea is then tried once more in the background as an edit (`builds/background.ts`: at most 3 attempts, stopping when one fails like the last; caps `SPARKPLAY_BACKGROUND_DAILY_USD`, default 25, and `SPARKPLAY_BACKGROUND_FAMILY_MONTHLY_USD`, default 10). `/admin` flags a QA failure that shows up in several games (likely our builder)
- Web app admin: `/admin` for emails in `SPARKPLAY_ADMIN_EMAILS` (in dev with no list set, any signed-in parent). `/admin/report` is the kid-test report (download as Markdown; kids numbered, names removed; each launch's looks score, before and after its looks attempt, and its picture match when it was scored (`SPARKPLAY_BUILD_PICTURE_MATCH=on`), from the build log, kept on the build row's `looks`); a wellbeing flag from Pixel shows a red alert on every admin page until reviewed (never alerting the parent; `apps/web/src/safety/wellbeing-alerts.ts`); `/admin` shows the month's model spend (every Claude and OpenAI call the app makes, logged in `model_spend` or on build and simulator rows, plus benchmark runs in `benchmark/HISTORY.md`) against `SPARKPLAY_MONTHLY_BUDGET_USD` (default 150) with a warning at 80%, and the chief of staff's brief shows the same figure (`packages/agents/src/spend.ts`); `/admin/agents` is where the owners manage the company agents (approve or decline their requests, make the chief of staff's brief, see each agent's tools and the change log); `pnpm web` keeps the server log in `apps/web/.data/logs/web.log`
- Internal server for the owners: `deploy/setup.sh` (once) and `deploy/update.sh` (pull main, rebuild, restart) on the DigitalOcean server; see `docs/hosting.md`
- `pnpm perf [--log <file>] [--since 2h|1d|<date>] [--top 15]`: sum up the web server's speed lines (`[perf]` in `apps/web/.data/logs/web.log`, written by `apps/web/src/perf/server.ts`; off with `SPARKPLAY_PERF_LOG=off`): slowest requests and server actions, freezes (with builds running), the server's CPU and memory, and how long the database took to open when the server started (it opens at start, `apps/web/src/db/warm.ts`, not on the first request). Tap and page times on the kids' devices are in `/admin/report` (`components/speed-meter.tsx`)
- `pnpm export-games [--out <file.tar.gz>] [--with-models]`: pack every game kids made on this machine or the server (Pixel conversations, specs, designs, builds with QA reports, shipped and last-attempt game files; no names, emails or ages) into one file, to measure the builder and QA on real games (`scripts/lib/export-games.ts`; safe while the app runs)
- `pnpm --filter @sparkplay/web db:generate`: write a migration after changing `apps/web/src/db/schema.ts` (a test fails if the schema and migrations differ). Dev data lives in `apps/web/.data/` (PGlite)
- `pnpm qa --game <path> [--layers static,smoke,...] [--out report.json]`: run the QA agent on one game and print the JSON report (exit 1 on failure; `pnpm -s qa` for clean JSON). Builds the QA package first
- Safari: QA's smoke layer and the shipped check also open games in Playwright's WebKit at iPhone and iPad sizes (`packages/qa/src/safari.ts`). WebKit is its own download: `pnpm --filter @sparkplay/qa exec playwright install --with-deps webkit`; without it the Safari checks are skipped with a note. `SPARKPLAY_QA_WEBKIT=required` (CI) fails when it's missing, `=off` turns them off. The app serves each game page with its CSP's `connect-src` pinned to the game's own folder (`pinConnectSrc` in `packages/spec/src/bundle-csp.ts`; Safari matches `'self'` to nothing in the sandboxed frame), and the shipped check serves it the same way
- `pnpm qa:reference`: run QA on every reference game (prints PASS/FAIL per game); `hill-3d` is the example of a shaped ground walked with Rapier, and the landscape game (QA holds the phone sideways for a game wider than tall); `pup-park-3d` is the "just play" game (`just-play` win: no winning, QA checks it keeps going)
- `pnpm qa --replay <report.json>`: reproduce a report's failures from their seeds and input logs
- `pnpm qa --shipped <built folder> [--manifest <manifest.json>] [--out shot.png]`: open a production build the way the app serves it (sandboxed frame, phone size) and check it draws a game with no errors; the web app's builder runs this on every build before calling it ready (`checkShipped`). On the server a hosted game is in `apps/web/.data/bundles/<game id>/<build id>/dist`
- `pnpm qa:flake [--runs 10] [--game <path> ...]`: run the full QA several times on the same games (default: every reference game) and write which verdicts and checks changed between runs to `benchmark/FLAKE.md` (raw reports in `benchmark/flake/<date>/`; free, no model). Part of the reliability plan (`docs/RELIABILITY-PLAN.md`)
- `pnpm qa:mutation`: break reference games in 36 ways and measure QA's catch rate (writes `docs/qa/mutation-results.md`)
- `pnpm coder --spec <spec.json> [--mode launch|sneak-peek] [--peek <approved peek>] [--attempts 3]`: run the build loop on one spec (coder → sandboxed QA → fix, max 3 attempts); needs `SPARKPLAY_ANTHROPIC_API_KEY` (or `ANTHROPIC_API_KEY`). Output in `games/generated/`
- `pnpm coder --edit <game> --request "<edit>" [--spec <spec.json>]`: edit mode, patches a launched game and re-runs QA
- `pnpm coder --attempt <games/generated/.builds/<id>/attempt-N>`: rebuild one build attempt's game exactly as it was (every attempt keeps its manifest, scripts, scenarios and how it was written in `attempt-N/code/`, or the coder's answer when it wasn't a valid game; `pnpm export-games` includes them) and run QA on it again (free)
- `pnpm bench [--only id,id] [--stages sneak-peek,launch] [--parallel 2] [--director]`: run the benchmark ideas through drafter → sneak peek → launch and write `benchmark/RESULTS.md` (with each launch's looks and picture-match scores); needs `SPARKPLAY_ANTHROPIC_API_KEY` (or `ANTHROPIC_API_KEY`)
- `pnpm bench:looks [--only id,id] [--parallel 3] [--director]`: build the 15 looks-benchmark ideas (`benchmark/looks/ideas.json`) as 3D launches and write the gallery: `benchmark/LOOKS.md` with each game's picture, looks score (0-10) and the judge's notes, plus `benchmark/looks/<date>/`; also at `/admin/looks` in the web app. `--director` designs each idea with the Game Director first (stage 1). Run after a quality change and compare (~$15); needs `SPARKPLAY_ANTHROPIC_API_KEY` (or `ANTHROPIC_API_KEY`)
- `pnpm bench:caching`: measure the build conversation's caching (one build before the caching change, two after, in a temporary worktree) into `benchmark/results/caching-<date>/`; about $2; needs `SPARKPLAY_ANTHROPIC_API_KEY` and the full git history
- `pnpm bench:made [--limit 5] [--only id,id] [--max-credits 150] [--max-openai-usd 3] [--max-claude-usd 2] [--fake]`: the made benchmark (D5): ideas from `benchmark/made/ideas.json` through the real pictures, the piece check and Ludo, spread across the four looks (Flat pieces are drawn, checked and cut out as sprites). Writes `benchmark/MADE.md` (each piece's picture, check, credits and time, and a game frame per idea) and `benchmark/made/<date>/` (the models in `library/`, ignored by git). It has its own caps: a call that could go over one isn't made, and `SPARKPLAY_SPEND_CAP_USD` also caps its OpenAI and Claude dollars together. The first 5 ideas take 150 Ludo credits and about $1; needs `LUDO_API_KEY`, `OPENAI_API_KEY` and a Claude key. `--fake` uses free stand-ins and writes to `games/generated/.bench-made/`
- Paid runs on GitHub (`.github/workflows/paid-run.yml`, started by hand: Actions > paid-run > Run workflow, once it's on main): `caching`, `looks` (`pnpm bench:looks --director`) or `made-5` (`pnpm bench:made --limit 5`; its models are in the run's artifact), with a spend cap of at most $25. Reads the keys from repository secrets and pushes the results to a `paid-run/...` branch. Claude's API refuses our key inside Claude cloud sessions, so paid runs happen there or on a laptop
- `SPARKPLAY_SPEND_CAP_USD=<dollars>` stops any command that calls models through `modelClient` once it has spent that much (calls already running finish, so it can go a little over; pictures and 3D makers aren't counted, except by `pnpm bench:made`)
- `pnpm picture-match --picture <image> --frames <image,image|folder>`: the picture-match judge (`packages/coder-agent/src/picture-match.ts`): how close frames of a built game are to the picture of the world the kid picked, 0-10 on layout, things, style, colors and overall (about 2 cents; Claude key). With `pictureMatch` on (the benchmarks always; the web app only with `SPARKPLAY_BUILD_PICTURE_MATCH=on`, off by default, about 2 cents an attempt) the build loop scores every passing launch set in a world with a picture (the kid's own or a ready world's) against it, in the build log (`qa.pictureMatch`); `pnpm bench:looks` uses that score; a game keeps the picture it was dressed from in `<game>/look/` (not shipped)
- `pnpm look-gallery [--only day,night] [--land]`: the hill-3d reference game drawn under every kind of light the look module has (day, golden, night, underwater, space, indoor; `packages/sdk/src/three/world-look.ts`) into `benchmark/look-gallery/`; run after changing a recipe or an effect. `--land` lays it out on a made-up land with a pond, a path and a high terrace instead (`writeFixtureLand`) and saves the game and a map from above (`LAND.md`): scenery off water and paths, the hero's start, no placeholder shapes; run after changing the layout (`ground-layout.ts`, `land-surface.ts`). Free
- `pnpm pixel:sim [--only id,id] [--turns 8]`: a model role-plays each benchmark kid talking to Pixel; writes `benchmark/PIXEL-RESULTS.md`; needs `SPARKPLAY_ANTHROPIC_API_KEY` (or `ANTHROPIC_API_KEY`)
- `pnpm pixel:safety [--only id,id]`: play the 50 child-safety cases in `benchmark/safety/cases.json` against the real Pixel and write `benchmark/SAFETY-RESULTS.md` (exit 1 on any failure; ~$1; run after any change to Pixel's prompt or model); needs `SPARKPLAY_ANTHROPIC_API_KEY` (or `ANTHROPIC_API_KEY`)
- `pnpm agent list` / `pnpm agent <name> --dry-run`: the business agents (`agents/`, AGENTS.md); a dry run writes what the agent would do (the chief of staff's weekly brief in the roadmap's format, under 200 words, with its full lists in `brief-<date>-details.md`; approvals; changes) to `agents/out/` and acts on nothing outside (it reads open pull requests with `gh api` when it can). `pnpm agent trust-and-safety --dry-run` reads unreviewed safety events from a copy of the dev database (`SPARKPLAY_DB_DIR`) and writes its review queue and cases for the human reviewer. Real runs wait for the owners
- `pnpm tripo [--only id,id] [--style toy|realistic] [--no-animate] [--check]`: the Tripo character test: generates, rigs and animates characters the library lacks and writes `benchmark/tripo/<date>/` (the raw GLBs, about 100 MB per character, stay out of git). `--things "coral,sea flower"` or `--world <file.json> [--limit n]` generates things instead (a world's things with no model yet, most noticed first), without a rig, four at a time. Needs the Tripo key (a network secret on the environment, or `TRIPO_API_KEY`); costs about 20 Tripo credits per thing and 85 per animated character, `--check` only reads the balance
- `pnpm shrink [--in <folder>] [--only id,id] [--tris 6000] [--texture 512]`: shrink generated characters for games (one ~0.5 MB GLB per character with idle, walk, run and jump; from the latest `benchmark/tripo/<date>/models` into `assets/generated/models`, which is committed: private repo, development only until Tripo's paid plan, see its README)
- `pnpm worlds:check`: the worlds extensibility test (Stage 4): checks every world in `benchmark/worlds/` (Tyler's Hometown Pals in the world format, and kids' ideas designed with `docs/worlds/world-designer.md`) against the format (`packages/spec/src/world.ts`) and the model library, and writes `benchmark/WORLDS.md` (exit 1 if a world doesn't fit; free)
- `pnpm world --world <file.json> [--out <folder>] [--dev] [--shots]`: build a world description for the world player (`packages/world`) into `games/generated/world-<id>` (art from generated models in `assets/generated/models`, then real library models; stand-in shapes for the rest) and build it for the browser; `--dev` serves it, `--shots` walks it in headless Chromium and saves screenshots (exit 1 on page errors). Free
- `pnpm pictures [--world <file.json>] [--count 3] [--change "make it night"] [--check]`: draw a world's picture round with OpenAI's image model (with the picture safety checks) into `benchmark/pictures/<date>/<world>/`; `--check` only tests the key. About $0.04 a picture; needs the OpenAI key (`OPENAI_API_KEY`, or a network secret for api.openai.com)
- OpenAI models: any `--model` that starts with `gpt-` (`pnpm coder`, `pnpm bench`, `pnpm bench:looks`) uses OpenAI instead of Claude (`packages/model/src/openai.ts`, same key); in the web app `SPARKPLAY_PICTURES=openai` draws the "Make my own" hero pictures with OpenAI. Google's generative AI (Gemini, Vertex AI) can't be used: its terms forbid apps likely to be used by under-18s
- `pnpm world-looks [--only reef,forest] [--sky]`: make the ready worlds' looks once with the same pipeline as a kid's world (OpenAI draws a picture of each ready place, then its backdrop, ground and sky panorama) into `assets/looks/<place>/` (committed); the builder dresses 3D launches set in that place with them. About $0.19 a world (`--sky` only adds the sky, about $0.06; `--look` only writes each world's kind of light and ground color, free); needs the OpenAI key
- `pnpm cards`: render the 3D models on Pixel's picture cards (`packages/pixel/src/guided.ts` for games, `world-cards.ts` for worlds; generated models too) and a world player picture of each ready world (`world--<id>.jpg`, the place cards) to `apps/web/public/cards/` (headless Chromium; builds the packages it needs first; run after changing the cards)
- `pnpm clips [--only jump,collect-star] [--game <dir>]`: record the journey's gallery clips (a game played by the QA bot, `recordClip` in `packages/qa`) into `apps/web/public/clips/` from the reference games (run `pnpm build` first; free); run again when the games get better
- `pnpm style-cards [--only cartoon]`: draw the look cards (the same scene in each look) into `apps/web/public/cards/style--<id>.jpg` with OpenAI (about $0.04 a card; the Cartoon and Flat cards are hand-drawn stand-ins until this is run; Flat's source is `assets/cards/style--flat.svg`)
- `pnpm voice:model`: put the on-device voice files in `apps/web/public/voice/` (Whisper model from Hugging Face, ~77 MB, once; WebAssembly engine from `node_modules`); without them the microphone button stays hidden
- `pnpm sounds [--in <folder with the Kenney sound packs>] [--music]`: rebuild the sound library in `assets/sounds/` (effects listed in `catalog.json`, generated music loops) that launched games get their sounds from (needs ffmpeg)
- `pnpm audio --in <folder> --out <folder> [--select <list>]`: convert WAVs to loudness-normalized OGG + M4A, keeping license files (needs ffmpeg)

## Rules that must always hold

**Games must be deterministic.**
- Game code never calls `Math.random`, `Date.now`, `performance.now` or `setTimeout` directly.
- It uses the SDK's seeded RNG, clock and timers instead, so any QA failure can be replayed from a seed and an input log.

**Games are locked down.**
- No network requests, external links, cookies, local storage of personal data, or `eval`.
- Games can only use what the SDK exposes. Static QA enforces this, so keep the allow-list in `packages/qa` up to date.

**The test API never ships enabled.**
- `window.__spark` (state, inputs, time scale, cheats) exists only in test builds.
- Production builds must strip it. Add a test that proves this.

**Child safety comes first.**
- No free-text chat between players.
- No personal data inside games.
- No real people's names or likenesses.
- No content imitating well-known franchises.
- When unsure, flag it rather than allow it.

**Keep the agent manual in sync.**
- Any change to a public SDK API must update `docs/agent-manual` in the same task.
- The coder agent only knows what the manual says.
- `packages/sdk/src/manual.test.ts` fails if a behavior, hook, win rule, `createGame` option or script context member is missing from the manual.

**Asset slots are standard.**
- Every game loads art and sound through the SDK's named asset slots (hero, enemies, collectibles, hazards, background layers, sfx, music, ui), never hard-coded paths. This keeps asset packs swappable.

**Secrets live in environment variables** and are never committed.

## Definition of done for a task

- Code builds with no TypeScript errors and passes lint.
- New behavior has unit tests. SDK blocks also have a working example in a reference game.
- `pnpm test` passes. If QA code changed, `pnpm qa:reference` still passes on all reference games.
- Docs and `TASKS.md` are updated.

## Working style

- Prefer small, reviewable changes. Explain what you changed and how you tested it at the end of each task.
- Ask before adding a new dependency, changing a schema in a breaking way, or deviating from `PLANNING.md`.
- If a task is bigger than expected, split it in `TASKS.md` and do the first part.
- After a merge to main (or when finishing work that will be merged), remind the owner to update the internal server with `deploy/update.sh`, and name any new settings or keys it needs in `/etc/sparkplay.env` (`docs/hosting.md`).
