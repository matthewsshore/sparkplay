# Scenario tests (QA layer 3c)

A scenario is a short JSON script that plays a game through the test API and checks one thing
the game promises, for example "collecting a star increases the score". Scenarios are JSON, not
code, so the QA agent can write them safely from a Game Spec.

Scenarios live in a game's `scenarios/` folder. A file holds one scenario or a list of them.
Hand-written ones are named after what they check (`star-scores.json`). Scenarios the QA agent
writes from the spec are named `spec-<n>.json`.

Since Stage 2 of the reliability plan (2026-12-09), a failing `spec-<n>.json` is **advice**: a
minor note in the report, shown to the coder with other failures, never failing a game. Its
guesses about how a game works failed working games more often than they caught bugs; the
promises they could get wrong are checked in plain code instead (the rule check and
`promises.json`, below). Hand-written scenarios still fail the game. The play layer's note says
how many written tests failed as advice. Positions (`player.x`, `player.y`) compared with `==` or
`!=` match within 2 px, and a check right after `finishLevel` gets the same one-second window as
after other actions.

## Promises checked in plain code

A game built from a Game Director design also has `promises.json`: the design's promises that
carry a `check` in the fixed vocabulary (`PromiseCheckSchema`, `packages/spec/src/game-design.ts`).
QA plays each one in plain code (`packages/qa/src/scenarios/run-promise.ts`), never from a
written guess:

| Check                        | How QA plays it                                                                                                                                               |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `collect` (with `points`)    | Moves the hero onto one: it must be collected within 1 s, and add `points` per copy taken                                                                     |
| `touch` `lose-life`          | After the start grace, not invincible, stays on one for 1 s: lives must fall by exactly one                                                                   |
| `touch` `slowed` / `stopped` | How far the hero moves in 0.2 s on one against off it, both ways along an axis: at most 75% / 15%                                                             |
| `touch` `pushed`             | The hero's path for 1 s from on one against from just beside it: at least 24 px apart                                                                         |
| `stomp`                      | Drops the hero onto one from above (side view): it must be removed within 1.5 s                                                                               |
| `follows`                    | Moves the hero 300 px away (inside a chase range): it must come at least 30 px nearer in 2 s                                                                  |
| `outrun`                     | Reads the manifest: the hero's speed is above the thing's chase or patrol speed (SDK defaults when left out); a thing moved only by scripts is "couldn't try" |
| `win`                        | The rule check (above)                                                                                                                                        |
| `lose-all-lives`             | Loses every life on what hurts: the game must end (game over, never carry on by itself)                                                                       |
| `levels-harder`              | Reads the manifest: each level is bigger or has more dangers, things, platforms or a higher target                                                            |

A promise seen broken is a major failure naming its sentence, with a replay. One that couldn't be
tried (the thing never appeared, the hero couldn't move, the game ended first) is only noted in the
work folder's `promises.json`. Promises without a check get a written scenario as before.

A thing that first comes in a later level is tried in that level (`firstLevel` in `promises.ts`:
placed there, in its tiles or obstacles, or made by a spawner there; `lose-all-lives` starts where
the first thing that costs a life is). QA wins the levels before it the way the rule check does,
records that once, and replays it at each start of the check (games are deterministic). When QA
can't win a level before it (its win is about defeating or score), the promise is "couldn't try".
A thing only a script makes counts from level 1.

Touching what costs a life counts a second of real contact: when every copy goes away (panels
that blink off), the check waits, invincible, for one to come back. A touch cut short with nothing
coming back is "couldn't try", never "it didn't hurt".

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
