# Reference games

Hand-built games that exercise the SDK's blocks. They double as worked examples
for the coder agent (see `docs/agent-manual`). Each game lives in its own folder
here and is a pnpm workspace package.

Each game has `build` (production, `dist/`) and `build:test` (test build with the
`window.__spark` test API, `dist-test/`; see `docs/test-api.md`).

| Game               | What it shows                                                           |
| ------------------ | ----------------------------------------------------------------------- |
| `blank`            | The smallest valid manifest                                             |
| `dragon-star-dash` | Flying, collectibles, spawner, patrolling hazards, lives, a script hook |

Run one with `pnpm dev --game <name>`. Each game has a headless test in `src/*.test.ts`
that plays it with `@sparkplay/sdk/headless`.
