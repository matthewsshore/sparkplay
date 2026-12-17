# Writing a manifest

A game is described by a **manifest** (JSON) plus a few small script functions. The full
format is in [`packages/spec/README.md`](../../packages/spec/README.md#game-manifest-manifestversion-1),
and `packages/spec/examples/manifests/` has three complete manifests.

Rules for writing one:

- Art and sound come only from named **asset slots** in `assets`. Never write file paths.
- Build entities from SDK **behaviors** (`flying`, `collectible`, `hazard`, `patrol`, ...).
  The player has exactly one movement behavior; no other entity has one.
- Spawn the player exactly once per scene with `"place": "at"`.
- Make sure every scene can be won: its win target must be spawned or created by a spawner.
- Put logic the behaviors don't cover in script functions and connect them with `hooks`.
- Validate with `validateGameManifest` from `@sparkplay/spec`. Each error names the path, the
  problem and the fix (often "Did you mean ...?"). Fix shape errors first; reference errors
  appear once the shape is valid.

## Step by step

1. **Start from the closest example** in `examples.md` (or `games/reference/blank`).
2. **Asset slots** (`assets`): one slot per kind of thing you draw or play: the hero, each
   item, enemy and hazard, terrain, backgrounds, sounds, music. Give each image slot a
   `placeholder` shape and color that fit the kid's idea (a red diamond for a ruby).
3. **Entities** (`entities`): one per kind of thing in the game, each with an `asset`, a
   `size`, a `body` (`circle` for round things feels fairer) and its behaviors.
4. **The player** (`player`): the entity the kid controls, with exactly one movement behavior
   that matches the spec's movement, and `controls` matching the spec's controls.
5. **Rules** (`rules`): `lives` if the spec has lives, `timeLimit` for a timer, and the win
   rule. Map the spec's win type: `collect` → `collect`, `reach-goal` → `reach-goal`,
   `survive` → `survive`, `defeat` → `defeat` (target needs `defeatable`), `score` → `score`,
   `just-play` → `just-play` (no winning and no `timeLimit`: fill the world with things to do
   and collect that keep coming; see `games/reference/pup-park-3d`).
6. **Scenes** (`scenes`): one per level. Spawn the player once with `place: "at"`; place things
   with `spawns`, a `tiles` map or `generate`. Bigger than the screen? Add `camera`.
   Add a short `intro`.
7. **Scripts and hooks**: only for ideas the blocks don't cover (the spec's freeform notes).
   Keep memory in `context.state`.
8. **Validate** with `validateGameManifest` and fix every error (each says what to do).

## Fairness checklist

- Every goal can be reached: jumps must be lower than `jumpStrength² / (2 × gravity)`;
  collectibles and goals are not inside solids or under the HUD (top 180 pixels).
- The first danger is a few seconds away from the start; kids need time to read the intro.
- Enough collectibles exist for `collect` goals (use a `spawner` for big counts).
- A sneak peek plays only the first scene for about a minute: make it a complete taste.
- Difficulty matches the spec (`easy` = slower enemies, more lives, fewer hazards).

## Common validation errors

| Error says                                               | Fix                                                                                   |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| `Unknown entity "strar". Did you mean "star"?`           | Fix the id (ids are kebab-case).                                                      |
| `Each scene must spawn the player ... exactly once`      | One `{ "place": "at", "entity": <player> }` per scene.                                |
| `can never be won: it has no "star"`                     | Spawn the target in that scene or add a spawner for it.                               |
| `This hazard costs a life ... but the game has no lives` | Set `rules.lives`, or use `"effect": "lose-game"`.                                    |
| `bigger than the screen ... but has no camera`           | Add `"camera": { "follow": <player> }`.                                               |
| `Only the player can have a movement behavior`           | Move other things with `patrol`, `chase`, `follow` (a pet) or a spawner's `velocity`. |
