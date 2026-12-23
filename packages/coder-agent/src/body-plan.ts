/**
 * How a made creature's body moves (ROADMAP D5). Ludo only animates human-shaped bodies: a
 * toaster, a snail or a lava blob is refused, after its model is paid for (all 7 heroes and
 * enemies of the 2026-12-21 made benchmark). So before a rig is asked for, a model looks at the
 * piece's checked picture and says whether the body is human-shaped, and how it would move if it
 * isn't. One that isn't is modeled without a rig and the SDK moves it in code (`motion` in the
 * manifest: hop, bob, slither or roll).
 *
 * This is not the safety check (`checkPiecePicture`), which runs first and is unchanged.
 */
import type { ModelClient } from '@sparkplay/model';
import { MOTIONS, type Motion } from '@sparkplay/spec';
import { wordsOf } from './models.js';

export interface BodyPlan {
  /** Stands on two legs with two arms: the 3D maker can rig and animate it. */
  human: boolean;
  /** How it moves when it isn't rigged (or its rig fails). */
  motion: Motion;
}

export const BODY_PLAN_SYSTEM = `You look at a picture of one character for a children's 3D game and say how its body can be animated. Answer only with JSON: {"human": true|false, "motion": "hop"|"bob"|"slither"|"roll"}.
human is true only if the body is built like a person: a head, a torso, two separate arms and two separate legs, standing upright (a knight, a robot with arms and legs, a bear standing like a person). It is false for anything else: an animal on four legs, a snail, a bird, a blob, a ghost, a vehicle, or an object with a face, even one with tiny arms or feet stuck on.
motion is how it would get around without moving its limbs: "roll" if it has wheels or is riding in or on something with wheels (a car, a cart, a train, a skateboard), whatever else it is; "bob" if it flies, floats or swims; "slither" if it slides or crawls along the ground (a snake, a snail, a puddle); otherwise "hop".`;

/** Reads the answer. Anything unclear isn't human: a creature moved in code always works. */
export function parseBodyPlan(text: string, name: string): BodyPlan {
  const motion = /"motion"\s*:\s*"(\w+)"/.exec(text)?.[1];
  return {
    human: /"human"\s*:\s*true\b/.test(text),
    motion: MOTIONS.find((m) => m === motion) ?? guessMotion(name),
  };
}

/** Asks a model about a piece's picture (a PNG), under a cent. The name isn't sent. */
export async function readBodyPlan(
  model: ModelClient,
  picture: Buffer,
  name: string,
): Promise<BodyPlan> {
  const response = await model.generate({
    system: BODY_PLAN_SYSTEM,
    messages: [
      {
        role: 'user',
        content: [
          { type: 'image', mediaType: 'image/png', data: picture.toString('base64') },
          { type: 'text', text: 'How can this body be animated?' },
        ],
      },
    ],
    maxTokens: 100,
    effort: 'low',
  });
  return parseBodyPlan(response.text, name);
}

const FLOATS =
  /^(ghost|bee|bird|bat|butterfly|moth|fly|dragonfly|fish|shark|whale|jellyfish|octopus|cloud|balloon|ufo|drone|spirit|fairy|owl|wasp|ladybug)$/;
const SLIDES = /^(snake|snail|slug|worm|caterpillar|eel|puddle|lizard|slime|ooze|centipede)$/;
const ROLLS =
  /^(car|racecar|truck|lorry|van|bus|taxi|cab|jeep|tractor|bulldozer|digger|train|tram|locomotive|cart|kart|gokart|wagon|buggy|carriage|chariot|trolley|scooter|skateboard|bike|bicycle|tricycle|motorbike|motorcycle|racer|wheelbarrow)$/;

/**
 * A guess from the name's words, only for when no model could say (no answer, or a rig that was
 * expected to work and failed): any creature the lists don't know hops.
 */
export function guessMotion(name: string): Motion {
  const words = wordsOf(name);
  if (words.some((w) => ROLLS.test(w))) return 'roll';
  if (words.some((w) => FLOATS.test(w))) return 'bob';
  return words.some((w) => SLIDES.test(w)) ? 'slither' : 'hop';
}
