/**
 * The 3D look shared with the world player (`@sparkplay/world`): moods (light, sky tint,
 * outline color) and the outline drawing, so worlds and games look the same.
 */
export { moodLook, mixColor, MOOD_LOOKS, PLAIN_LOOK, type MoodLook } from './moods.js';
export { addOutline, makeOutlineMaterial, OUTLINE_WIDTH } from './view.js';
