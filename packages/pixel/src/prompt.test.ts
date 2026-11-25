import { describe, expect, it } from 'vitest';
import { pixelTurn, startConversation, type TextModel } from './pixel.js';
import {
  CAPABILITIES,
  checkPixelPrompt,
  DEFAULT_PIXEL_PROMPT,
  renderPixelPrompt,
  SAFETY,
  systemPrompt,
  type PixelPrompt,
} from './prompt.js';

const custom: PixelPrompt = {
  template:
    'You are Pixel v2. {{tone}}\n{{capabilities}}\n{{safety}}\nAnswer with one ```json block.',
  tone: { little: 'Tiny words.', middle: 'Middle words.', older: 'Big words.' },
  safety: 'Be kind.',
};

describe('Pixel prompt as data', () => {
  it('the default renders the prompt in code, with tone by age and generated capabilities', () => {
    expect(systemPrompt(6)).toBe(renderPixelPrompt(DEFAULT_PIXEL_PROMPT, 6));
    expect(systemPrompt(6)).toContain('The kid is 5-7');
    expect(systemPrompt(12)).toContain('The kid is 11-12');
    // The talk-first journey: fill in the kid's idea, ask only the next missing thing, and the
    // hero and world are always picked from a picture.
    expect(systemPrompt(8)).toContain('ask only that, in one short question');
    expect(systemPrompt(8)).toContain('always picked from a picture');
    expect(systemPrompt(9)).toContain(CAPABILITIES);
    expect(systemPrompt(9)).toContain(SAFETY);
    expect(systemPrompt(9)).not.toMatch(/\{\{\w+\}\}/);
  });

  it('renders a custom prompt', () => {
    expect(renderPixelPrompt(custom, 5)).toContain('You are Pixel v2. Tiny words.');
    expect(renderPixelPrompt(custom, 11)).toContain('Big words.');
    expect(renderPixelPrompt(custom, 8)).toContain('Be kind.');
  });

  it('pixelTurn uses the prompt it is given', async () => {
    const systems: string[] = [];
    const model: TextModel = {
      generate(request) {
        systems.push(request.system);
        return Promise.resolve({ text: '```json\n{"reply":"Hi!","patch":[]}\n```' });
      },
    };
    await pixelTurn(startConversation(8), 'hello', model, { prompt: custom });
    await pixelTurn(startConversation(8), 'hello', model);
    expect(systems[0]).toContain('You are Pixel v2. Middle words.');
    expect(systems[1]).toBe(systemPrompt(8));
  });

  it('checks a prompt for errors and warnings', () => {
    expect(checkPixelPrompt(DEFAULT_PIXEL_PROMPT)).toEqual({ errors: [], warnings: [] });
    expect(checkPixelPrompt(custom).errors).toEqual([]);
    const broken = checkPixelPrompt({
      template: ' ',
      tone: { little: '', middle: 'x', older: 'y' },
      safety: '',
    });
    expect(broken.errors).toEqual(['The template is empty.', 'The tone for little kids is empty.']);
    const weak = checkPixelPrompt({ ...custom, template: 'You are Pixel.' });
    expect(weak.warnings.join(' ')).toMatch(/tone.*capabilities.*safety.*json/s);
    expect(checkPixelPrompt({ ...custom, template: 'x'.repeat(40_000) }).errors[0]).toMatch(
      /too long/,
    );
  });
});

describe('building', () => {
  it('sends kids to the Build button instead of saying Pixel is building', () => {
    const prompt = renderPixelPrompt(DEFAULT_PIXEL_PROMPT, 9);
    expect(prompt).toContain('"Build sneak peek" button');
    expect(prompt).toContain("never say you're building it");
  });
});
