# @sparkplay/coder-agent

Turns a Game Spec into a game: a manifest and, when the blocks can't express part of the idea,
a small `src/scripts.ts`.

- **Knowledge:** the agent manual (`docs/agent-manual`, in reading order) plus every reference
  game and manual example, sent as one cached system prompt. The coder knows nothing else.
- **Model:** `claude-opus-5-5` through the official `@anthropic-ai/sdk`, streaming, adaptive
  thinking, effort `high`, and server-side refusal fallbacks (`fallbacks: "default"`).
  Credentials come from the environment (`SPARKPLAY_ANTHROPIC_API_KEY`, `ANTHROPIC_API_KEY` or an `ant auth login` profile);
  never commit a key. Tests use `FakeModelClient`.
- **Answer format:** a ` ```json ` block (the manifest) and an optional ` ```ts `
  block (scripts). Invalid manifests go back to the model with the readable validation errors
  (up to 2 fix rounds).
- **Output:** `writeGame()` writes a runnable game folder from the blank template into
  `games/generated/<id>` (git-ignored), linked to the SDK so it builds without an install.
- **Cost:** every call reports token usage; `costOf(usage, model)` prices it.

```ts
import { AnthropicModelClient, generateGame, writeGame } from '@sparkplay/coder-agent';

const result = await generateGame({ spec, model: new AnthropicModelClient(), mode: 'sneak-peek' });
if (result.ok) writeGame(result.manifest!, result.scripts);
```

## Sandbox

The coder's output is untrusted, so it is built and QA-ed in a sandbox:

- `NetnsSandbox` (Linux): a fresh network namespace with only loopback up (`unshare -rn`, no root
  needed). The game can't reach the internet, but QA can still serve it to its own browser.
- Only safe environment variables pass in (`PATH`, `HOME`, `PLAYWRIGHT_BROWSERS_PATH`, ...). API
  keys and tokens never do, and extras with secret-looking names are refused.
- A time limit kills the whole process group (builds, browsers).
- `ProcessSandbox` is a fallback for machines without namespaces. It applies the same env and
  time limits but is **not isolated**. `defaultSandbox()` picks the best one available.

`runQaInSandbox(gameDir, { sandbox })` runs the whole QA agent (build included) inside the
sandbox and returns its report. Build QA first: `pnpm --filter @sparkplay/qa build`.

## Build loop

`buildGameFromSpec({ spec, model })` runs spec → code → QA → fix → retry, at most 3 attempts:

1. The coder answers with a manifest (and scripts). Invalid manifests get up to 2 quick fix rounds
   inside the attempt. If it's still invalid, the next attempt asks it to start again.
2. The game is written to `games/generated/<id>` and QA runs on it in the sandbox.
3. If QA fails, the next attempt continues the same conversation with the QA failures (blockers
   first, at most 12), so the coder can see its own earlier answer.

Before QA runs the first valid game, the QA agent writes 3–8 scenario tests from the spec
(`writeScenarios` in `packages/qa`, format in `docs/qa/scenarios.md`). It has its own prompt and
conversation and sees only the spec and the game's names (entity ids, scenes, rules), so the tests
check what the kid asked for. They are saved as `scenarios/spec-<n>.json` in the game and reused on
later attempts (rewritten only if a rebuild renamed an entity they use). Turn this off with
`specScenarios: false`; use a different model for it with `qaModel`.

Each attempt logs the coder's calls, tokens, cost (priced by the model that answered) and time,
plus QA's result and time. Reports and the build log go to
`games/generated/.builds/<id>/` (`attempt-N/report.json`, `build-log.json`).

Two build modes:

- **Sneak peek** (`mode: 'sneak-peek'`): one scene, a taste of the core loop a kid can finish in
  about a minute. The game is written with `createGame({ sneakPeek: {} })`, so it runs with the
  SDK's sneak-peek time limit and sketch art. QA notes (minor) a peek that can't be won before it
  ends.
- **Launch** (`mode: 'launch'`, the default): the full game. With `approvedPeek` (the manifest and
  scripts the kid played), the coder extends that peek instead of starting over, and its locked
  core (player, movement, controls, how you win and lose) must stay: a launch that changes it goes
  back to the coder like a validation error.

From the command line (needs `SPARKPLAY_ANTHROPIC_API_KEY` or `ANTHROPIC_API_KEY`):

```bash
pnpm coder --spec packages/spec/examples/dragon-star-dash.json [--mode sneak-peek] [--attempts 3]
pnpm coder --spec <spec.json> --peek games/generated/<approved peek>   # launch from a peek
```

## Edit mode

`editGame({ game, request, model })` patches a launched game instead of rebuilding it:

- The coder sees the launched manifest and scripts plus the kid's request, and answers with a
  **JSON Patch** (RFC 6902) against the manifest (at most 40 operations), plus a complete new
  `scripts.ts` only if the scripts must change, and one sentence for the kid.
- The patch must apply cleanly, give a valid manifest and leave the **locked core** alone: the
  player, its movement, the controls, how you win (no new win types) and how you lose (lives and a
  time limit stay or stay absent; their counts can change). Problems go back for up to 2 quick
  fix rounds.
- The edited game is written as a new folder (the launched one is untouched) and QA re-runs on
  it, including the launched game's scenarios. If `spec` (the spec after the edit) is given, the
  QA agent rewrites the spec scenarios for it first. A QA failure gets one fix attempt, again as a
  complete patch against the launched manifest, so the result is always one patch.

```bash
pnpm coder --edit games/generated/dragon-star-dash --request "I want 5 lives" [--spec edited-spec.json]
```

## Edit classifier

`classifyEditRequest({ launch, current, request, model })` decides what kind of edit a kid's
request is, before any game code changes:

1. A model turns the request into a JSON Patch on the Game Spec (or says it's a different game,
   or flags it as not OK for a kids' game: real people, franchises, personal information, chat,
   too scary. When unsure, it flags). A cheaper model is fine here.
2. `classifyEdit` in `@sparkplay/spec` classifies the patched spec deterministically:
   - **new-game**: a locked core field changes (hero role, goal, movement, controls, kind of win or
     lose), or **drift from the launch spec** reaches 0.5;
   - **extension**: new enemies, items, hazards, power-ups, levels or a new win target;
   - **minor**: names, looks, setting, art style, music, difficulty, counts (lives, seconds).

Drift (0..1) is a weighted share of the spec that differs from the launch spec, so a string of
small edits can't add up to a different game. Weights are in `DRIFT_WEIGHTS`.
