# @sparkplay/spec

Schemas (zod) for the contracts between agents:

- the **Game Spec**: what Pixel builds while talking to the kid
- the **Game Manifest**: what the coder agent writes and the SDK runtime loads

Validation errors are written for AI agents: one line per problem, with the path, what is
wrong and how to fix it (see [Validation errors](#validation-errors)).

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

| Section  | Field                                            | Type                                                                    | Required |
| -------- | ------------------------------------------------ | ----------------------------------------------------------------------- | -------- |
| `core`   | `hero.role`                                      | text: what the hero is and does (locked at launch)                      | yes      |
|          | `hero.name`                                      | short name                                                              |          |
|          | `hero.look`                                      | text (editable after launch)                                            |          |
|          | `goal`                                           | text: core action and goal in plain words                               | yes      |
|          | `movement`                                       | `flying` `platformer` `top-down` `auto-runner` `tap-to-move`            | yes      |
|          | `controls`                                       | `tap` `swipe` `tilt` `drag` `buttons`                                   | yes      |
|          | `win`                                            | `collect` · `reach-goal` · `survive` · `defeat` · `score` · `just-play` | yes      |
|          | `lose`                                           | `lives` (with `loseLifeOn`) · `timer` · `none`                          | yes      |
| `flavor` | `title`, `setting`, `artStyle`, `music`          | text                                                                    |          |
|          | `difficulty`                                     | `easy` `medium` `hard`                                                  |          |
|          | `collectibles`, `hazards`, `enemies`, `powerUps` | lists (max 10)                                                          |          |
|          | `levels`                                         | `{ count: 1–20, progression? }`                                         |          |
| `notes`  | (list)                                           | freeform ideas, e.g. "the dragon sneezes rainbows" (max 20)             |          |

Enemy behaviors: `patrol` `chase` `shoot` `waves`. Power-up effects: `speed` `shield`
`magnet` `extra-life` `double-points` `big-jump`. Enums match the SDK's planned blocks, so a
valid spec only asks for things the SDK can build. Text fields are trimmed and length-limited.

### API

- `GameSpecSchema`: a complete, buildable spec (all core fields present).
- `GameSpecDraftSchema`: a spec under construction (core fields may be missing).
- `missingCoreFields(draft)`: paths of core fields still missing, e.g. `["core.win"]`.
- `validateGameSpec(input)` / `validateGameSpecDraft(input)`: return `{ ok: true, value }` or
  `{ ok: false, errors }`, where each error is one readable line (see below).
- `GAME_SPEC_VERSION`: the current schema version (`1`).

Breaking changes bump `GAME_SPEC_VERSION` and need a migration.

## Game Manifest (`manifestVersion: 1`)

A game is a manifest plus a few small script functions. See `examples/manifests/` for one
manifest per example spec.

```json
{
  "manifestVersion": 1,
  "title": "Dragon Star Dash",
  "display": { "width": 720, "height": 1280, "backgroundColor": "#141433" },
  "assets": { "dragon": { "kind": "hero" }, "...": {} },
  "entities": { "dragon": { "asset": "dragon", "behaviors": [{ "type": "flying" }] } },
  "player": "dragon",
  "rules": { "lives": 3, "win": { "type": "collect", "entity": "star", "count": 50 } },
  "scenes": [
    { "id": "night-sky", "spawns": [{ "place": "at", "entity": "dragon", "x": 180, "y": 640 }] }
  ],
  "hooks": [{ "on": "collect", "entity": "star", "script": "sneezeRainbow" }]
}
```

Ids (asset slots, entities, scenes) are kebab-case (`storm-cloud`). Script names are
camelCase (`sneezeRainbow`). Positions and sizes are pixels, speeds are pixels per second, and
times are seconds of SDK game time. Unknown keys are errors.

### Sections

| Key        | What it is                                                                                                     |
| ---------- | -------------------------------------------------------------------------------------------------------------- |
| `display`  | Optional screen `width`, `height` (default 720 x 1280) and `backgroundColor`                                   |
| `controls` | Optional main touch control, as in the spec: `tap` `swipe` `tilt` `drag` `buttons`. Tilt is only on for `tilt` |
| `hud`      | Optional `{ at: "top" \| "bottom" }`: where the HUD sits (default top)                                         |
| `assets`   | Named asset slots: `{ kind, placeholder? }`. No file paths; the asset pipeline fills slots                     |
| `entities` | Templates: `{ asset?, size?, body?, behaviors }`. No `asset` = invisible (e.g. a spawner)                      |
| `player`   | The entity the kid controls                                                                                    |
| `rules`    | `lives?` (run out = lose), `timeLimit?` (seconds per scene; run out = lose), `win`                             |
| `scenes`   | Levels, played in order: `{ id, size?, background?, music?, camera?, spawns, win? }`                           |
| `hooks`    | When to call the game's script functions: `{ on, script, ... }`                                                |

**Asset slot kinds.** Images: `hero` `enemy` `collectible` `hazard` `terrain` `background` `ui`.
Sounds: `sfx` `music`. Placeholder shapes: `rect` `circle` `triangle` `star` `diamond`.

**Behaviors** (one per SDK block; all numbers are optional unless noted):

| `type`                    | Fields                                                                                         |
| ------------------------- | ---------------------------------------------------------------------------------------------- |
| `flying`                  | `flapStrength`, `gravity`, `speed`                                                             |
| `platformer`              | `speed`, `jumpStrength`, `gravity`, `doubleJump`                                               |
| `top-down`, `tap-to-move` | `speed`                                                                                        |
| `auto-runner`             | `speed`, `jumpStrength`, `gravity`                                                             |
| `collectible`             | `points`, `sfx`                                                                                |
| `hazard`                  | `effect` (`lose-life` default, or `lose-game`), `sfx`                                          |
| `solid`                   | `oneWay` (platforms you can jump up through)                                                   |
| `patrol`                  | `distance` (required), `axis` (`x`/`y`), `speed`                                               |
| `chase`                   | `speed`, `range`                                                                               |
| `follow` (not the player) | `distance`, `speed` (a pet or friend that goes along with the player)                          |
| `shoot`                   | `projectile` and `every` (required), `speed`, `aim`                                            |
| `spawner`                 | `entity` and `every` (required), `max`, `area`, `velocity`                                     |
| `waves`                   | `entity` and `waves: [{ count, every? }]` (required), `pause`, `area`, `repeat`                |
| `power-up`                | `effect` (spec power-up effects, required), `seconds`, `sfx`                                   |
| `defeatable`              | `by` (`stomp`, `shot`), `points`, `sfx`                                                        |
| `blaster` (player only)   | `projectile` (required), `every`, `speed`, `aim` (`up` `down` `left` `right` `nearest`), `sfx` |

The first five are movement behaviors: the player has exactly one, and no other entity has any.

**Win rules:** `collect` (`entity`, `count`), `reach-goal` (`entity`), `survive` (`seconds`),
`defeat` (`entity`, `count`), `score` (`points`). Winning a scene moves to the next one; winning
the last scene wins the game.

**Spawns:** `{ place: "at", entity, x, y }` (one copy, centered on the point) or
`{ place: "scatter", entity, count, area? }` (random seeded points; default area is the scene).

**Tile maps:** a scene's optional `tiles` is `{ size, legend, rows, origin? }`. Each
character in `legend` places one copy of its entity centered in its `size` x `size` cell (row 0
at the top); `.` and spaces are empty. At most 2000 tiles; the grid must fit the scene; the
player can't be placed by tiles.

**Level generation:** a scene's optional `generate` list (max 4) runs after spawns and tiles:
`platforms` (`platform` solid, `count`, optional `collectible`, `goal`) or `obstacles`
(`obstacle` hazard, `count`, optional `collectible`, `goal`). Needs a jumping player
(`platformer` or `auto-runner`).

**Hooks:** `start`, `update`, `every` (`seconds`) with an optional `scene`; `collide` (`a`, `b`);
`collect` (`entity`); `defeat` (`entity`); `life-lost`; `win`; `lose`. A hook names a script function, never a file.

### Cross-reference checks

Beyond the shape, `GameManifestSchema` checks that:

- every referenced asset slot, entity and scene exists, and slots have the right kind (images
  for entities, `background` for backgrounds, `music` for music, `sfx` for sounds)
- the player exists, has exactly one movement behavior, and is spawned exactly once per scene
  with `place: "at"`; no other entity has a movement behavior or spawns the player
- no entity has the same behavior twice
- lives exist if anything needs them (`lose-life` hazards, `extra-life`, `life-lost` hooks);
  `timeLimit` is not combined with a `survive` win
- each scene can be won: the win target is spawned in the scene or created by a spawner, waves
  or shoot behavior, and `collect` targets are collectible
- spawn points and areas are inside the scene; the camera follows something the scene spawns
- scene ids are unique

Reference checks run only once the shape is valid, so fix shape errors first.

### API

- `GameManifestSchema`: shape plus cross-reference checks.
- `validateGameManifest(input)`: `{ ok: true, value }` or `{ ok: false, errors }`.
- `checkManifestReferences(manifest)`: just the cross-reference checks, as `{ path, message }`
  issues (`formatManifestIssue` turns one into a line).
- `MANIFEST_VERSION` (`1`), `DEFAULT_DISPLAY`, `MOVEMENT_BEHAVIORS`, `IMAGE_SLOT_KINDS`,
  `AUDIO_SLOT_KINDS`, and the section schemas (`BehaviorSchema`, `SceneSchema`, ...).

## Validation errors

Every error is one line, `<path>: <problem>. <how to fix>`. For typos the error suggests the
closest valid value and lists the allowed ones:

```
entities.dragon.behaviors.0.type: Unknown type "flyng". Did you mean "flying"? Expected one of: "flying", "platformer", ...
(root): Unknown key "entitys". Did you mean "entities"? Allowed keys: "manifestVersion", "title", ...
scenes.0.spawns.1.entity: Unknown entity "strar". Did you mean "star"? Known entities: "dragon", "star", "storm-cloud", "star-spawner".
entities.storm-cloud.behaviors.0.effect: This hazard costs a life (the default "effect"), but the game has no lives. Set "rules.lives" or use "effect": "lose-game".
```

Helpers in `errors.ts`: `validateWith(schema, input)` runs any schema with the readable error
map (`readableErrorMap`), plus `didYouMean`, `formatIssues` and `formatPath`.

## JSON Schema

`gameManifestJsonSchema()` and `gameSpecJsonSchema()` return JSON Schemas (draft 2020-12) of
the shapes, for structured model output. They don't include cross-reference checks, so always
run `validateGameManifest` too. Copies live in `schema/`; regenerate them with
`pnpm --filter @sparkplay/spec schema` (a test fails if they are out of date).

## Edit classification and drift

`classifyEdit(launch, current, proposed)` classifies a post-launch edit as `minor`, `extension` or
`new-game`. `specChanges(a, b)` lists what changed, and `specDrift(launch, spec)` measures (0..1)
how far a spec has moved from its launch version. Any locked-core change counts as 1, and
drift ≥ `DRIFT_NEW_GAME` (0.5) makes an edit a new game. See `src/drift.ts` for the rules.
