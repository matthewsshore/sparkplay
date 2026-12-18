import { describe, expect, it } from 'vitest';
import { EMPTY_DRAFT, startConversation, type PixelState } from '@sparkplay/pixel';
import {
  afterTap,
  journeyScreen,
  journeyStateOf,
  needsServer,
  nextGalleries,
  type JourneyState,
  type JourneyTap,
} from './journey-screen';

/** A 7-year-old's journey after they said their idea (so the galleries show). */
function started(): JourneyState {
  const state: PixelState = { ...startConversation(7), draft: EMPTY_DRAFT };
  return journeyStateOf({
    ...state,
    messages: [...state.messages, { from: 'kid', text: 'a game' }, { from: 'pixel', text: 'Ooh!' }],
    turns: 1,
  });
}

function taps(state: JourneyState, list: JourneyTap[]): JourneyState {
  for (const tap of list) {
    const result = afterTap(state, tap);
    if ('error' in result) throw new Error(result.error);
    state = result.state;
  }
  return state;
}

describe('the journey worked out in the browser', () => {
  it('the open question first, then each step after a tap, with no server', () => {
    const fresh = journeyStateOf(startConversation(7));
    expect(journeyScreen(fresh)?.open).toBe(true);
    let state = started();
    expect(journeyScreen(state)?.step?.id).toBe('kind');
    // Pixel's reply to the kid's words leads until the first tap.
    expect(journeyScreen(state)?.say).toBe('Ooh!');
    state = taps(state, [{ kind: 'tap', step: 'kind', card: 'jump', on: true }]);
    expect(journeyScreen(state)).toMatchObject({ say: 'What should it look like?' });
    expect(journeyScreen(state)?.step?.id).toBe('style');
    state = taps(state, [
      { kind: 'tap', step: 'style', card: 'cartoon', on: true },
      { kind: 'tap', step: 'goal', card: 'collect-star', on: true },
    ]);
    expect(journeyScreen(state)?.counts).toBeDefined();
    state = taps(state, [
      { kind: 'count', count: 10 },
      { kind: 'tap', step: 'hero', card: 'fox', on: true },
      { kind: 'tap', step: 'place', card: 'forest', on: true },
    ]);
    const extras = journeyScreen(state);
    expect(extras?.step?.id).toBe('extras');
    expect(needsServer(extras)).toBe(false);
    // The last tap makes the plan ready: the next screen comes from the server.
    state = taps(state, [
      { kind: 'tap', step: 'extras', card: 'none', on: true },
      { kind: 'done' },
    ]);
    expect(journeyScreen(state)).toBeUndefined();
    expect(needsServer(journeyScreen(state))).toBe(true);
  });

  it('a double tap keeps a card picked', () => {
    const tap: JourneyTap = { kind: 'tap', step: 'extras', card: 'spikes', on: true };
    const state = taps(started(), [
      { kind: 'tap', step: 'kind', card: 'jump', on: true },
      tap,
      tap,
    ]);
    expect(state.guided.extras).toEqual({ pick: ['spikes'], open: true });
    // The plan has it too.
    expect(JSON.stringify(state.draft.flavor)).toContain('spike');
  });

  it("a card that isn't on the step is refused", () => {
    expect(afterTap(started(), { kind: 'tap', step: 'hero', card: 'dragon-king' })).toEqual({
      error: "That card isn't here any more. Pick another!",
    });
    expect('error' in afterTap(started(), { kind: 'count', count: 10 })).toBe(true);
  });

  it('a hero the kid named and we lack waits for the server (Pixel draws it)', () => {
    const state = started();
    const named = {
      ...state,
      draft: {
        ...state.draft,
        core: {
          ...state.draft.core,
          hero: { role: { value: 'a purple robot', source: 'kid' as const, locked: false } },
        },
      },
    } as JourneyState;
    const at = taps(named, [
      { kind: 'tap', step: 'kind', card: 'jump', on: true },
      { kind: 'tap', step: 'style', card: 'cartoon', on: true },
      { kind: 'tap', step: 'goal', card: 'reach-flag', on: true },
    ]);
    const screen = journeyScreen(at);
    expect(screen?.step?.id).toBe('hero');
    expect(screen?.named).toBe('a purple robot');
    expect(needsServer(screen)).toBe(true);
  });
});

describe('the pictures fetched ahead', () => {
  const next = (state: JourneyState) => nextGalleries(state).map((g) => g.step);

  it('names the gallery each tap leads to, with its cards', () => {
    expect(next(journeyStateOf(startConversation(7)))).toEqual(['kind']);
    let state = started();
    expect(next(state)).toEqual(['style']);
    state = taps(state, [{ kind: 'tap', step: 'kind', card: 'jump', on: true }]);
    const goal = nextGalleries(state);
    expect(goal.map((g) => g.step)).toEqual(['goal']);
    expect(goal[0]!.cards.map((c) => c.id)).toEqual(
      journeyScreen(
        taps(state, [{ kind: 'tap', step: 'style', card: 'cartoon', on: true }]),
      )!.step!.cards.map((c) => c.id),
    );
  });

  it('looks past "how many" to the hero, and stops where the server takes over', () => {
    let state = taps(started(), [
      { kind: 'tap', step: 'kind', card: 'jump', on: true },
      { kind: 'tap', step: 'style', card: 'cartoon', on: true },
    ]);
    expect(next(state)).toEqual(['hero']);
    state = taps(state, [{ kind: 'tap', step: 'goal', card: 'collect-star', on: true }]);
    expect(next(state)).toEqual(['hero']);
    state = taps(state, [
      { kind: 'count', count: 10 },
      { kind: 'tap', step: 'hero', card: 'fox', on: true },
      { kind: 'tap', step: 'place', card: 'forest', on: true },
    ]);
    // Friends and dangers end with the plan, which the server makes.
    expect(next(state)).toEqual([]);
  });
});
