# Ready worlds' looks

Made once with `pnpm world-looks` (PLANNING.md, 2026-11-24): for each ready place, OpenAI drew a
picture of the world from its words, then a far backdrop and a ground texture from that picture
(the same pipeline as a kid's own world, `drawWorldArt` in `packages/coder-agent/src/world-look.ts`).
The builder dresses a 3D launch set in one of these places with its look (`readyWorldLook`, by the
setting's words in `index.json`). Things come from the model packs.

- `<place>/picture.jpg`: the drawn world (the source; not used by games)
- `<place>/backdrop.jpg`: the far backdrop behind a side-on level, or the sky around a walk-around one
- `<place>/ground.jpg`: the ground, tiled on terrain and floors

- `layout` in `index.json`: the picture's land and where its things stand, read from the picture by
  hand; walk-around games are drawn inside it (`packages/coder-agent/src/world-layout.ts`). A redrawn
  picture drops its layout: write a new one for it, and check it with `pnpm look-gallery --worlds`.

Generated with OpenAI's image model (`gpt-image-2.6-flare`) on 2026-11-24. Run again after
changing the pipeline (`--only reef,forest` for some; about $0.13 a world).
