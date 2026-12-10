# Looks, step 1: the honest measurement (2026-12-10)

The owner's bar: a mean looks score of **7 or more**, on any game a kid asks for, not only the
benchmark's. Step 1 measured where we really are before changing the builder: with the 3D maker on
(what a kid gets), on 15 ideas the builder was never tuned on, and with a check that the judge is
steady enough for a bar of 7 to mean something.

## Results

| Run                                | Ideas | Built | Mean looks | At 7+ | Cost   |
| ---------------------------------- | ----- | ----- | ---------- | ----- | ------ |
| Usual ideas, no maker (2026-12-09) | 15    | 14    | 5.1        | 1     | $14.00 |
| Usual ideas, Ludo maker            | 15    | 15    | **5.5**    | 1     | $19.57 |
| Fresh ideas, no maker              | 15    | 13    | 4.8        | 1     | $17.19 |
| Fresh ideas, Ludo maker            | 15    | 13    | **5.2**    | 1     | $16.10 |

- **The judge is steady.** Each fresh game re-scored 3 more times on the same screenshots: a game's
  scores spread 0.5 on average, at most 1, none by 2; the mean came out 4.8 every time
  (`LOOKS-STEADY.md`). The gap to 7 is real.
- **Fresh ideas score a little lower** than the usual ones (4.8 against 5.1): some tuning to the
  benchmark, but not much. Fresh ideas stay out of the work from now on.
- **The 3D maker adds about 0.4** on both sets. It is worth having, but it is not what stands
  between us and 7.

## What the maker run found (fixed, or a task)

- **Animal heroes were dropped.** Ludo's animation presets need a two-legged skeleton, so a mouse,
  dinosaur, unicorn and owl hero failed and the game used a pack stand-in. Fixed: the model is kept,
  still (it moves and turns). The app had the same gap. Animating them is a task.
- **A loose pack match stopped the hero being made.** A Kenney green alien is tagged "frog" among
  many words, so the frog hero was never made and frog-swamp failed twice showing an astronaut-like
  alien. Fixed: with a maker set, the hero is always made. Cleaning the catalogs' words (which
  also hits games built without a maker) is a task.
- **OpenAI refused to draw a friendly ghost** (`moderation_blocked`); that hero fell back to the packs.
- Only 1 of the usual run's heroes and 9 of the fresh run's were made; the rest came from the
  packs or failed. Most of the maker's gain so far came from the pieces.

## What holds the score at 5

The judge's notes, across these runs, are the same as before the maker: the wrong scenery for the
place (or none: 3 to 7 games per run have no scenery at all; scenery comes up in 11-14 of 15 games' notes, box edges in 7-11), a plain ground, the edges of a box
arena, empty space, and stand-in models. These are about how the world is dressed, not about any
one model, which is why the maker only moves the score a little. That is step 2 of the plan: a
set dresser in code that dresses every 3D world from its place and its things, the same way for
every game, with the looks attempt tuning it.
