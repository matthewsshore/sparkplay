# @sparkplay/coder-agent

Turns a Game Spec into a game: a manifest and, when the blocks can't express part of the idea,
a small `src/scripts.ts`.

- **Knowledge:** the agent manual (`docs/agent-manual`, in reading order) plus every reference
  game and manual example, sent as one cached system prompt. The coder knows nothing else.
- **Model:** `claude-opus-5-5` through the official `@anthropic-ai/sdk`, streaming, adaptive
  thinking, effort `high`, and server-side refusal fallbacks (`fallbacks: "default"`).
  Credentials come from the environment (`ANTHROPIC_API_KEY` or an `ant auth login` profile);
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
