# @sparkplay/model

The model client behind Sparkplay's agents (coder, QA scenario writer and vision judge, Pixel).

- `AnthropicModelClient`: Claude through the official `@anthropic-ai/sdk` (default
  `claude-opus-5-5`; streaming, adaptive thinking, a cached system prompt, server-side refusal
  fallbacks; text and PNG image content). Credentials come from `ANTHROPIC_API_KEY` or an
  `ant auth login` profile.
- `FakeModelClient`: scripted answers for tests.
- `costOf`, `trackCost`, `PRICES`: token usage and cost per call, priced by the model that answered.
