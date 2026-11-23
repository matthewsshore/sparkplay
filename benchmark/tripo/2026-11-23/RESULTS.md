# Tripo character test, 2026-11-23

Six characters the library lacks, asked for in our cube-pet style ("cute chunky low-poly ... blocky rounded-cube body ..."), then rigged and animated by Tripo (idle, walk, run, jump). Each picture is next to the closest Kenney animal. 615 credits in all, with the realistic dragon below (about 85 per animated character; the dragon was generated twice because the first download was blocked by the network).

![All six (top) beside the closest Kenney animals (bottom)](sheet.png)

## Verdict

- Style: chunky and toy-like, close to the cube pets, but softer and with noisier painted textures than Kenney's flat colours. The unicorn, owl and knight work; the dinosaur reads half frog; the dragon's cube head hides that it's a dragon; the snake stands upright like a person (the rig expects legs).
- Rigging and animation work for anything with legs (idle, walk, run, jump all came back). Legless creatures need a different approach (a code wiggle, or no rig).
- Size: 14-17 MB a model and 19-22 MB per animation (Kenney's are about 50 KB). Too big for a game until shrunk (fewer faces at generation, smaller textures, simplify).
- Cost and time: about 85 credits and 4-6 minutes per animated character.

## Realistic dragon (`--style realistic`)

The same dragon asked for with natural proportions and detailed scales instead of the cube-pet style, as a comparison (85 more credits, 140 s, rigged and animated the same way):

| Toy style                          | Realistic                                    |
| ---------------------------------- | -------------------------------------------- |
| <img src="dragon.png" width="160"> | <img src="dragon-realistic.png" width="160"> |

- It reads as a dragon at once (horns, snout, scales, wings, tail), which the toy one did not. Friendly, not scary.
- It doesn't match the Kenney library: next to cube pets and blocky trees it looks like it came from another game. Fine for a game that's realistic throughout; mixed in, the mood outlines and light only partly tie it together.
- Same size problem: 17.5 MB model, 22.4 MB per animation. Same rig quality (it has legs).
- So Tripo can do either look. Which one we use is the house-style decision, not a Tripo limit.

## In a game (`pnpm shrink`)

Each character shrunk to one file of about 0.5 MB with all four animations (from about 100 MB in five files): 6,000 triangles instead of ~450,000, 512-pixel textures instead of 2048. Side by side with the originals the shrunk models look the same. Here each dragon is the hero of `meadow-3d` (toy, realistic, and Kenney's oobi for comparison), running with the run animation; QA passes on both games:

![The toy dragon, the realistic dragon and Kenney's oobi as the hero of meadow-3d](in-game.png)

- Both now keep their shape (the game used to stretch rigged creatures to their square box, which squashed the dragons).
- The realistic dragon is much darker than the bright meadow and thinner than the round Kenney characters next to it: it looks like it's from another game. The toy dragon fits in better but still doesn't read as a dragon.

## A whole world: the mermaid reef

`pnpm tripo --world benchmark/worlds/mermaid-reef.json` made every thing the reef had no model for (41, unrigged, 20 credits each), then `pnpm shrink` and `pnpm world --shots`. Props came out well (coral, starfish, seaweed, a shipwreck, a coral house, shell furniture), but every character was a box with eyes (the cube-pet style again), so the 10 sea creatures, the mermaid and the shell coins were made again with a character style that asks for a recognizable shape, and the world's name in the prompt. 1,140 credits for the whole world, 745 left. Before (library only) and after:

![The reef with library models and stand-ins (top) and with generated models (bottom)](../../worlds/shots/mermaid-reef-before-after.png)

## All characters

| Character        | Tripo                                        | Kenney                                      | Credits | Time | Size                                  |
| ---------------- | -------------------------------------------- | ------------------------------------------- | ------- | ---- | ------------------------------------- |
| dragon           | <img src="dragon.png" width="120">           | <img src="dragon-kenney.png" width="120">   | 105     | 72s  | 14.5 MB model, 19.3 MB each animation |
| unicorn          | <img src="unicorn.png" width="120">          | <img src="unicorn-kenney.png" width="120">  | 85      | 316s | 16.3 MB model, 21.7 MB each animation |
| dinosaur         | <img src="dinosaur.png" width="120">         | <img src="dinosaur-kenney.png" width="120"> | 85      | 147s | 16.3 MB model, 21.7 MB each animation |
| owl              | <img src="owl.png" width="120">              | <img src="owl-kenney.png" width="120">      | 85      | 174s | 16.3 MB model, 21.7 MB each animation |
| snake            | <img src="snake.png" width="120">            | <img src="snake-kenney.png" width="120">    | 85      | 148s | 16.8 MB model, 22.2 MB each animation |
| knight           | <img src="knight.png" width="120">           | <img src="knight-kenney.png" width="120">   | 85      | 132s | 16.2 MB model, 21.6 MB each animation |
| dragon-realistic | <img src="dragon-realistic.png" width="120"> | <img src="dragon-kenney.png" width="120">   | 85      | 140s | 17.5 MB model, 22.4 MB each animation |
