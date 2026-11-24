# Test: why the characters look "animated", and what makes them look like a film (2026-11-24)

Matt: the Tripo and Ludo characters look like a cartoon or a toy, not a polished animated film.
The test: the kid's robot (Ludo, rigged, idle/walk/run/jump) on the candy island, landscape,
at three detail budgets and three renderer looks; each screen and a close-up of the hero scored
by Claude for character quality, without knowing which was which.

- Detail: 6,000 triangles and 512 px textures (what characters get today, 0.6 MB), 20,000 and
  1024 (1.2 MB), 50,000 and 2048 (2.2 MB).
- Looks: **now** (the mood's dark outline round characters, plain sky and sun light); **film**
  (no outlines, soft light from the surroundings on every model, tone mapping that keeps the
  colors, softer shadows); **film-ao** (film plus ambient occlusion, a shading pass).

`hero-crops-now-film-ao.jpg` (rows 6k, 50k; columns now, film, film-ao) and
`screens-now-film-ao.jpg` (6k).

| Variant      | Character | Scene | Cartoonish (lower is better) |
| ------------ | --------- | ----- | ---------------------------- |
| 6k now       | 4         | 6     | 6                            |
| **6k film**  | **6**     | 5     | **4**                        |
| 6k film-ao   | 5         | 5     | 5                            |
| 50k now      | 4         | 5     | 6                            |
| **50k film** | **6**     | **6** | **4**                        |
| 50k film-ao  | 5         | 5     | 4                            |

## What it shows

- **The outline was the biggest cause.** It made every character a flat sticker ("thick dark
  outline ... more like a cheap toy"). Without it, lit by the film look, the robot reads as a 3D
  figure: character 4 → 6, cartoonish 6 → 4.
- **Ambient occlusion didn't pay**: no better score, more work per frame.
- **More detail barely shows at the distance the game is played from** (the hero is about 60 px
  tall on a 1280 x 720 screen): 50k against 6k adds at most a point on the scene for 3.6x the
  download.
- Frame rate (QA's software renderer, no GPU, so only relative): the film look about halves it
  (1.8 → 1.0 fps here); detail changes it little. **Check on a real tablet.**

## Done

The film look is now the standard 3D renderer for launches (`packages/sdk/src/three/view.ts`:
`RoomEnvironment` light, `NeutralToneMapping`, `PCFSoftShadowMap`, no outlines); sneak peeks and
pixel art keep their own looks. Characters stay at 6k / 512. Where the browser draws without a
GPU (QA's headless browser, SwiftShader) the light from the surroundings is left out: worked out
per pixel on the CPU it slowed hill-3d to 23 game steps a second, which QA fails. Real devices
draw it on their GPU; the tablet check will confirm.

## What still keeps it from a film frame (the judge)

Blurry, low-resolution land textures; weak contact shadows under the characters; the hero small
on screen (the camera is far); "plastic-toy" materials. Next: a soft contact shadow under every
character, a closer camera, sharper land (Ludo's hero-quality land), and stock cube-style
characters replaced by made ones.
