# Sparkplay agent manual

This manual is everything the coder agent knows about building Sparkplay games.
If it isn't written here, assume it doesn't exist. Keep it in sync with the SDK:
any change to a public SDK API updates this manual in the same task (a test checks that every
block, hook and option is documented).

## Read in this order

1. **This page**: what a game is and how its folder looks.
2. [`rules.md`](rules.md): the rules every game must follow (determinism, lockdown, safety).
3. [`manifest-guide.md`](manifest-guide.md): how to write a manifest, step by step, plus a
   fairness checklist and fixes for common validation errors.
4. [`blocks.md`](blocks.md): every block (behavior) with its settings and defaults, plus input,
   camera, tile maps, level generation, sound, HUD and asset slots.
5. [`api.md`](api.md): `createGame`, script functions and the script context.
6. [`examples.md`](examples.md): six complete, tested games to copy from.

## What a game is

A game is a **manifest** (`src/manifest.json`: assets, entities, rules, scenes, hooks) plus, only
when needed, a few small **script functions** (`src/scripts.ts`). The SDK runs the rest: movement,
collisions, scoring, winning and losing, the HUD, sound, input on phone and desktop.

## Game folder layout

Every game is a folder (reference games live in `games/reference/<name>`):

```
index.html        Page with a <div id="game"> and <script type="module" src="/src/main.ts">
src/manifest.json The game manifest
src/asset-pack.json Written by the platform's asset pipeline ({} until there is art). Don't edit.
src/main.ts       Entry point: createGame({ parent, manifest, assets, scripts })
vite.config.ts    Copy from games/reference/blank unchanged (it controls test builds)
tsconfig.json     Copy from games/reference/blank unchanged
package.json      Depends on "@sparkplay/sdk": "workspace:*"
```

Games import **only** from `@sparkplay/sdk`. Never import `phaser` or any other package directly.

Run a game locally with `pnpm dev --game <name>`.

Scripts go in `src/scripts.ts` and are passed to `createGame` (see `api.md`).
