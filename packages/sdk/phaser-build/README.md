# Custom Phaser build

The SDK doesn't use the full Phaser (no physics engines, tilemaps, DOM elements, plugins), so it
ships a custom build: `phaser-core` plus only the game objects the SDK uses (Image, Graphics,
Text, Container, TileSprite, Rectangle, Arc, Particles). Games are ~242 KB gzipped instead of
~362 KB with the full build.

- `phaser-entry.cjs`: what goes in (a copy of Phaser's `src/phaser-core.js` with additions).
- `vite.config.mjs`: builds it into `src/phaser/vendor/phaser-sparkplay.js` (one ES module),
  replacing Phaser's `typeof FLAG` build flags (WebGL + Canvas + sound on; debug, 3D and
  Facebook Instant off).
- `src/phaser/vendor/phaser-sparkplay.d.ts`: the types come from the `phaser` package.

When the SDK starts using another Phaser feature (a new game object, loader file type...),
add it to `phaser-entry.cjs` and run `pnpm --filter @sparkplay/sdk phaser`. A missing factory
shows up as an error when QA's smoke layer starts the reference games (`pnpm qa:reference`).
