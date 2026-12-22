# Looks benchmark, 2026-12-21

`pnpm bench:looks --director` on main at `ec7f553`, run on Matt's Mac, $17.30. Gallery: `LOOKS.md`; pictures and scores: `looks/2026-12-21-director/`. Compared with 2026-11-22 (5.8, 9 games), 2026-12-08 (5.1) and 2026-12-09 (5.1).

## The answer

**Looks are up from 5.1 to 5.5, but not back to the 5.8 that roadmap D1 aims for.** On the 9 games all the runs share, they went 5.8, 5.0, 4.7 and now 5.2. The gain is mostly in side-view games, where the scenery came back.

| Measure                     | 11-22 (9 games) | 12-08      | 12-09       | 12-21          |
| --------------------------- | --------------- | ---------- | ----------- | -------------- |
| Mean looks, all games       | 5.8             | 5.1        | 5.1         | **5.5**        |
| Mean looks, the same 9      | 5.8             | 5.0        | 4.7         | **5.2**        |
| Side view (9 games)         | 6.7 (3 games)   | 5.3        | 5.4         | **6.0**        |
| Walk-around (6 games)       | 5.3             | 5.0        | 4.5         | **4.8**        |
| Scenery models, side view   | 4.7             | 0.3        | 0.4         | **4.2**        |
| Scenery models, walk-around | 5.5             | 5.7        | 5.2         | **5.0**        |
| Picture match               | -               | 2.8 over 9 | 3.1 over 11 | **2.4 over 8** |
| Passed QA                   | 5 of 9          | 10 of 15   | 14 of 15    | **13 of 15**   |
| Passed on the first try     | -               | 7          | 12          | **8**          |
| Cost                        | $12.49          | $18.73     | $14.00      | **$17.30**     |

This is one run. The judge moves a game by about 0.8 between runs of nearly the same code (`LOOKS-DROP.md`), so single games prove little; the side-view group (6 up, 2 the same, 1 down) is the firmer signal.

## What each change did

- **Scenery (D1: a ready look dresses the game, it doesn't strip it): worked.** Side-view games have 4.2 scenery models on average, up from 0.4, and 8 of 9 have some (dino-run still counts 0). Their looks rose 0.6. The judge now asks for more scenery or better colors, where in December it said the world was only a painted backdrop.
- **Layout (D3: scenery off water and paths, the hero's start, no placeholder shapes): not measured.** It only works on games played on a made land, and none of these 15 has one: they use the ready worlds' flat pictures. It needs a run on made worlds (already in TASKS.md, "Measure D3 on real lands").
- **Judge frames (full resolution, shadows and glow): can't be separated here.** Every game got them along with the other changes. Walk-around games, which gained no scenery, rose 0.3, so the frames probably add no more than about that, and 0.3 is within the noise. To know, judge the same builds both ways (this run's games are kept on Matt's Mac).

## Picture match didn't improve

2.4 over 8 games, against 3.1 over 11, but different games are scored each time. The 7 scored in both runs went from 2.7 to 2.4: two down by a point, five the same. The judge's reason is the same nearly every time: the picture is only a backdrop, and none of its things (path, bridge, river, house) are in the playable world.

## The two failures

- **knight-castle: QA was wrong.** All three attempts failed on "The player can't be seen (0% of it stands out)", and on the first that was the only major failure. The saved frames show a silver knight in plain view on orange ground. The check (`contrastOf` in `packages/qa/src/bots/screen-stats.ts`) counts how much of the player's box isn't the screen's most common color, so it was probably looking at the ground and not the knight; the cause isn't confirmed. The two fix attempts it asked for broke other things. Without it the run builds 14 of 15.
- **dino-run: unclear.** The bot lost all its lives in under 10 seconds on all three fairness runs, on every attempt, but on the last attempt it also won on another seed. The game can be won and may be too hard; nobody has played it.

## Also seen

- **Trees look pale mint** in fox-flag, monkey-bananas and dino-run, and the judge says so each time ("read as ice, not a leafy jungle"). They are now the biggest things on screen in side-view games, so their color matters more than before.
- **"Improve looks" attempts rarely pay.** 12 ran and cost about $4 ($17.30 in all). 3 raised the score (unicorn-rainbow by 2, monkey-bananas and dragon-stars by 1), 8 changed nothing, and 1 was worse (the better version was kept).
- **8 games passed on the first try, against 12 last time.** Part of the extra cost is these fix rounds.
- The two failed games have no picture in the gallery: the bench only keeps one for a game that passed.
