/**
 * `@sparkplay/pixel/journey`: the journey's plain code, safe to run in the browser (no model
 * client, no files), so the web app works out the next step on the kid's device the moment a card
 * is tapped and saves it in the background (TASKS.md, Speed).
 */
export { JOURNEY, journeyStatus, nextJourneyStep, type JourneyStep } from './journey.js';
export {
  guidedStep,
  MAKE_OWN,
  setPick,
  stepsFor,
  toggle,
  withGuided,
  type GuidedAnswer,
  type GuidedAnswers,
  type GuidedCard,
  type GuidedStepId,
  type GuidedStepView,
} from './guided.js';
export { KID_WORDS_MAX } from './pictures.js';
