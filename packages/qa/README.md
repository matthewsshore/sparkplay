# @sparkplay/qa

The QA agent. Most checks are plain code; AI is used only where judgment is needed.

```bash
pnpm qa --game games/reference/fox-forest           # all layers, JSON report on stdout
pnpm -s qa --game <path> --layers static,smoke       # some layers, clean JSON
pnpm qa:reference                                     # every reference game, PASS/FAIL list
```

The report format is in `TASKS.md` ("QA report format"). A game passes when no failure is a
`blocker` or `major`. Work files (builds, screenshots, replays) go to `<game>/.qa/`.

## Layers

| Layer      | What it checks                                                                                                                                                                                                                                                                   |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| static     | Manifest valid; types; lint (determinism, lockdown, SDK-only imports); template files (test API flag, CSP, asset pack); production build, no test API, bundle size                                                                                                               |
| smoke      | Test build in headless Chromium at a phone viewport: starts, no errors, keeps 60 steps/s, responds to input                                                                                                                                                                      |
| play       | 3a generic bots per movement style; 3b random-input fuzzing; 3c the game's scenario tests                                                                                                                                                                                        |
| fairness   | Can it be won, and is it fair? Static checks (enough targets, platformer jump reachability, runner obstacles vs. jump), a cheats-on run that must win, a no-input run that must not win, and cheats-off runs on 3 seeds (not all lost within 10 s; some progress)                |
| spec-match | Things the kid must see have pictures; checkpoint screenshots (start, playing, end) aren't blank and the player and things on screen stand out from the background. Checkpoints are saved for the vision judge (`judgeSpecMatch`), which the build loop runs outside the sandbox |

Failures from play and fairness carry a `replay` (seed + input log file) so they can be reproduced.

```bash
pnpm qa --game <path> --out report.json
pnpm qa --replay report.json            # replays each failure; prints REPRODUCED / NOT REPRODUCED
```

The replay opens the game's test build, restarts it with the failure's seed and feeds the input
log back step by step (actions, pointer, cheats, teleports). Scenario failures are re-run as
scenarios. It exits 1 if any failure reproduced.

## Scenario tests (`<game>/scenarios/*.json`)

JSON scripts against the test API. A file holds one scenario or a list. The QA agent writes
them from the spec (`writeScenarios`, saved as `spec-<n>.json`); reference games have
hand-written ones. The full format reference is `docs/qa/scenarios.md`.

```json
{
  "name": "collecting a star increases the score",
  "seed": 1,
  "steps": [
    { "do": "cheat", "invincible": true },
    { "save": "score", "as": "before" },
    { "do": "teleport", "to": { "entity": "star" } },
    { "expect": "score", "op": ">", "value": "$before" }
  ]
}
```

Steps:

- `{ "do": "cheat", "invincible": true }`
- `{ "do": "teleport", "to": { "x": 100, "y": 200 } }` or `{ "to": { "entity": "star", "dx": 0, "dy": -100 } }` (nearest copy)
- `{ "do": "input", "actions": ["right"], "pointer": { "x": 1, "y": 2 } }` (held until the next input)
- `{ "do": "tap", "x": 100, "y": 200 }`
- `{ "do": "wait", "seconds": 1 }`
- `{ "do": "waitUntil", "expect": "<quantity>", "op": ">=", "value": 3, "seconds": 10 }`
- `{ "save": "<quantity>", "as": "name" }`, then compare with `"value": "$name"`
- `{ "expect": "<quantity>", "op": "==", "value": 2 }` (ops `==` `!=` `>` `>=` `<` `<=`)

Quantities: `score`, `lives`, `status`, `sceneIndex`, `sceneId`, `time`, `message`, `player.x`,
`player.y`, `count.<entity>` (live copies), `collected.<entity>`, `defeated.<entity>`,
`powerUps.<effect>` (seconds left).

Tip: teleporting can land on several overlapping copies at once, so prefer `>=` to `==` for
counts after a teleport.

## Mutation testing

```bash
pnpm qa:mutation                  # all mutations (several minutes); writes docs/qa/mutation-results.md
pnpm qa:mutation --only csp-removed,crash-late
```

`src/mutation/mutations.ts` breaks reference games in 36 ways (template, determinism, lockdown,
crashes, frozen player, spawn floods, unwinnable or unfair games, invisible player, blank
screen) and records which layer should catch each. The catch rate is QA's headline number
(Phase 0 target: 95%).
