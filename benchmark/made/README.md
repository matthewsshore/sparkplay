# The made benchmark: ideas with nothing in the library

`ideas.json` lists 20 kid ideas whose pieces (heroes, friends, pets, dangers, things to collect,
a world's things) have no model in the packs (`assets/packs`) or the generated models
(`assets/generated/models`): every one has to go through the made path
(`packages/coder-agent/src/made-path.ts`: draw, safety and lookalike check, Ludo or Tripo,
rigged if it moves, shared library). It measures roadmap D5's done-when: every piece made,
none a placeholder.

Each idea has the kid's words (`idea`) and its pieces, each with a `role`. The moving roles
(`hero`, `friend`, `pet`, `helper`, `enemy`) move: rigged and animated when the body is
human-shaped (Ludo animates no other), else kept without a rig and moved in code (hop, bob or slither).

- **Free (now):** `packages/coder-agent/src/made-path.test.ts` checks that nothing in the
  library answers to any piece's whole name, and runs every piece through the path with the
  fake makers.
- **Paid:** `pnpm bench:made --limit 5` runs the ideas with the real pictures, the real check and
  Ludo, and writes `../MADE.md` and `<date>/` here: each piece's picture, what the check said,
  the step it stopped at, credits, dollars and time, and one game frame per idea (a small game
  with its pieces in a row, built without a coder).
- **Rehearsal (free):** `pnpm bench:made --fake` does the same with stand-ins, into
  `games/generated/.bench-made/`.

Ideas take the looks in turn: Cartoon, Flat, Toys and clay, Blocks. Flat games make nothing 3D (as
in the app): their pieces are only drawn and checked, and the hero is cut out as a sprite. Every
run starts from an empty shared library, so nothing is reused.

A moving piece takes 18 Ludo credits, a still one 4, a picture and its check about 5 cents. The
first five ideas take 150 credits and about $1; the whole list takes 574 and about $4 (raise the caps for it). The caps
(`--max-credits 150`, `--max-openai-usd 3`, `--max-claude-usd 2`) hold what a call could cost
before it's made; a piece the credits don't cover isn't drawn. A failed call counts in full, and
the report also says what Ludo's own balance went down by.

The models are kept in `<date>/library/`, which git ignores (on GitHub they're in the run's
artifact). After a paid run, add its row to `../HISTORY.md` so its dollars count toward the month.

When a piece here ends up in the packs or generated models, the free test fails: swap it for
another idea the library lacks.
