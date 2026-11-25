# Rules

These always hold. Static QA and lint check most of them; a game that breaks one fails QA.

## Games must be deterministic

The same seed and inputs must always give the same game, so any QA failure can be replayed.
Lint fails the build if game code uses any of these:

| Never use                                                     | Use instead                          |
| ------------------------------------------------------------- | ------------------------------------ |
| `Math.random`, `crypto.getRandomValues`, `crypto.randomUUID`  | `context.rng`                        |
| `Date.now`, `new Date()`, `performance.now`                   | `context.time` / `context.sceneTime` |
| `setTimeout`, `setInterval`, `setImmediate`, `queueMicrotask` | `context.timers.after` / `.every`    |
| `clearTimeout`, `clearInterval`                               | `context.timers.cancel`              |
| `requestAnimationFrame`                                       | an `update` hook                     |

The same applies through `window.`, `globalThis.` and `self.`.

## Games are locked down

Games can't use the network or leave the page. `createGame` blocks `fetch`/`XMLHttpRequest` to
other sites, `WebSocket`, `EventSource`, WebRTC, `sendBeacon`, `window.open`, external links
and forms, and each game's `index.html` carries a Content-Security-Policy that enforces the
same in the browser. Keep the `<meta http-equiv="Content-Security-Policy">` line from
`games/reference/blank/index.html` unchanged. All art and sound comes through asset slots.

## Never use the test API

`window.__spark` is QA's test API. It only exists in test builds and lint fails if game code
touches it. Keep `vite.config.ts` exactly as in `games/reference/blank`: its `__SPARK_TEST__`
setting is what removes the test API from production builds.

## Never write the level's size into a script

The builder can lay a level out on a much bigger ground than the manifest you wrote: a 3D
walk-around level becomes an endless world, with your layout moved onto the land in its middle.
So a script must never hold scene sizes or positions as numbers (`const SCENE_WIDTH = 4320`,
`clamp(x, 40, 4280)`): a helper clamped to them gets stuck far from the player. Read
`context.area` (where the level's layout is: edges, random spots) and `context.scene` (the
whole scene) instead, and place things relative to the player or to entities.

## When a script throws

If a script function or timer callback throws, the SDK reports it (console, host app, and the
platform's error tracking), skips that call and keeps the game running. After 50 errors the
game stops. Reports include the seed and input log so the failure can be replayed, so write
scripts that check for `null` (e.g. `context.player` can be `null` between scenes).

## Asset slots, never paths

All art and sound comes through the manifest's named asset slots. Never write file paths or
URLs in a game. The platform fills slots with asset packs, so packs stay swappable.

## Child safety

- No free-text chat or text input of any kind. Text comes only from the manifest (`intro`)
  and scripts (`say`), and is reviewed with the game.
- No personal data in games (no names of real people, no asking for anything about the
  player).
- No real people's names or likenesses, and nothing that imitates well-known franchises,
  characters or brands. Make original characters from the kid's idea.
- Keep it kind: no gore, no scary or mean content. Losing is "Oh no!", never harsh.
- When unsure, leave it out and flag it in the build notes.

## What static QA checks

Before a game is played, QA checks it without running it. Any of these fails the build:

- Type errors (`tsc` with the game's `tsconfig.json`).
- Lint: determinism (no `Math.random`, `Date.now`, timers...), lockdown (no `document`,
  `window`, `localStorage`, `fetch`, `eval`, `new Function`, dynamic `import()`), imports only
  from `@sparkplay/sdk` and the game's own files, no top-level `let`/`var`, no copying `Math` or
  `Date` into a variable.
- Template files unchanged: `vite.config.ts` (test API flag), `index.html` (CSP), `main.ts`
  passing `assets` from `./asset-pack.json`, and `package.json` depending only on
  `@sparkplay/sdk`.
- The production build succeeds, contains no test API, and is under the size limit.
