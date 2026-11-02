# @sparkplay/coder-agent

Turns a Game Spec into a game: a manifest and, when the blocks can't express part of the idea,
a small `src/scripts.ts`.

- **Knowledge:** the agent manual (`docs/agent-manual`, in reading order) plus every reference
  game and manual example, sent as one cached system prompt. The coder knows nothing else.
- **Model:** `claude-opus-5-5` through the official `@anthropic-ai/sdk`, streaming, adaptive
  thinking, effort `high`, and server-side refusal fallbacks (`fallbacks: "default"`).
  Credentials come from the environment (`ANTHROPIC_API_KEY` or an `ant auth login` profile);
  never commit a key. Tests use `FakeModelClient`.
- **Answer format:** a ```` ```json ```` block (the manifest) and an optional ```` ```ts ````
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
