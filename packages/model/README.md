# @sparkplay/model

The model client behind Sparkplay's agents (coder, QA scenario writer and vision judge, Pixel).

- `AnthropicModelClient`: Claude through the official `@anthropic-ai/sdk` (default
  `claude-opus-5-5`; streaming, adaptive thinking, a cached system prompt, server-side refusal
  fallbacks; text and PNG image content). Credentials come from
  `SPARKPLAY_ANTHROPIC_API_KEY` (sent to `SPARKPLAY_ANTHROPIC_BASE_URL` or the public API, never
  an inherited `ANTHROPIC_BASE_URL`), else `ANTHROPIC_API_KEY` or an `ant auth login` profile.
  Use the Sparkplay name in Claude Code cloud sessions, which drop `ANTHROPIC_*` variables.
- `FakeModelClient`: scripted answers for tests.
- `costOf`, `trackCost`, `PRICES`: token usage and cost per call, priced by the model that answered.
