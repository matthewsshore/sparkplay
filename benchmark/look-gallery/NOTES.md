# The look module (2026-11-24)

One description of a 3D world's look (`display.look`: its kind of light, colors and glowing
things), set by the platform from the kid's picture; one pure resolver
(`packages/sdk/src/three/world-look.ts`: recipes for day, golden hour, night, underwater, space and
indoors, older moods mapped onto them, a visibility rule, device limits); one drawing function
(`world-look-apply.ts`), used by every view. The day recipe follows Tyler's Hometown Pals
(`scripts/util/lighting.gd`: a warm sun, a soft sky-blue fill from a fixed color, filmic colors a
little richer than drawn, a touch of glow, far things fading into the horizon color). A house
style (`HOUSE_STYLE` in `@sparkplay/spec`) goes into every picture and model made for any world.

## What the gallery caught

The first gallery showed the night ground nearly black (the visibility rule allowed 44% of day's
light; now 60%, with a lighter night ground), green far hills under every light (they now take the
world's ground color), and painted grass repeated twice on hillsides (now once).

## Picture match on the candy world (six judge runs each; headless, so no glow or reflections)

| Look                                          | Layout | Things | Style | Colors | Overall |
| --------------------------------------------- | ------ | ------ | ----- | ------ | ------- |
| Before the look module (walkable land)        | 6.0    | 6.0    | 6.7   | 6.7    | 6.7     |
| Day recipe with the picture's averaged colors | 6.0    | 6.3    | 6.3   | 6.3    | 6.3     |
| **Day recipe**                                | 6.0    | 6.0    | 6.7   | 6.2    | **6.7** |

The look module keeps the score; it was built for what the judge can't see here: every kind of
light (night, underwater, space) from data, the same look in every view, glow and reflections on
real GPUs. The picture's averaged sky color muddied the sky and haze, so the look keeps only the
ground's color from the pixels (the sky panorama carries the picture's own sky).
