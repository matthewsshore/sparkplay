# Sparkplay agent manual

This manual is everything the coder agent knows about building Sparkplay games.
If it isn't written here, assume it doesn't exist. Keep it in sync with the SDK:
any change to a public SDK API updates this manual in the same task.

> Status: early. Only the bootstrap API exists so far. The manifest format, building
> blocks, rules and annotated examples are added as the SDK grows (see `TASKS.md`).

## Game folder layout

Every game is a folder (reference games live in `games/reference/<name>`):

```
index.html        Page with a <div id="game"> and <script type="module" src="/src/main.ts">
src/main.ts       Entry point: starts the game through @sparkplay/sdk
vite.config.ts    Copy from games/reference/blank unchanged
tsconfig.json     Copy from games/reference/blank unchanged
package.json      Depends on "@sparkplay/sdk": "workspace:*"
```

Games import **only** from `@sparkplay/sdk`. Never import `phaser` or any other package directly.

Run a game locally with `pnpm dev --game <name>`.

## API reference

### `createGame(options): SparkGame`

Starts a game inside the page. Currently it shows one blank scene with a centered title.
(It will load a game manifest once the SDK runtime exists.)

| Option            | Type                    | Default       | Notes                                 |
| ----------------- | ----------------------- | ------------- | ------------------------------------- |
| `parent`          | `string \| HTMLElement` | required      | Element or element id to mount into   |
| `width`           | `number`                | `720`         | Logical width, whole number 1–4096    |
| `height`          | `number`                | `1280`        | Logical height, whole number 1–4096   |
| `backgroundColor` | `string`                | `"#1b1a2e"`   | Must be `#rrggbb`                     |
| `title`           | `string`                | `"Sparkplay"` | Text shown in the middle of the scene |

The canvas keeps its logical size and scales to fit the screen, centered. The default
is 9:16 portrait (phone first).

Invalid options throw an `Error` whose message names the option and what was expected,
e.g. `createGame: "width" must be a whole number between 1 and 4096, got 0.`

Returns a `SparkGame`:

- `destroy()`: stops the game and removes its canvas.

### Example

```ts
import { createGame } from '@sparkplay/sdk';

createGame({ parent: 'game', title: 'Dragon Star Dash' });
```

See `games/reference/blank` for the complete minimal game.
