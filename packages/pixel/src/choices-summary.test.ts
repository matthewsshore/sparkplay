import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { GameSpecDraft } from '@sparkplay/spec';
import { pixelTurn, startConversation, type TextModel } from './pixel.js';
import { counted, planSummary } from './readiness.js';

const answer = (o: unknown) => `\`\`\`json\n${JSON.stringify(o)}\n\`\`\``;
const model = (text: string): TextModel => ({ generate: () => Promise.resolve({ text }) });
const kid = <T>(value: T) => ({ value, source: 'kid' as const, locked: false });
const assumed = <T>(value: T) => ({ value, source: 'assumed' as const, locked: false });

describe('tap-to-answer choices', () => {
  it('the greeting offers choices to younger kids only', () => {
    expect(startConversation(6).messages[0]!.choices).toEqual(['A cat', 'A bunny', 'A penguin']);
    expect(startConversation(9).messages[0]!.choices).toHaveLength(3);
    expect(startConversation(12).messages[0]!.choices).toBeUndefined();
  });

  it("keeps Pixel's short choices, at most 3, without personal information", async () => {
    const result = await pixelTurn(
      startConversation(8),
      'a dragon',
      model(
        answer({
          reply: 'How do you win?',
          patch: [],
          choices: [
            'Collect 50 stars',
            '  Reach the moon ',
            'email me at kid@example.com',
            'x'.repeat(41),
            7,
            'Beat the boss',
            'One too many',
          ],
        }),
      ),
    );
    expect(result.choices).toEqual(['Collect 50 stars', 'Reach the moon', 'Beat the boss']);
    expect(result.state.messages.at(-1)).toMatchObject({ from: 'pixel', choices: result.choices });
  });

  it('no choices when Pixel asks none, or the turn failed', async () => {
    const none = await pixelTurn(
      startConversation(8),
      'hi',
      model(answer({ reply: 'Hi!', patch: [] })),
    );
    expect(none.choices).toEqual([]);
    expect(none.state.messages.at(-1)!.choices).toBeUndefined();
    const failed = await pixelTurn(startConversation(8), 'hi', model('not json'));
    expect(failed.choices).toEqual([]);
  });
});

describe('plan summary', () => {
  it('lists the seven must-haves, filled or missing', () => {
    const draft: GameSpecDraft = {
      specVersion: 1,
      core: {
        hero: { role: kid('a dragon that flies around collecting stars') },
        goal: kid('collect stars'),
        movement: kid('flying' as const),
        controls: assumed('tap' as const),
        lose: kid({ type: 'lives' as const, lives: 3, loseLifeOn: ['storm cloud'] }),
      },
      flavor: { music: kid('spooky'), difficulty: assumed('easy' as const) },
      notes: [kid('rainbow sneezes')],
    };
    const s = planSummary(draft);
    expect(s.mustHaves).toEqual([
      { label: 'Hero', value: 'dragon that flies around co…' },
      { label: 'Goal', value: 'collect stars' },
      { label: 'Place' },
      { label: 'View' },
      { label: 'Controls', value: 'tap to fly' },
      { label: 'Danger', value: 'storm cloud' },
      { label: 'How you win' },
    ]);
    expect(s.filled).toBe(4);
    expect(s.kidIdeas).toEqual([
      'You play as a dragon that flies around collecting stars',
      'Collect stars',
      'Storm cloud cost you a life',
      'Music: spooky',
    ]);
    expect(s.pixelFilled).toEqual(['Controls: tap', 'Difficulty: easy']);
    expect(s.extras).toEqual(['rainbow sneezes']);
  });

  it('a complete example spec has all seven', () => {
    const spec = JSON.parse(
      readFileSync(join(import.meta.dirname, '../../spec/examples/dragon-star-dash.json'), 'utf8'),
    ) as GameSpecDraft;
    const s = planSummary(spec);
    expect(s.filled).toBe(7);
    expect(s.mustHaves.find((m) => m.label === 'Hero')?.value).toBe('Ember');
    expect(s.mustHaves.find((m) => m.label === 'How you win')?.value).toBe('collect 50 stars');
  });
});

describe('counted', () => {
  it('uses simple plurals', () => {
    expect(counted(1, 'star')).toBe('star');
    expect(counted(50, 'star')).toBe('stars');
    expect(counted(3, 'berry')).toBe('berries');
    expect(counted(2, 'box')).toBe('boxes');
    expect(counted(4, 'nuts')).toBe('nuts');
  });

  it('the ready card names a 3D or flat look Pixel picked', async () => {
    const { assumptions } = await import('./readiness.js');
    const spec = {
      specVersion: 1,
      core: {},
      flavor: { view: { value: '3d', source: 'assumed', locked: false } },
      notes: [],
    } as unknown as Parameters<typeof assumptions>[0];
    expect(assumptions(spec)).toContain('Look: 3D');
  });
});
