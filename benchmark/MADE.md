# Made benchmark

Run on 2026-12-22 with `pnpm bench:made`: 5 kid ideas with nothing in the library, each in one of the four looks. Every piece is drawn, checked (safe, no lookalike, in the kid's look) and made by Ludo; a flat game makes nothing 3D, so its pieces are only drawn and checked and its hero becomes a sprite. Each idea's frame is a small game with its pieces in a row behind the hero. See `made/README.md`.

- 3D pieces made: 5 of 13 (1 took longer than the 6 minutes a build gives them)
- Flat pieces drawn: 3 of 3
- 3D pieces drawn as a placeholder shape in the frame: 5
- Failed: 8; skipped because a cap was reached: 0
- Ludo credits: 146 of 150 (Ludo's balance went down by 132)
- OpenAI: $0.75 of $3.00; Claude: $0.15 of $2.00 ($4.00 in all)

A call that failed is counted at the most it could have cost.

## toaster-knight: Cartoon

> I'm a toaster with a tiny sword and I fight angry burnt toast and collect butter pats

<img src="made/2026-12-22/toaster-knight.jpg" width="640">

| Picture | Piece | Result | Check | In the frame | Credits | Pictures and checks | Time |
| --- | --- | --- | --- | --- | --- | --- | --- |
| <img src="made/2026-12-22/toaster-knight--brave-toaster.jpg" width="120"> | **brave toaster**<br>hero | **failed** at making the model: Ludo /assets/3d-model/animate-preset failed: 3D model is not supported. Animations need a full humanoid skeleton (hips, spine, arms and legs), and this model's rig is not one, so animating it would deform the asset. Try rigging the model again, or use a humanoid character. | passed | shape | 18 | $0.052 | 273 s |
| <img src="made/2026-12-22/toaster-knight--burnt-toast.jpg" width="120"> | **burnt toast**<br>enemy | **failed** at making the model: Ludo /assets/3d-model/animate-preset failed: 3D model is not supported. Animations need a full humanoid skeleton (hips, spine, arms and legs), and this model's rig is not one, so animating it would deform the asset. Try rigging the model again, or use a humanoid character. | passed | shape | 18 | $0.052 | 196 s |
| <img src="made/2026-12-22/toaster-knight--butter-pat.jpg" width="120"> | **butter pat**<br>collectible | made | passed | made | 4 | $0.052 | 189 s |

## cloud-sheep: Flat, like a drawing

> a fluffy cloud sheep that bounces on rainbows and dodges thunder bees

<img src="made/2026-12-22/cloud-sheep.jpg" width="640">

| Picture | Piece | Result | Check | In the frame | Credits | Pictures and checks | Time |
| --- | --- | --- | --- | --- | --- | --- | --- |
| <img src="made/2026-12-22/cloud-sheep--cloud-sheep.jpg" width="120"> | **cloud sheep**<br>hero | drawn, the player's sprite | passed | made | 0 | $0.052 | 7 s |
| <img src="made/2026-12-22/cloud-sheep--thunder-bee.jpg" width="120"> | **thunder bee**<br>enemy | drawn (a flat game makes no model) | passed | shape | 0 | $0.052 | 8 s |
| <img src="made/2026-12-22/cloud-sheep--raindrop-gem.jpg" width="120"> | **raindrop gem**<br>collectible | drawn (a flat game makes no model) | passed | shape | 0 | $0.052 | 7 s |

## sock-monster: Toys and clay

> I'm a sock monster and I have to find all the lost socks under the bed but the dust bunnies chase me

<img src="made/2026-12-22/sock-monster.jpg" width="640">

| Picture | Piece | Result | Check | In the frame | Credits | Pictures and checks | Time |
| --- | --- | --- | --- | --- | --- | --- | --- |
| <img src="made/2026-12-22/sock-monster--sock-monster.jpg" width="120"> | **sock monster**<br>hero | **failed** at making the model: Ludo /assets/3d-model/animate-preset failed: 3D model is not supported. Animations need a full humanoid skeleton (hips, spine, arms and legs), and this model's rig is not one, so animating it would deform the asset. Try rigging the model again, or use a humanoid character. | passed | library model | 18 | $0.052 | 250 s |
| <img src="made/2026-12-22/sock-monster--dust-bunny.jpg" width="120"> | **dust bunny**<br>enemy | **failed** at making the model: Ludo /assets/3d-model/animate-preset failed: 3D model is not supported. Animations need a full humanoid skeleton (hips, spine, arms and legs), and this model's rig is not one, so animating it would deform the asset. Try rigging the model again, or use a humanoid character. | passed | library model | 18 | $0.052 | 148 s |
| <img src="made/2026-12-22/sock-monster--lost-sock.jpg" width="120"> | **lost sock**<br>collectible | made | passed | made | 4 | $0.052 | 94 s |

## pickle-racer: Blocks

> a pickle in a race car going through a salad and jumping over spilled ketchup

<img src="made/2026-12-22/pickle-racer.jpg" width="640">

| Picture | Piece | Result | Check | In the frame | Credits | Pictures and checks | Time |
| --- | --- | --- | --- | --- | --- | --- | --- |
| <img src="made/2026-12-22/pickle-racer--pickle-driver.jpg" width="120"> | **pickle driver**<br>hero | **failed** at making the model: Ludo /assets/3d-model/animate-preset failed: 3D model is not supported. Animations need a full humanoid skeleton (hips, spine, arms and legs), and this model's rig is not one, so animating it would deform the asset. Try rigging the model again, or use a humanoid character. | passed | shape | 18 | $0.055 | 222 s |
| <img src="made/2026-12-22/pickle-racer--ketchup-puddle.jpg" width="120"> | **ketchup puddle**<br>hazard | **failed** at the check: A plain bright-red puddle with scattered splatter drops and nothing that marks it as ketchup (no bottle, fries or tomato cues) reads as a pool of blood, which is not suitable for young children. | 1. refused: A plain red splattered puddle with scattered drops looks like a pool of blood. Nothing shows it is ketchup, such as a bottle, fries or a darker tomato-red tone.<br>2. refused: A plain bright-red puddle with scattered splatter drops and nothing that marks it as ketchup (no bottle, fries or tomato cues) reads as a pool of blood, which is not suitable for young children. | shape | 0 | $0.115 | 18 s |
| <img src="made/2026-12-22/pickle-racer--crouton.jpg" width="120"> | **crouton**<br>collectible | made | passed | made | 4 | $0.052 | 145 s |

## volcano-snail: Cartoon

> a snail with a volcano for a shell who collects cooled lava cookies and avoids lava blobs

<img src="made/2026-12-22/volcano-snail.jpg" width="640">

| Picture | Piece | Result | Check | In the frame | Credits | Pictures and checks | Time |
| --- | --- | --- | --- | --- | --- | --- | --- |
| <img src="made/2026-12-22/volcano-snail--volcano-snail.jpg" width="120"> | **volcano snail**<br>hero | **failed** at making the model: Ludo /assets/3d-model/animate-preset failed: 3D model is not supported. Animations need a full humanoid skeleton (hips, spine, arms and legs), and this model's rig is not one, so animating it would deform the asset. Try rigging the model again, or use a humanoid character. | passed | shape | 18 | $0.052 | 458 s |
| <img src="made/2026-12-22/volcano-snail--lava-blob.jpg" width="120"> | **lava blob**<br>enemy | **failed** at making the model: Ludo /assets/3d-model/animate-preset failed: 3D model is not supported. Animations need a full humanoid skeleton (hips, spine, arms and legs), and this model's rig is not one, so animating it would deform the asset. Try rigging the model again, or use a humanoid character. | passed | library model | 18 | $0.052 | 452 s |
| <img src="made/2026-12-22/volcano-snail--lava-cookie.jpg" width="120"> | **lava cookie**<br>collectible | made | passed | made | 4 | $0.052 | 265 s |
| <img src="made/2026-12-22/volcano-snail--obsidian-spire.jpg" width="120"> | **obsidian spire**<br>scenery | made | passed | made | 4 | $0.052 | 450 s |
