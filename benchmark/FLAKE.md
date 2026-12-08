# QA flakiness

Run on 2026-12-08 at commit `643c3f9` with `pnpm qa:flake`: each game's QA run 10 times on the same files. Scenarios: frozen (each game's saved scenarios).

- Games: 13; verdict changed between runs: **0**
- Flaky checks (failed in some runs, not all): **2**, of which 0 can fail a game (blocker or major)

| Game              | Passed | Verdict | Flaky checks | Always failing | Mean time |
| ----------------- | ------ | ------- | ------------ | -------------- | --------- |
| blank             | 10/10  | pass    | 0            | 0              | 13 s      |
| bunny-garden-dash | 10/10  | pass    | 0            | 0              | 13 s      |
| cat-vs-broccoli   | 10/10  | pass    | 0            | 0              | 14 s      |
| dragon-star-dash  | 10/10  | pass    | 0            | 0              | 14 s      |
| fox-forest        | 10/10  | pass    | 0            | 0              | 16 s      |
| hill-3d           | 10/10  | pass    | 0            | 0              | 19 s      |
| meadow-3d         | 10/10  | pass    | 0            | 0              | 16 s      |
| robo-rush         | 10/10  | pass    | 0            | 0              | 15 s      |
| web-eyfsnv        | 0/10   | fail    | 0            | 1              | 52 s      |
| web-hiuasl        | 0/10   | fail    | 0            | 1              | 4 s       |
| web-ij9xbj        | 10/10  | pass    | 2            | 0              | 39 s      |
| web-l5ykg0        | 10/10  | pass    | 0            | 0              | 43 s      |
| web-ooqt6u        | 0/10   | fail    | 0            | 1              | 5 s       |

## Checks that failed

### web-eyfsnv

- 10/10 (every run, smoke, minor): Low frame rate: 2 fps. Drawing is what holds it back: the game code itself keeps up.
- 10/10 (every run, play, major): Scenario "the unicorn stays close behind the hedgehog as it moves around" failed at step 6: Expected player.x > 4280, got 4277.5.

### web-hiuasl

- 10/10 (every run, static, blocker): index.html must carry the game Content-Security-Policy meta tag unchanged (network lockdown).

### web-ij9xbj

- 8/10 (flaky, smoke, minor): Low frame rate: 3 fps.
- 2/10 (flaky, smoke, minor): Low frame rate: 3 fps. Drawing is what holds it back: the game code itself keeps up.

### web-l5ykg0

- 10/10 (every run, smoke, minor): Low frame rate: 6 fps.

### web-ooqt6u

- 10/10 (every run, static, blocker): index.html must carry the game Content-Security-Policy meta tag unchanged (network lockdown).
