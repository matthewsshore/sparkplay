# Generated models

Characters and things made with Tripo (`pnpm tripo`) and shrunk for games (`pnpm shrink`): one GLB
per thing, named after it, which the world player uses before the model library (`pnpm world`).

- `dragon`, `unicorn`, `dinosaur`, `owl`, `snake`, `knight` and `dragon-realistic` are the
  character test (rigged, with idle, walk, run and jump).
- The rest are the mermaid reef's things (`benchmark/worlds/mermaid-reef.json`), unrigged: the
  world player moves creatures in code.

**License:** made on Tripo's pay-as-you-go API. Kept in this private repo for development only, not
for commercial use. Tripo's paid plan licenses generated models commercially; Matt will move to it
before launch (see `TASKS.md`). Don't publish these files or ship them in a public game until then.

The raw Tripo downloads (about 100 MB per animated character) stay out of git in
`benchmark/tripo/<date>/models/`.
