import { describe, expect, it } from 'vitest';
import { isWinMet, loseReason, type SceneProgress } from './rules.js';

const progress = (p: Partial<SceneProgress> = {}): SceneProgress => ({
  sceneSteps: 0,
  score: 0,
  collected: {},
  defeated: {},
  goalReached: false,
  ...p,
});

describe('isWinMet', () => {
  it('collect counts copies of that entity in this scene', () => {
    const win = { type: 'collect', entity: 'star', count: 3 } as const;
    expect(isWinMet(win, progress({ collected: { star: 2, gem: 9 } }))).toBe(false);
    expect(isWinMet(win, progress({ collected: { star: 3 } }))).toBe(true);
  });

  it('defeat, reach-goal, survive and score', () => {
    expect(
      isWinMet({ type: 'defeat', entity: 'bug', count: 1 }, progress({ defeated: { bug: 1 } })),
    ).toBe(true);
    expect(isWinMet({ type: 'reach-goal', entity: 'flag' }, progress())).toBe(false);
    expect(isWinMet({ type: 'reach-goal', entity: 'flag' }, progress({ goalReached: true }))).toBe(
      true,
    );
    expect(isWinMet({ type: 'survive', seconds: 10 }, progress({ sceneSteps: 599 }))).toBe(false);
    expect(isWinMet({ type: 'survive', seconds: 10 }, progress({ sceneSteps: 600 }))).toBe(true);
    expect(isWinMet({ type: 'score', points: 50 }, progress({ score: 50 }))).toBe(true);
  });

  it('just-play is never met: the scene goes on', () => {
    const played = progress({ sceneSteps: 60 * 60 * 60, score: 99_999, goalReached: true });
    expect(isWinMet({ type: 'just-play' }, played)).toBe(false);
  });
});

describe('loseReason', () => {
  const win = { type: 'score', points: 10 } as const;

  it('loses when lives run out or time is up', () => {
    expect(loseReason({ win, lives: 3 }, progress(), 0)).toBe('out-of-lives');
    expect(loseReason({ win, timeLimit: 5 }, progress({ sceneSteps: 300 }), null)).toBe('time-up');
    expect(loseReason({ win, timeLimit: 5 }, progress({ sceneSteps: 299 }), null)).toBeNull();
    expect(loseReason({ win }, progress({ sceneSteps: 1e6 }), null)).toBeNull();
  });
});
