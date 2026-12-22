# Made benchmark

Run on 2026-12-22 with `pnpm bench:made`: 5 kid ideas with nothing in the library, each in one of the four looks. Every piece is drawn, checked (safe, no lookalike, in the kid's look) and made by Ludo; a flat game makes nothing 3D, so its pieces are drawn, checked and cut out as sprites. Each idea's frame is a small game with its pieces in a row behind the hero. See `made/README.md`.

- 3D pieces made: 13 of 13
- Flat pieces drawn as sprites: 3 of 3
- Pieces drawn as a placeholder shape in the frame: 1
- Failed: 0; skipped because a cap was reached: 0
- Ludo credits: 132 of 150 (Ludo's balance went down by 132)
- OpenAI: $0.71 of $3.00; Claude: $0.19 of $2.00 ($5.00 in all)

A call that failed is counted at the most it could have cost.

## toaster-knight: Cartoon

> I'm a toaster with a tiny sword and I fight angry burnt toast and collect butter pats

<img src="made/2026-12-22-2/toaster-knight.jpg" width="640">

| Picture | Piece | Result | Check | In the frame | Credits | Pictures and checks | Time |
| --- | --- | --- | --- | --- | --- | --- | --- |
| <img src="made/2026-12-22-2/toaster-knight--brave-toaster.jpg" width="120"> | **brave toaster**<br>hero | made, moved in code (hop) | passed | made | 15 | $0.063 | 289 s |
| <img src="made/2026-12-22-2/toaster-knight--burnt-toast.jpg" width="120"> | **burnt toast**<br>enemy | made, moved in code (hop) | passed | made | 15 | $0.060 | 180 s |
| <img src="made/2026-12-22-2/toaster-knight--butter-pat.jpg" width="120"> | **butter pat**<br>collectible | made | passed | made | 4 | $0.052 | 170 s |

## cloud-sheep: Flat, like a drawing

> a fluffy cloud sheep that bounces on rainbows and dodges thunder bees

<img src="made/2026-12-22-2/cloud-sheep.jpg" width="640">

| Picture | Piece | Result | Check | In the frame | Credits | Pictures and checks | Time |
| --- | --- | --- | --- | --- | --- | --- | --- |
| <img src="made/2026-12-22-2/cloud-sheep--cloud-sheep.jpg" width="120"> | **cloud sheep**<br>hero | drawn and cut out as a sprite | passed | made | 0 | $0.052 | 6 s |
| <img src="made/2026-12-22-2/cloud-sheep--thunder-bee.jpg" width="120"> | **thunder bee**<br>enemy | drawn and cut out as a sprite | passed | made | 0 | $0.052 | 8 s |
| <img src="made/2026-12-22-2/cloud-sheep--raindrop-gem.jpg" width="120"> | **raindrop gem**<br>collectible | drawn and cut out as a sprite | passed | made | 0 | $0.052 | 7 s |

## sock-monster: Toys and clay

> I'm a sock monster and I have to find all the lost socks under the bed but the dust bunnies chase me

<img src="made/2026-12-22-2/sock-monster.jpg" width="640">

| Picture | Piece | Result | Check | In the frame | Credits | Pictures and checks | Time |
| --- | --- | --- | --- | --- | --- | --- | --- |
| <img src="made/2026-12-22-2/sock-monster--sock-monster.jpg" width="120"> | **sock monster**<br>hero | made, rigged | passed | made | 18 | $0.061 | 281 s |
| <img src="made/2026-12-22-2/sock-monster--dust-bunny.jpg" width="120"> | **dust bunny**<br>enemy | made, moved in code (hop) | passed | made | 15 | $0.059 | 182 s |
| <img src="made/2026-12-22-2/sock-monster--lost-sock.jpg" width="120"> | **lost sock**<br>collectible | made | passed | made | 4 | $0.052 | 94 s |

## pickle-racer: Blocks

> a pickle in a race car going through a salad and jumping over spilled ketchup

<img src="made/2026-12-22-2/pickle-racer.jpg" width="640">

| Picture | Piece | Result | Check | In the frame | Credits | Pictures and checks | Time |
| --- | --- | --- | --- | --- | --- | --- | --- |
| <img src="made/2026-12-22-2/pickle-racer--pickle-driver.jpg" width="120"> | **pickle driver**<br>hero | made, moved in code (hop) | passed | made | 15 | $0.061 | 302 s |
| <img src="made/2026-12-22-2/pickle-racer--ketchup-puddle.jpg" width="120"> | **ketchup puddle**<br>hazard | made | passed | shape | 4 | $0.055 | 186 s |
| <img src="made/2026-12-22-2/pickle-racer--crouton.jpg" width="120"> | **crouton**<br>collectible | made | passed | made | 4 | $0.052 | 173 s |

## volcano-snail: Cartoon

> a snail with a volcano for a shell who collects cooled lava cookies and avoids lava blobs

<img src="made/2026-12-22-2/volcano-snail.jpg" width="640">

| Picture | Piece | Result | Check | In the frame | Credits | Pictures and checks | Time |
| --- | --- | --- | --- | --- | --- | --- | --- |
| <img src="made/2026-12-22-2/volcano-snail--volcano-snail.jpg" width="120"> | **volcano snail**<br>hero | made, moved in code (slither) | passed | made | 15 | $0.059 | 279 s |
| <img src="made/2026-12-22-2/volcano-snail--lava-blob.jpg" width="120"> | **lava blob**<br>enemy | made, moved in code (slither) | passed | made | 15 | $0.060 | 291 s |
| <img src="made/2026-12-22-2/volcano-snail--lava-cookie.jpg" width="120"> | **lava cookie**<br>collectible | made | passed | made | 4 | $0.052 | 162 s |
| <img src="made/2026-12-22-2/volcano-snail--obsidian-spire.jpg" width="120"> | **obsidian spire**<br>scenery | made | passed | made | 4 | $0.055 | 160 s |
