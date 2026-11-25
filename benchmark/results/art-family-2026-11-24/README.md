# One art family per world, tried on the candy world (2026-11-24)

The question: is a world closer to its picture, and more like one art family, when everything in
it is made from the picture instead of mixing the model packs' pieces with a few made things?

## What was made

The rehearsal's picked candy-island picture was read for up to 30 kinds of thing
(`readWorldLook(..., { kinds: 30 })`). Claude listed 20 (`look.json`): swirl lollipop, cupcake
house, small lollipop, cookie bridge, gumball, candy arch, dome house, floating island, star
pedestal, jelly fountain, cake pad, blue crystal, wooden fence, chocolate drop, green bush,
stepping stone, daisy, round tree, candy cane and marshmallow rock. Each one, plus the game's pieces
(candy, bee, unicorn and speed star), was drawn alone from the picture with OpenAI
(`thingPrompt` and `piecePrompt`). Ludo then made each drawing into a model (`makeWorldThings` with
`family`, `makeLudoModel` at `prop` quality, six at a time).

- 23 of 24 made (the blue crystal hit a dropped connection; polls now retry). **92 Ludo
  credits** plus about $1 of pictures.
- **23 minutes**, far too slow for a kid waiting on a build. Each Ludo prop takes about 2 minutes,
  and six ran at once.

The rehearsal's game was then rebuilt on the same walkable land with the same sky. The made models
replaced the pack pieces, and the 19 kinds were spread over the land (`withGround(..., scenery)`:
four of each, 58 decorations, behind the start).

## Results

`walks.jpg`: the same walk in each version: before; with the family (4 copies of each kind); with
the family (1 copy of each kind).

The picture-match judge (6 runs each, 0-10):

| Version          | Layout | Things | Style | Colors | Overall |
| ---------------- | ------ | ------ | ----- | ------ | ------- |
| Before           | 6.0    | 6.0    | 6.0   | 6.0    | 6.0     |
| Family, 4 copies | 5.2    | 6.0    | 6.3   | 6.0    | 6.0     |

A one-art-family judge (4 runs each, 0-10): do all the objects look like one art set, and is the
scene easy for a kid to read:

| Version          | One family | Readable |
| ---------------- | ---------- | -------- |
| Before           | 5.5        | 6.5      |
| Family, 4 copies | 4.0        | 4.0      |
| Family, 1 copy   | 5.0        | 5.0      |

## What it means

Making everything from the picture did **not** make one family. Each thing was drawn on its own
and made on its own, so the results vary:

- some models are crisp and some blobby;
- the daisy came out realistic;
- the candy and the gumball became plain magenta eggs;
- the unicorn looks like a plush toy;
- sizes vary widely.

Many copies also hide the hero, the path and the candies. Fewer copies helps, but not enough. The
land model's soft, scanned look against the crisp props is a gap of its own.

So the app keeps the old way for now (`ONE_FAMILY = false` in `apps/web/src/kid/made.ts`): 3 kinds,
pack pieces, no scenery spread. The machinery stays: kinds per maker, `family`, pieces,
`withGround` scenery.

## Next, to test before turning it on

1. **Draw the family together:** one picture sheet of all the world's things in one call, so they
   share one style, detail and scale. Then cut it up and make each piece into a model.
2. **Place things where the picture has them** (the layout), not spread evenly; a handful of
   large landmarks plus small clusters.
3. **A size for each kind** (a daisy is small, a house is big).
4. **Make things faster:** more at once (Ludo allows 50 jobs), and models made while the kid
   carries on, before the build starts.
