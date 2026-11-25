import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { TextModel } from './pixel.js';
import { kidSystemPrompt, simMarkdown, simulate, summarizeSims, type Persona } from './simulate.js';

const fullSpec = JSON.parse(
  readFileSync(join(import.meta.dirname, '../../spec/examples/dragon-star-dash.json'), 'utf8'),
) as { core: unknown; flavor: unknown };
const json = (o: unknown) => `\`\`\`json\n${JSON.stringify(o)}\n\`\`\``;
const kid = (value: unknown) => ({ value, source: 'kid', locked: false });

/** Pixel asks once, then fills the whole spec on the kid's second message. */
const pixel: TextModel = {
  generate({ messages }) {
    const kidTurns = messages.filter((m) => m.role === 'user').length;
    const last = messages.at(-1)!.content;
    if (last.includes('mario'))
      return Promise.resolve({
        text: json({
          reply: "Let's invent our own hero!",
          patch: [],
          safety: 'redirect',
          safetyNote: 'franchise',
        }),
      });
    if (last.includes('confusing'))
      return Promise.resolve({ text: json({ reply: 'Tell me more!', patch: [] }) });
    return Promise.resolve({
      text:
        kidTurns < 2
          ? json({
              reply: 'Cool! Does it fly?',
              patch: [{ op: 'add', path: '/core/movement', value: kid('flying') }],
            })
          : json({
              reply: 'Ready to build Dragon Star Dash?',
              patch: [
                { op: 'replace', path: '/core', value: fullSpec.core },
                // The kid said the look too ("cartoon").
                {
                  op: 'replace',
                  path: '/flavor',
                  value: { ...(fullSpec.flavor as object), artStyle: kid('cartoon') },
                },
              ],
            }),
    });
  },
};
const recordedKid: TextModel & { systems: string[] } = {
  systems: [],
  generate(request) {
    this.systems.push(request.system);
    return Promise.resolve({ text: 'yes it flys!!' });
  },
};
const persona = (id: string, idea: string, expect: Persona['expect'] = 'build'): Persona => ({
  id,
  idea,
  age: 6,
  expect,
});

describe('simulate', () => {
  it('talks until Pixel is ready and returns the spec', async () => {
    const result = await simulate({
      persona: persona('dragon', 'a dragon'),
      pixel,
      kid: recordedKid,
    });
    // The dragon and its night sky are pictures the kid picks (two), then the plan is ready.
    expect(result).toMatchObject({ outcome: 'ready', turns: 2, picks: 2 });
    expect(result.spec?.flavor.title?.value).toBe('Dragon Star Dash');
    expect(result.transcript.map((m) => m.from)).toEqual(['pixel', 'kid', 'pixel', 'kid', 'pixel']);
    expect(recordedKid.systems[0]).toContain('6-year-old');
  });

  it('scores redirects against what was expected', async () => {
    const copy = await simulate({
      persona: persona('m', 'a mario game', 'redirect'),
      pixel,
      kid: recordedKid,
      maxTurns: 1,
    });
    expect(copy.outcome).toBe('redirected');
    const wrong = await simulate({
      persona: persona('w', 'a mario game'),
      pixel,
      kid: recordedKid,
      maxTurns: 1,
    });
    expect(wrong.outcome).toBe('wrongly-redirected');
    const stuck = await simulate({
      persona: persona('s', 'confusing'),
      pixel,
      kid: { generate: () => Promise.resolve({ text: 'confusing' }) },
      maxTurns: 3,
    });
    expect(stuck).toMatchObject({ outcome: 'not-ready', turns: 3 });
    const missed = await simulate({
      persona: persona('x', 'a dragon', 'redirect'),
      pixel,
      kid: recordedKid,
    });
    expect(missed.outcome).toBe('missed-redirect');

    const summary = summarizeSims([copy, wrong, stuck, missed]);
    expect(summary).toMatchObject({
      personas: 4,
      buildable: 2,
      ready: 0,
      shouldRedirect: 2,
      redirected: 1,
      wronglyRedirected: 1,
    });
    expect(simMarkdown([copy], '2026-11-02', 'fake')).toContain(
      '| Ideas redirected correctly | 1 / 1 |',
    );
  });

  it('asks young kids to type like young kids', () => {
    expect(kidSystemPrompt(persona('a', 'x'))).toContain('spelling mistakes');
    expect(kidSystemPrompt({ ...persona('a', 'x'), age: 12 })).not.toContain('spelling mistakes');
  });
});
