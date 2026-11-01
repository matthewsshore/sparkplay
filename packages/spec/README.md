# @sparkplay/spec

Schemas (zod) for the contracts between agents. So far: the **Game Spec**.
The Game Manifest comes next.

## Game Spec (`specVersion: 1`)

The spec is what Pixel builds while talking to the kid, and what the build agents read.
See `examples/` for three complete specs.

### Fields

Every field is wrapped like this:

```json
{ "value": "flying", "source": "kid", "locked": false }
```

- `source`: `kid` (the kid said it) or `assumed` (Pixel filled it in).
- `locked`: `true` once the game is launched and the field may no longer change.

| Section  | Field                                            | Type                                                         | Required |
| -------- | ------------------------------------------------ | ------------------------------------------------------------ | -------- |
| `core`   | `hero.role`                                      | text: what the hero is and does (locked at launch)           | yes      |
|          | `hero.name`                                      | short name                                                   |          |
|          | `hero.look`                                      | text (editable after launch)                                 |          |
|          | `goal`                                           | text: core action and goal in plain words                    | yes      |
|          | `movement`                                       | `flying` `platformer` `top-down` `auto-runner` `tap-to-move` | yes      |
|          | `controls`                                       | `tap` `swipe` `tilt` `drag` `buttons`                        | yes      |
|          | `win`                                            | `collect` · `reach-goal` · `survive` · `defeat` · `score`    | yes      |
|          | `lose`                                           | `lives` (with `loseLifeOn`) · `timer` · `none`               | yes      |
| `flavor` | `title`, `setting`, `artStyle`, `music`          | text                                                         |          |
|          | `difficulty`                                     | `easy` `medium` `hard`                                       |          |
|          | `collectibles`, `hazards`, `enemies`, `powerUps` | lists (max 10)                                               |          |
|          | `levels`                                         | `{ count: 1–20, progression? }`                              |          |
| `notes`  | (list)                                           | freeform ideas, e.g. "the dragon sneezes rainbows" (max 20)  |          |

Enemy behaviors: `patrol` `chase` `shoot` `waves`. Power-up effects: `speed` `shield`
`magnet` `extra-life` `double-points` `big-jump`. Enums match the SDK's planned blocks, so a
valid spec only asks for things the SDK can build. Text fields are trimmed and length-limited.

### API

- `GameSpecSchema`: a complete, buildable spec (all core fields present).
- `GameSpecDraftSchema`: a spec under construction (core fields may be missing).
- `missingCoreFields(draft)`: paths of core fields still missing, e.g. `["core.win"]`.
- `validateGameSpec(input)` / `validateGameSpecDraft(input)`: return `{ ok: true, value }` or
  `{ ok: false, errors }`, where each error is one readable line:
  `core.win.value.count: Too small: expected number to be >=1`.
- `GAME_SPEC_VERSION`: the current schema version (`1`).

Breaking changes bump `GAME_SPEC_VERSION` and need a migration.
