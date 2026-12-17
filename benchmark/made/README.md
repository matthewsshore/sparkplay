# The made benchmark: ideas with nothing in the library

`ideas.json` lists 20 kid ideas whose pieces (heroes, friends, pets, dangers, things to collect,
a world's things) have no model in the packs (`assets/packs`) or the generated models
(`assets/generated/models`): every one has to go through the made path
(`packages/coder-agent/src/made-path.ts`: draw, safety and lookalike check, Ludo or Tripo,
rigged if it moves, shared library). It measures roadmap D5's done-when: every piece made,
none a placeholder.

Each idea has the kid's words (`idea`) and its pieces, each with a `role`. The moving roles
(`hero`, `friend`, `pet`, `helper`, `enemy`) are made rigged and animated.

- **Free (now):** `packages/coder-agent/src/made-path.test.ts` checks that nothing in the
  library answers to any piece's whole name, and runs every piece through the path with the
  fake makers.
- **Paid (later, gate G5):** the same ideas with real pictures, the real check and the 3D maker,
  recording per piece where it stopped, how long it took and what it cost (TASKS: "Made path,
  part 2"). About 20 Ludo credits per moving piece and 4 per still one: roughly 1,000 Ludo
  credits and $3 of pictures and checks for the whole list on an empty shared library.

When a piece here ends up in the packs or generated models, the free test fails: swap it for
another idea the library lacks.
