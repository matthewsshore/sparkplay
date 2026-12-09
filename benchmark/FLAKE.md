# QA flakiness

Run on 2026-12-09 at commit `0ceda42` with `pnpm qa:flake`: each game's QA run 5 times on the same files. Scenarios: frozen (each game's saved scenarios).

- Games: 18; verdict changed between runs: **0**
- Flaky checks (failed in some runs, not all): **0**, of which 0 can fail a game (blocker or major)

| Game | Passed | Verdict | Flaky checks | Always failing | Mean time |
| --- | --- | --- | --- | --- | --- |
| blank | 5/5 | pass | 0 | 0 | 12 s |
| bunny-garden-dash | 5/5 | pass | 0 | 0 | 13 s |
| cat-vs-broccoli | 5/5 | pass | 0 | 0 | 13 s |
| dragon-star-dash | 5/5 | pass | 0 | 0 | 14 s |
| fox-forest | 5/5 | pass | 0 | 0 | 14 s |
| hill-3d | 5/5 | pass | 0 | 0 | 16 s |
| meadow-3d | 5/5 | pass | 0 | 0 | 14 s |
| robo-rush | 5/5 | pass | 0 | 0 | 13 s |
| web-eyfsnv | 5/5 | pass | 0 | 0 | 38 s |
| web-hiuasl | 0/5 | fail | 0 | 1 | 3 s |
| web-ij9xbj | 5/5 | pass | 0 | 0 | 29 s |
| web-l5ykg0 | 5/5 | pass | 0 | 0 | 32 s |
| web-ooqt6u | 0/5 | fail | 0 | 1 | 3 s |
| real-web-1rlzxw | 5/5 | pass | 0 | 0 | 15 s |
| real-web-djpgql | 5/5 | pass | 0 | 0 | 13 s |
| real-web-m4lvho | 5/5 | pass | 0 | 0 | 13 s |
| real-web-vs1keg | 5/5 | pass | 0 | 0 | 14 s |
| real-web-xi1ahn | 5/5 | pass | 0 | 0 | 13 s |

## Checks that failed

### web-eyfsnv

- 5/5 (every run, smoke, minor): Low frame rate: 3 fps. Drawing is what holds it back: the game code itself keeps up.
- 5/5 (every run, play, minor): Scenario "the unicorn stays close behind the hedgehog as it moves around" failed at step 6: Expected player.x > 4280, got 4277.5. (advice only: a test QA's writer guessed from the spec, worth a look but not a failure)

### web-hiuasl

- 5/5 (every run, static, blocker): index.html must carry the game Content-Security-Policy meta tag unchanged (network lockdown).

### web-ij9xbj

- 5/5 (every run, smoke, minor): Low frame rate: 5 fps.

### web-l5ykg0

- 5/5 (every run, smoke, minor): Low frame rate: 7 fps.

### web-ooqt6u

- 5/5 (every run, static, blocker): index.html must carry the game Content-Security-Policy meta tag unchanged (network lockdown).

### real-web-m4lvho

- 5/5 (every run, play, minor): Scenario "after the cat loses its last life, the game restarts at level 1 with 5 lives" failed at step 27: sceneIndex never became == 0 within 15 s (it is 1). (advice only: a test QA's writer guessed from the spec, worth a look but not a failure)

### real-web-vs1keg

- 5/5 (every run, play, minor): Scenario "after losing the last life the game restarts at level 1 with 5 lives" failed at step 15: sceneIndex never became == 0 within 15 s (it is 1). (advice only: a test QA's writer guessed from the spec, worth a look but not a failure)

