# Generated models

Characters and things made with Tripo (`pnpm tripo`) and shrunk for games (`pnpm shrink`): one GLB
per thing, named after it, which the world player uses before the model library (`pnpm world`).

- `dinosaur`, `owl`, `snake`, `knight` and `dragon-realistic` are from the character test
  (rigged, with idle, walk, run and jump). `dragon` and `unicorn` were remade with the newer
  character prompt (the test's cube-headed ones didn't read as a dragon), unrigged like the rest.
- The rest are the mermaid reef's things (`crystal` and `moon` remade too) (`benchmark/worlds/mermaid-reef.json`), unrigged: the
  world player moves creatures in code.

**License:** made on Tripo's pay-as-you-go API. Kept in this private repo for development only, not
for commercial use. Tripo's paid plan licenses generated models commercially; Matt will move to it
before launch (see `TASKS.md`). Don't publish these files or ship them in a public game until then.

The raw Tripo downloads (about 100 MB per animated character) stay out of git in
`benchmark/tripo/<date>/models/`.
