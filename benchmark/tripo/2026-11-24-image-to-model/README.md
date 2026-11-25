# Picture → animated 3D character, 2026-11-24

Kid-test critical path, step 1: can a character a kid made up become an animated 3D model from
the picture they picked?

1. OpenAI's image model drew the character alone (`gpt-image-2.6-flare`, medium quality, about
   $0.04): "a friendly original mermaid with short purple hair and a teal tail … standing upright
   facing the camera, arms a little away from the body, the whole character in view, plain light
   grey background, no text, not resembling any famous character".
2. Tripo: upload the picture, `image_to_model` (30 credits, about 50-100 s), `animate_rig`
   (25 credits, about 20 s), `animate_retarget` idle and walk (10 credits each, about 10 s each).

**Result: it works.** About 2.5 minutes and 75 credits plus $0.04 from picture to an animated
character, and the model follows the picture closely (`compare.jpg`: the picture, then the model's
idle pose). Raw files are about 13 MB per animation; `pnpm shrink` brings characters to about
0.5 MB. One run lost an animation download to a dropped connection (55 credits wasted): downloads
must be retried.

For the app: run, jump and run animations add 20 credits (95 in all); the picture prompt has to
ask for the full body, facing the camera, arms out and a plain background, which also helped it
draw an original look.

**In a game (step 2):** shrunk to 0.5 MB (`pnpm shrink`, idle and walk kept) and given to the builder as the kid's made hero, it plays as the hero of the 3D reference platformer (`in-game.png`).
