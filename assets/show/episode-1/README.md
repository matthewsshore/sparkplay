# The robot crew show, Episode 1: "How AI builds your game"

A 4-minute cartoon kids can watch while their game builds (the build screen, `apps/web/src/components/build-show.tsx`). The robot crew (Pixel, the Builder, the Tester and the Artist) build an example game, a purple cloud dragon in the candy hills, and explain AI along the way: AI learns from examples, code is exact steps, AI guesses the next word, AI makes mistakes so we test, pictures can be made up, keep personal details private, and the ideas are yours.

It is a concept: still pictures with a slow zoom, voices and burned-in captions, one fixed video for every game. The plan for the real show (3D, the kid's own pieces, taps that wait for the kid) is in `PLANNING.md` and `TASKS.md`.

The video the app plays is `apps/web/public/show/episode-1.mp4` (720p, about 13 MB) with its poster `episode-1.jpg`.

## Remaking it

Everything lives in `script.json`: the cast and their voices, the character sheet and each scene's picture, its lines and the "Your turn!" moments. Run these from this folder (the OpenAI key comes from the environment's network secret, or edit the `Authorization` header; ffmpeg and Playwright's Chromium are needed):

1. `python3 images.py sheet`: the character sheet (`pics/sheet.png`), OpenAI's image model.
2. `python3 images.py all` (or `s02 s05`): each scene, drawn from the sheet so the characters stay the same.
3. `python3 voices.py`: each line in its character's voice, OpenAI text-to-speech (`gpt-4o-mini-tts`). Delete a line's file to make it again.
4. `node render.cjs`: the captions, chapter chips, "Your turn!" cards and the title cards.
5. `python3 assemble.py`: each scene with a slow zoom, captions, voices and sound effects, joined, with the "happy" music loop from `assets/sounds` under it (`show-episode-1.mp4`, 1080p).
6. The app's copy: `ffmpeg -i show-episode-1.mp4 -vf scale=1280:720 -c:v libx264 -preset slow -crf 29 -c:a aac -b:a 112k -movflags +faststart episode-1.mp4`, then copy it to `apps/web/public/show/`.

Cost of the first version: about $1-2 (13 pictures and the character sheet, 30 voice lines). The pictures come out a little different each time.
