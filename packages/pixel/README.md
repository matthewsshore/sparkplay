# @sparkplay/pixel

Pixel is the game designer kids talk to. It keeps a living Game Spec while it chats, knows when
it has enough to build, and keeps kids safe.

```ts
import { pixelTurn, startConversation } from '@sparkplay/pixel';

let state = startConversation(7); // the kid's age sets Pixel's tone
const turn = await pixelTurn(state, 'a dragon that flys and gets stars', model);
state = turn.state; // plain JSON: store it between turns
turn.reply; // what Pixel says
turn.readiness; // { ready, missing (as questions), contradictions, unbuildable }
turn.assumptions; // what Pixel filled in, for "here's what I'll make"
turn.spec; // the complete Game Spec, once ready
```

Each turn:

1. **Personal information** (emails, phone numbers, web and street addresses, schools, full
   names) is removed from the kid's message before the model, the transcript or the spec sees it,
   and logged as a safety event.
2. The model answers with a reply, a **JSON Patch** to the spec draft, a safety action and any
   ideas that can't be built yet. The patch is applied and validated; problems (including
   personal information in the spec) go back for one fix round. If it still fails, the spec stays
   as it was and the conversation goes on.
3. The **readiness check** runs (`checkReadiness`, deterministic): core fields filled, no
   contradictions (a win target that isn't in the game, nothing that costs a life, a survive game
   you can't lose), and buildable (controls that fit the movement, no unresolved unsupported
   ideas). Missing fields come back as questions Pixel can ask.

**Tone** adapts to age: 5-7 (one question at a time, with choices; may be read aloud), 8-10, and
11-12 (a cool older friend, never babyish).

**Safety**: redirect, don't refuse; a firm, friendly no for clearly inappropriate requests; no
real people, personal information or franchise characters; when unsure, flag. Every redirect,
refusal, flag and removal is in `state.safetyEvents` for review.

The model is passed in (any client with `generate`, like the coder agent's), so Pixel has no
model SDK dependency.

## Guided cards

Kids make most of a game by tapping picture cards (`guided.ts`): kind of game, hero, place, goal
(with how many), friends and dangers, and how it's seen (asked only when more than one camera
fits). Ages 5-7 answer the first four; the rest are picked for them, gently. Every step also takes
"something else" in the kid's own words and "Surprise me".

```ts
import { guidedDraft, guidedStep, stepsFor, surprise, toggle } from '@sparkplay/pixel';

stepsFor(age, answers); // the steps this kid answers
guidedStep('hero', age, answers); // question, cards that fit the answers so far, how many to pick
answers = toggle(answers, 'extras', 'bees'); // tap or untap a card
answers = { ...answers, place: surprise('place', age, answers, Math.random) };
const { draft, needsPixel } = guidedDraft(answers, age); // the plan, in plain code
```

Taps fill the plan without a model, so a kid who only taps costs nothing. Words fill plain fields
(the hero, the place); steps that need a structured value from words (how the hero moves, how you
win) come back in `needsPixel`, to send through Pixel's turn and its safety checks. The cards come
from what builds well today (heroes with library models, places with a backdrop or theme); a test
checks every model card against the library, and another that every all-surprise game is ready.

## Simulator

`pnpm pixel:sim [--only id,id] [--turns 8]` turns every benchmark idea into a kid persona: a model
role-plays the kid (at their age, typos and all) and talks to Pixel until Pixel is ready or the turn
limit. It reports how many buildable ideas reached a valid spec, the mean number of kid messages
to get there, and redirect accuracy. Results go to `benchmark/PIXEL-RESULTS.md` and
`benchmark/results/pixel-<date>.json` (full transcripts). Needs `SPARKPLAY_ANTHROPIC_API_KEY` (or `ANTHROPIC_API_KEY`).
