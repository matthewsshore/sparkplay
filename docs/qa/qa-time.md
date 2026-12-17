# QA time per game (roadmap C5, 2026-12-17)

A full QA run (all five layers) on each reference game, before and after running QA's independent parts alongside each other. Same machine (4 CPUs, Chromium only: WebKit can't be downloaded in this container), mean of 2 runs each, `runQa` with every layer. Verdicts: every game passed with no failures in all 4 runs.

| Game              | Before | After  | Change |
| ----------------- | ------ | ------ | ------ |
| blank             | 9.7 s  | 7.8 s  | -20%   |
| bunny-garden-dash | 10.2 s | 8.0 s  | -21%   |
| cat-vs-broccoli   | 10.4 s | 8.1 s  | -22%   |
| dragon-star-dash  | 10.9 s | 8.5 s  | -22%   |
| fox-forest        | 11.4 s | 8.5 s  | -26%   |
| hill-3d           | 13.0 s | 10.3 s | -21%   |
| meadow-3d         | 11.0 s | 8.5 s  | -23%   |
| robo-rush         | 10.7 s | 8.1 s  | -24%   |
| **All 8**         | 87.2 s | 67.8 s | -22%   |

Same verdicts: `pnpm qa:flake --runs 3` changed no verdict and found no flaky check (24 runs, all pass), and `pnpm qa:mutation` still catches 36 of 36, each in the same layer as before.

## What runs alongside what

Nothing runs alongside smoke's speed check (4 s of real time measuring frames and steps a second), so its numbers mean what they did.

1. At the start: the test build (Vite, `mode: test`), the static layer's lint and its production build.
2. Smoke in Chromium, alone (`timed`).
3. Then at once: the static layer's type check (about 2.3 s, the slowest static part, and it never finds a blocker), smoke in Safari (iPhone and iPad at once), play then fairness (fairness reads play's bot runs), and spec-match.

The report is the same as running the layers one by one: a layer after a blocker is reported as skipped even if it already ran, failures keep their order, and the production build of code that lint blocked is dropped with its sizes. One Chromium serves every layer of a run (it was launched four times).

## Reusing the production build

QA's static layer already builds the game for production (size limits, test API stripped); the app then built it again to host it. QA now notes which source it built (`build.source.json`, a hash of the game's files), and the app copies QA's build when the game is unchanged since (`reusableBuild`, `packages/qa/src/build-reuse.ts`), else it builds with Vite as before. The shipped check still opens what is hosted. The shipped check's two Safari sizes also run at once.
