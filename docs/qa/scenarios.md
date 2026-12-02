# Scenario tests (QA layer 3c)

A scenario is a short JSON script that plays a game through the test API and checks one thing
the game promises, for example "collecting a star increases the score". Scenarios are JSON, not
code, so the QA agent can write them safely from a Game Spec.

Scenarios live in a game's `scenarios/` folder. A file holds one scenario or a list of them.
Hand-written ones are named after what they check (`star-scores.json`). Scenarios the QA agent
writes from the spec are named `spec-<n>.json`.

## Format

```json
{
  "name": "collecting a star increases the score",
  "seed": 1,
  "steps": [
    { "do": "cheat", "invincible": true },
    { "save": "score", "as": "before" },
    { "do": "teleport", "to": { "entity": "star" } },
    { "expect": "score", "op": ">", "value": "$before" }
  ]
}
```

- `name`: what the scenario checks, in plain words (at most 120 characters).
- `seed` (optional, default 1): the game restarts with this seed before the first step. The game
  clock is frozen: time only moves when a step moves it.
- `steps`: 1 to 200 steps, run in order. The scenario fails at the first step that fails.

## Steps

Steps that do something (`do`):

| Step                                                                                   | What it does                                                                                                                                                                                                                                         |
| -------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `{ "do": "cheat", "invincible": true }`                                                | Turns invincibility on or off (hazards and enemies stop hurting), then runs 1 step.                                                                                                                                                                  |
| `{ "do": "teleport", "to": { "x": 100, "y": 200 } }`                                   | Moves the player to a point in world pixels, then runs 1 step.                                                                                                                                                                                       |
| `{ "do": "teleport", "to": { "entity": "star" } }`                                     | Moves the player onto the nearest live copy of an entity (`dx`/`dy` offset it). Fails if none.                                                                                                                                                       |
| `{ "do": "input", "actions": ["right", "primary"] }`                                   | Holds these actions (`left`, `right`, `up`, `down`, `primary`) until the next `input`. `[]` lets go. Add `"pointer": { "x": 10, "y": 20 }` to hold a finger on the screen. Doesn't move time.                                                        |
| `{ "do": "tap", "x": 195, "y": 400 }`                                                  | Taps the screen at a point (screen pixels), then runs 1 step.                                                                                                                                                                                        |
| `{ "do": "wait", "seconds": 2 }`                                                       | Runs the game for this many game seconds (at most 600).                                                                                                                                                                                              |
| `{ "do": "waitUntil", "expect": "status", "op": "==", "value": "won", "seconds": 30 }` | Runs the game until the check passes; fails if it hasn't within `seconds`.                                                                                                                                                                           |
| `{ "do": "finishLevel" }`                                                              | Plays the current level by its own win rule (taking its collectibles, reaching its goal or surviving, while invincible) until the next level starts or the game is won. Fails if the level can't be finished. Invincibility goes back to how it was. |

A check (`expect`): `{ "expect": "lives", "op": "==", "value": 2 }`. `op` is one of `==`, `!=`, `>`,
`>=`, `<`, `<=`. A `value` that starts with `$` compares with a saved value. A check right after an
action (`teleport`, `tap`, `input`, `cheat`) gives the game up to one second to react before it
fails, because a hurt or a pickup can land a few frames after the touch (the game is run frame by
frame until the check passes); a check that is already true passes at once, and checks in a row
after one action share that time. After a `wait` or `waitUntil` a check reads the game as it is.

A save (`save`): `{ "save": "score", "as": "before" }` remembers a quantity as `$before`.

## Quantities

| Quantity               | Meaning                                                                                                                                   |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `score`                | Total score.                                                                                                                              |
| `lives`                | Lives left, or `null` if the game has no lives.                                                                                           |
| `status`               | `"playing"`, `"won"`, `"lost"`. In a sneak peek, winning the level reads as `"won"`; a peek that runs out of time reads as `"peek-over"`. |
| `sceneIndex`           | Which scene (level) is playing, from 0. A sneak peek only plays scene 0, so the writer never expects a later scene there.                 |
| `sceneId`              | The id of the scene that is playing.                                                                                                      |
| `time`                 | Game seconds since the game started.                                                                                                      |
| `message`              | The message on screen (a scene intro or a script's `say`), or `null`.                                                                     |
| `player.x`, `player.y` | The player's position in world pixels.                                                                                                    |
| `count.<entity>`       | How many live copies of an entity there are.                                                                                              |
| `collected.<entity>`   | How many of an entity the player has collected.                                                                                           |
| `defeated.<entity>`    | How many of an entity the player has defeated.                                                                                            |
| `powerUps.<effect>`    | Seconds left on a power-up effect (`speed`, `shield`, ...); 0 if none.                                                                    |

`<entity>` is an entity id from the game's manifest (kebab-case, e.g. `storm-cloud`).

## Writing good scenarios

- Check one promise per scenario, and name it after that promise.
- Prefer `teleport` to an entity over steering with inputs: it is fast and doesn't depend on
  level layout. Use inputs to check that controls work.
- Turn on `invincible` when hazards could get in the way of what you are checking, and leave it
  off when you are checking that something hurts.
- Use `save` and compare with `>` or `<` instead of exact numbers when the exact value depends on
  details the spec doesn't fix (points per item, starting position).
- After a teleport onto a hazard, the player is briefly invulnerable. `wait` about 2 seconds
  before checking a second hit.
- Use `waitUntil` with a generous limit for things that take time (waves arriving, a survive timer).
- To test something on a later level, get there with `finishLevel` (once per level), then check
  `sceneIndex`. Never reach a level by counting collectibles yourself: a wrong count fails a game
  that works.
- Teleport only to points inside the level (between 0 and its width and height). To test a fall
  or a hazard, teleport onto the hazard itself (`{ "entity": "lava" }`), not below the level.
