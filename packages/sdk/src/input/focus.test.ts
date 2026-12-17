import { describe, expect, it } from 'vitest';
import { focusOnStart, mayFocusWithoutTap } from './focus.js';

const policy = (known: boolean, allowed: boolean) => {
  const asked: string[] = [];
  return {
    asked,
    doc: {
      featurePolicy: {
        features: () => (known ? ['autoplay', 'focus-without-user-activation'] : ['autoplay']),
        allowsFeature: (f: string) => {
          asked.push(f);
          return allowed;
        },
      },
    },
  };
};

describe('taking the keyboard on start', () => {
  it('focuses where the browser has no such policy (older Chromium, Safari, Firefox)', () => {
    expect(mayFocusWithoutTap(undefined)).toBe(true);
    expect(mayFocusWithoutTap({})).toBe(true);
    const old = policy(false, false);
    expect(mayFocusWithoutTap(old.doc)).toBe(true);
    // Asking about an unknown feature logs a warning, so it isn't asked.
    expect(old.asked).toEqual([]);
  });

  it("doesn't focus in a frame that may not take focus without a tap (Chromium 158+)", () => {
    let focused = 0;
    focusOnStart({ focus: () => focused++ }, policy(true, false).doc);
    expect(focused).toBe(0);
  });

  it('focuses where the policy allows it (a top-level page)', () => {
    let focused = 0;
    focusOnStart({ focus: () => focused++ }, policy(true, true).doc);
    expect(focused).toBe(1);
  });
});
