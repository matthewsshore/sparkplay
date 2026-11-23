# What makes Hometown Pals work

An analysis of Tyler's game (`AllisonEJohnson/madison-game`, Godot 4.7, read 2026-11-23 at
`bd806d1`) for Stage 4: what it is made of, so Sparkplay can make worlds like it for any kid's
idea. Nothing here copies its code or art; the ithappy models it uses are licensed and must not be
shared.

## In one paragraph

It isn't a level you finish. It's a **place you live in**: you make a character, get a pet that
follows you everywhere, have a home you decorate, and walk around a cozy town picking things up,
meeting wild animals and playing small games. Everything you do pays a little (coins and XP), and
levels open new lands, homes, pets and shop items, so there is always a next thing. It looks
great because **every model comes from one art family** (four ithappy packs) under one lighting
setup, and it plays well because **everything is data**: lands, homes, pets, prices and level
rewards are tables, and a handful of systems read them.

## The systems (and the data each reads)

| System          | What the kid does                                                                                                                                  | Data it reads                                                                                                               |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Avatar          | Makes a character (hair, clothes, hats, colors, costumes), live 3D preview, "Surprise me"                                                          | A list of parts per tab; colors by recoloring                                                                               |
| Lands           | Walks around a town; portals lead to other lands (Starfall Glade, Sky Garden), each with its own sky and light                                     | Per land: ground, paths, areas (plaza, village, pond, castle), scattered scenery, landmarks, arrival spot, level to open    |
| Pets            | Starts with a cat, dog or bird; it follows, walks, runs, idles; feed and play (fullness, happiness)                                                | Species table: name, models, sounds, which land wild ones live in, price, rare                                              |
| Wild pets       | Finds animals wandering a land, says hi, names it from a safe list, makes friends; it waits at home                                                | Same species table; how many wander per land                                                                                |
| Homes           | Has a ready-built home on a plot in town; walks in the door to an inside of its own; buys more homes and adds rooms                                | Home table: rooms on a 12×12 grid, doors, windows, decks, capacity, price, level; outside shown in town, inside built apart |
| Decorating      | Places furniture from a big picture catalog (categories, search, favorites), turns it, changes its look                                            | Furniture catalog: id, footprint, category, styles (models)                                                                 |
| Collecting      | Picks up acorns floating around each land; golden ones are rare                                                                                    | Per land: how many, value, regrow time                                                                                      |
| Mini-games      | Star Chase: 45 seconds catching falling stars                                                                                                      | One script per game, started from a spot in a land                                                                          |
| Shop and wallet | Buys furniture looks, clothes, homes, rooms, pets; earned coins (Acorns) and a premium currency (Stardust)                                         | Price rules (a few per category, not per item); what each level opens                                                       |
| Levels          | XP for everything (pick-ups, games, pet care, making friends, decorating, exploring, coming back daily); each level pays and often opens something | XP sources table; level rewards (lands at 2 and 5, gifts, shop items)                                                       |
| Safety          | Names from word lists, chat from preset phrases, no personal data                                                                                  | Word and phrase lists                                                                                                       |
| Look            | One lighting setup (warm sun, soft blue shade, painted sky), per-land colors, painted grass with worn paths                                        | Per-land sky and light colors                                                                                               |

## Why it's impressive (and what that means for us)

1. **One art family.** Characters, furniture, pets and scenery all come from ithappy's packs, so
   nothing looks out of place. Ours: about 125 Kenney models, built for platformer roles (hero,
   enemy, ground, collectible, hazard). There are no homes, furniture, shops, lamps, ponds or
   portals at all. That's the biggest gap, and it isn't code.
2. **Lots of content per system.** 800+ furniture looks, 58 hats, 16 pet kinds in 19 coats, 4
   homes with rooms. Kids keep finding new things. A world generator needs big catalogs to pick
   from, not a few models.
3. **A loop with no end.** Collect → earn → buy and decorate → level up → a new land opens → new
   pets and things to collect. Our games have a win screen; a world has none.
4. **Belonging.** Your character, your pet with its name, your home as you left it. Saved, and
   seen by others.
5. **Built for phones and small hands.** Joystick and big buttons, a picture on every button,
   short words.

## The pattern to reuse: a world is data plus a fixed set of systems

Almost nothing in Hometown Pals is specific to a town. Swap the tables and the same systems give a
mermaid reef (shells instead of acorns, a seahorse instead of a cat, a coral cottage), a space
station (crystals, baby aliens, a cabin) or a dinosaur island. So for Sparkplay:

- **One world player** (built once, tested once) runs every kid's world: lands with areas and
  portals, a pet that follows, wild pets to befriend, a home to decorate, pick-ups, a shop,
  levels.
- **A world description** (`packages/spec/src/world.ts`) is the data: the kid's idea turned into
  those tables. The Game Director writes it (`docs/worlds/world-designer.md`); nothing is new code
  per game, which is how "any request" stays reliable.
- **Activities come from a fixed set of templates** (collect around a land, catch what falls,
  befriend wild animals, find hidden things, race to a spot, decorate, look after a pet), each
  filled in with the world's own things. An idea that needs something no template does is a gap
  to note, and a template to add later, never new code in one kid's game.
- **Things are named in words** the model library resolves, like the builder does today. A thing
  the library can't find is an art gap, counted by the extensibility test
  (`pnpm worlds:check`, `benchmark/WORLDS.md`).

## What the guided experience needs to ask

Today's cards (kind of game, hero, place, goal, friends and dangers, look) are for a level with a
win. A world needs different answers. New steps, in the order a kid would think of them (each a
card set, with "Surprise me" and "something else"):

1. **Your world**: where do you live? (a town, a forest, under the sea, in space, a candy land, a
   dinosaur island, in the clouds...). Becomes the home land, its ground, sky and mood.
2. **You**: who are you? (a kid, an animal, a robot, a mermaid...). Becomes the avatar's base;
   clothes and colors come later in the game's own creator.
3. **Your pet**: who follows you around? (picture cards of animals the library has). The first
   pet; the world's other animals live in the wild.
4. **Your home**: what's your home like? (a cottage, a treehouse, a castle room, a spaceship cabin,
   a shell house...). The starter home's look.
5. **What you collect**: what do you pick up? (stars, shells, gems, acorns, candy...). The world's
   coins and its pick-ups.
6. **A secret place**: where does the magic door go? (a sky island, a cave, a moon, a volcano...).
   The second land, opened by levels.
7. **Something fun to do**: (catch falling things, find hidden things, race, look after animals,
   make things). Picks the activity templates.

The Director can fill anything a kid skips (the hidden lands, prices, levels), and asks back only
when an answer has no art yet ("We don't have sea creatures yet; should your pet be a fish or a
turtle?"). Answers 1 and 4 matter most for the look; 5 and 7 for the fun.

## Open questions for Tyler

- His web build's size and phone performance (Stage 4's first measuring task).
- Whether the ithappy license allows models in kid-made games we host (likely not, given it
  forbids sharing raw files; then we need our own art family for worlds).
- Which parts he'd keep in Godot and which he'd happily see rebuilt in our engine.

## The extensibility test (2026-11-23)

Tyler's world and five kids' ideas far from it (a mermaid reef, a space station with baby aliens, a
dinosaur island, a candy kingdom, a snow village) were written as world descriptions using only
`docs/worlds/world-designer.md`. `pnpm worlds:check` checks them; results in `benchmark/WORLDS.md`.
Until the Director can run it (API credit), the worlds were written by hand from that page, by
someone who also knows the schema, so the real test is to run the Director on the same ideas.

- **The format and systems generalize: 6 of 6 fit.** Lands, portals, a pet that follows, wild
  pets, homes with rooms, furniture, pick-ups, the shop and levels carried every idea, including
  Tyler's own game.
- **The templates covered most of the fun.** Three ideas needed something they don't do yet:
  cooking (the candy bakery), riding a pet (the triceratops) and real sledding (mapped to a race
  through flags). Tyler's game also prices one home in its premium currency, which the format
  doesn't have yet. These are the next templates to consider, not reasons to write code per world.
- **Art is the blocker: 22% to 43% of each world's things have a real model.** Another 13% to 25%
  get a stand-in that works in a platformer and not in a home (a chair is a crate, a house a brick
  block). Furniture is 1 to 7 of about 20 per world, homes 0 to 3 of 5, and whole themes have
  nothing: no sea creatures, candy, dinosaurs, snowmen or igloos. Tyler's game looks the way it
  does because of 1,000+ models in one family; worlds need the same.

What that means for the order of work: the world player can be built now (it runs any world
description, with stand-in shapes where art is missing), but worlds won't look like Tyler's until
there's an art family for them. Ways to get one, cheapest first: more free Kenney kits in the same
style (furniture, town, holiday, food, pirate and survival kits), measured by re-running
`pnpm worlds:check`; generated models for the creatures and themed things no kit has, in one house
style (`pnpm tripo`, `pnpm shrink`); or a licensed pack, if its license allows kid-made games.
