# A world's look from the kid's picture, 2026-11-24 (task 7a)

From the rehearsal's picked candy-island picture, OpenAI's image model (`gpt-image-2.6-flare`,
edits with the picture as input, medium quality) drew:

- **A backdrop** (1536 x 1024, 12 s): "the same world in the same art style, as a wide background
  painting for a side-scrolling 3D game: only the sky and the distant scenery, no characters,
  nothing in the foreground, an empty lower edge". The same floating candy islands, waterfalls
  and castles, far away, with room in front for the game.
- **A ground texture** (1024 x 1024, 8 s): "a seamless tileable texture of the ground material,
  seen straight from above". The candy path, and it tiles with no visible seams (shown 2 x 2).

About $0.08 for both. Good enough to build the rest of the pipeline on (`look-sheet.jpg`).

**In a game (7b):** the engine draws the backdrop as a far painting and covers the ground blocks
with the ground texture; with the kid's made robot as the hero, the reference platformer becomes
the candy island (`in-game.png`).
