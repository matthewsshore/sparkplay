# An endless world (2026-11-25)

The desert oasis world built as an endless world (`endlessWorld` in
`packages/coder-agent/src/ground-layout.ts`, `ground.endless` in the spec):

- **The scene:** the kid's land sits in the middle of a scene 400,000 world pixels across, about
  half an hour's walk to any edge.
- **The ground:** gentle hills made from a seed wherever the hero goes, rising to meet the
  land's rim. Nothing is stored: the game is 271 KB, smaller than the bounded version.
- **Physics:** made in the 3 × 3 chunks around the hero as it walks (Rapier colliders). The
  same moves make the same chunks, so replays match.
- **Drawing:** the hills and the world's scattered scenery are built in the 7 × 7 chunks around
  the camera and dropped behind it. The sky ring stays around the hero.
- **Things to find:** more of the thing to collect keeps appearing ahead of the hero
  (`spawner.around`).

`walk.jpg`, four moments: the start on the land, then three 20-second walks away from it. The
scenery and the golden orbs keep coming; 3 were collected far out.

**It passes full QA** (static, smoke, play, fairness, spec match). QA's "impossible position"
check now allows positions anywhere in the biggest world a game can have (`impossiblePosition`
in `packages/qa/src/bots/position.ts`); it was 100,000 pixels.

**Regions and landmarks:** a slow seeded noise splits the ground into regions. Each region tints
the floor a little differently and shows its own share of the world's kinds of thing (one patch
of bushes and fences, another of crates and trees). Big kinds come as small groups far apart.

**Not checked yet:** the frame rate on a real tablet. Every game played in the app now reports
it, in `/admin/report`.
