# Real photo or made by AI? pictures

The picture set for the build screen's Real photo or made by AI? game (`apps/web/src/components/real-or-ai.tsx`). The list, with each picture's clue for 5-8 and 9-12 year olds and the real photos' credits, is `apps/web/src/kid/real-or-ai-pictures.ts`; the pictures the app shows are `apps/web/public/real-or-ai/<id>.jpg` (960 x 720).

Every picture is picked for kids: animals, nature and things, no people. Half are real and half AI, so every round of six is three and three.

- **AI pictures** (`ai-*`): drawn with OpenAI's image model from `ai_pictures.json` by `python3 make_ai.py` (about $0.05 each; needs the OpenAI key as a network secret, or edit the `Authorization` header). Some are plainly impossible (a cat with butterfly wings), some hide one mistake to find (a puppy with five legs, wings that don't match). Look at each one before writing its clue: the clue must say what's really in the picture.
- **Real photos** (`real-*`): free-licence photos from Wikimedia Commons, credited under each photo as their licences ask. `python3 find_photos.py` searches each subject in `subjects.json`, reads each file's licence and author from its page and downloads previews to `raw/real/` (it goes slowly: Commons limits how fast anyone can ask). Pick by eye, then write the picture into the list with its credit ("Author, CC BY-SA 4.0, Wikimedia Commons"). A few real ones look made up on purpose (an axolotl, a glass frog), so "it looks strange" isn't enough to win.

To make the app's copy of a picture: `ffmpeg -i <picture> -vf "crop=ih*4/3:ih,scale=960:720" -q:v 5 apps/web/public/real-or-ai/<id>.jpg` (a portrait photo needs `crop=iw:iw*3/4`).
