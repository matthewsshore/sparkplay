/**
 * The talk-first journey (V2, Matt 2026-11-25): Pixel asks "Tell me a little bit about the game
 * you want to play!", fills in what the kid said, then asks only what is still missing, in this
 * order: kind of game, look, how you win, who you are, world, and friends and dangers (only if the
 * kid named none). Deterministic: the app shows the gallery for the next step and Pixel's words
 * introduce it, so no step can be skipped whatever the model says.
 *
 * Who you are and the world are only known from a picture: a ready card the kid tapped, or one of
 * the pictures drawn from their words that they picked. Words alone name them (`named`) but don't
 * settle them.
 *
 * What the kid is never asked (where it's seen from, the controls, how you lose) comes from the
 * answers in code: {@link withJourneyDefaults}.
 */
import type { ControlScheme, Field, GameSpecDraft } from '@sparkplay/spec';
import { cameraFor } from '@sparkplay/spec';
import { HEROES, KINDS, PLACES, type GuidedAnswer, type GuidedAnswers } from './guided.js';
import { CONTROLS_FOR, plain } from './readiness.js';

/** The steps, in the order they are asked. */
export const JOURNEY = ['kind', 'style', 'goal', 'hero', 'place', 'extras'] as const;
export type JourneyStepId = (typeof JOURNEY)[number];

export interface JourneyStep {
  id: JourneyStepId;
  done: boolean;
  /** Who you are or the world, in the kid's words, while no picture is picked yet. */
  named?: string;
  /** The ready card the kid's words match (the gallery opens on it to confirm). */
  card?: string;
}

/** What Pixel asks for each step (in its own words, from what the kid said). */
export const JOURNEY_QUESTIONS: Record<JourneyStepId, string> = {
  kind: 'What kind of game is it: jumping, running, flying or exploring?',
  style: 'What should it look like: Cartoon, Toys and clay, Blocks, or flat like a drawing?',
  goal: 'How do you win: collect things, get to the flag, or stay safe?',
  hero: 'Who are you in the game?',
  place: 'What world are you in?',
  extras: 'Is there anything to watch out for, or no dangers at all?',
};

const picks = (a: GuidedAnswer | undefined): string[] =>
  a && 'pick' in a && !a.open ? a.pick : [];
const words = (a: GuidedAnswer | undefined): string | undefined =>
  a && 'text' in a ? a.text : undefined;
const kidSaid = (field: Field<unknown> | undefined) => field?.source === 'kid';

/** A picture was picked for a "Make my own" hero or world (or a ready card was tapped). */
function fromPicture(a: GuidedAnswer | undefined): boolean {
  if (!a) return false;
  if ('pick' in a) return a.pick.length > 0 && a.pick[0] !== 'own';
  return a.picture !== undefined || a.look !== undefined;
}

const norm = (s: string) =>
  ` ${s
    .toLowerCase()
    .replace(/[^a-z ]/g, ' ')
    .replace(/\s+/g, ' ')} `;
const has = (text: string, phrase: string) => norm(text).includes(norm(phrase));

/** The ready card a kid's words name ("a cat" → the cat; "under the sea" → the reef), if any. */
export function matchCard(step: 'hero' | 'place', said: string): string | undefined {
  if (step === 'hero') {
    const hero = HEROES.find(
      (h) => has(said, h.label) || has(said, h.role.replace(/^(a|an|the)\s+/i, '')),
    );
    return hero?.id;
  }
  const place = PLACES.find(
    (p) => has(said, p.label) || has(said, p.setting.replace(/^(a|an|the)\s+/i, '')),
  );
  return place?.id;
}

/** Where the journey is: each step, and whether it's answered. */
export function journeyStatus(draft: GameSpecDraft, guided: GuidedAnswers = {}): JourneyStep[] {
  const { core, flavor } = draft;
  const dangers = (flavor.hazards?.value.length ?? 0) + (flavor.enemies?.value.length ?? 0);
  return JOURNEY.map((id): JourneyStep => {
    switch (id) {
      case 'kind':
        return { id, done: picks(guided.kind).length > 0 || kidSaid(core.movement) };
      case 'style':
        // A kid who asked for a flat game ("like a drawing") has said how it looks.
        return {
          id,
          done:
            picks(guided.style).length > 0 ||
            kidSaid(flavor.artStyle) ||
            (kidSaid(flavor.view) && flavor.view?.value === '2d'),
        };
      case 'goal': {
        // Collecting asks how many next; the other goals are answered with the tap.
        // (A tapped goal fills core.win too, so the tap decides once there is one.)
        const goal = guided.goal;
        if (goal && 'pick' in goal && goal.pick.length > 0)
          return {
            id,
            done: !goal.open && !(goal.pick[0]!.startsWith('collect-') && !goal.count),
          };
        return { id, done: kidSaid(core.win) };
      }
      case 'hero':
      case 'place': {
        const answer = guided[id];
        if (fromPicture(answer)) return { id, done: true };
        const said =
          words(answer) ??
          (id === 'hero'
            ? kidSaid(core.hero?.role)
              ? core.hero?.role?.value
              : undefined
            : kidSaid(flavor.setting)
              ? flavor.setting?.value
              : undefined);
        if (!said) return { id, done: false };
        const card = matchCard(id, said);
        return { id, done: false, named: said, ...(card && { card }) };
      }
      case 'extras': {
        // Friends and dangers: picked (several taps, then "That's it"), named by the kid ("grumpy
        // clouds"), or "no dangers". Cards still being picked fill the plan too, so the cards
        // decide once there are some.
        const extras = guided.extras;
        if (extras && 'pick' in extras) return { id, done: !extras.open && extras.pick.length > 0 };
        return { id, done: dangers > 0 || kidSaid(core.lose) };
      }
    }
  });
}

/** The next step to ask, or null when every step is answered. */
export function nextJourneyStep(
  draft: GameSpecDraft,
  guided: GuidedAnswers = {},
): JourneyStep | null {
  return journeyStatus(draft, guided).find((s) => !s.done) ?? null;
}

/** What Pixel is told to ask next (the turn's plan note). */
export function journeyNote(step: JourneyStep): string {
  const ask = `Ask only this next, in one short question using the kid's own words: ${JOURNEY_QUESTIONS[step.id]}`;
  if ((step.id === 'hero' || step.id === 'place') && step.named) {
    const what = step.id === 'hero' ? 'who they are' : 'their world';
    return step.card
      ? `The kid said ${what} is "${step.named}", and we have a ready one: tell them you'll show it so they can check it's right (don't ask them to say it again).`
      : `The kid said ${what} is "${step.named}": tell them you'll draw it so they can pick a picture (don't ask them to say it again).`;
  }
  return ask;
}

const assumed = <T>(value: T): Field<T> => ({ value, source: 'assumed', locked: false });

/**
 * Fills what the kid is never asked, from their answers: the look (3D unless they picked flat),
 * where it's seen from and the controls (the usual ones for the kind of game, so they follow a
 * change of kind; a flat game is never seen from behind the hero, which needs 3D), how you
 * lose (the dangers cost a life), and the goal sentence (from how you win). What the kid chose
 * themselves is kept.
 */
export function withJourneyDefaults(draft: GameSpecDraft): GameSpecDraft {
  const core = { ...draft.core };
  const flavor = { ...draft.flavor };
  flavor.view ??= assumed('3d');
  const movement = core.movement?.value;
  if (flavor.view?.value === '2d' && flavor.camera?.value === 'behind')
    flavor.camera = { ...flavor.camera, value: 'above' };
  if (movement) {
    // Pixel's (or an earlier default's) choice follows the kind of game; the kid's own stays,
    // unless it no longer fits (then readiness reports it).
    if (flavor.camera?.source !== 'kid')
      flavor.camera = assumed(cameraFor(movement, flavor.view?.value));
    if (core.controls?.source !== 'kid') {
      const usual =
        KINDS.find((k) => k.movement === movement)?.controls ?? CONTROLS_FOR[movement]?.[0];
      if (usual) core.controls = assumed(usual as ControlScheme);
    }
  }
  if (!core.lose) {
    const dangers = [...(flavor.hazards?.value ?? []), ...(flavor.enemies?.value ?? [])].map(
      (d) => d.name,
    );
    if (dangers.length > 0)
      core.lose = assumed({ type: 'lives' as const, lives: 3, loseLifeOn: dangers.slice(0, 5) });
  }
  if (!core.goal && core.win) core.goal = assumed(plain(core.win.value));
  return { ...draft, core, flavor };
}
