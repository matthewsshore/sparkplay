import { describe, expect, it } from 'vitest';
import {
  GameSpecSchema,
  LoseConditionSchema,
  validateGameSpec,
  WinConditionSchema,
} from '@sparkplay/spec';
import {
  DEFAULT_PIXEL_PROMPT,
  FORMAT_EXAMPLE,
  renderPixelPrompt,
  SPEC_FORMAT,
  type PixelPrompt,
} from './prompt.js';

describe('the plan format in the prompt', () => {
  it('its complete example is a valid Game Spec', () => {
    const result = validateGameSpec(FORMAT_EXAMPLE);
    expect(result.ok ? [] : result.errors).toEqual([]);
    expect(GameSpecSchema.safeParse(FORMAT_EXAMPLE).success).toBe(true);
  });

  it('lists every kind of win and lose the schema accepts', () => {
    for (const option of WinConditionSchema.options)
      expect(SPEC_FORMAT).toContain(`"type": "${option.shape.type.value}"`);
    for (const option of LoseConditionSchema.options)
      expect(SPEC_FORMAT).toContain(`"type": "${option.shape.type.value}"`);
  });

  it('includes the 2D or 3D look, defaulting to 3D unless the kid wants flat', () => {
    expect(SPEC_FORMAT).toContain('flavor.view: one of 2d, 3d');
    expect(FORMAT_EXAMPLE.flavor.view.value).toBe('3d');
    // The kid is never asked flat or 3D: the app sets it (3D).
    expect(DEFAULT_PIXEL_PROMPT.template).toMatch(/Never ask where the game is seen from/);
  });

  it('every prompt gets it exactly once, saved versions without {{format}} included', () => {
    const rendered = renderPixelPrompt(DEFAULT_PIXEL_PROMPT, 9);
    expect(rendered.split("The game plan's exact format").length - 1).toBe(1);
    expect(rendered).not.toContain('{{format}}');
    const old: PixelPrompt = { ...DEFAULT_PIXEL_PROMPT, template: 'You are Pixel. {{tone}}' };
    expect(renderPixelPrompt(old, 9).endsWith(SPEC_FORMAT)).toBe(true);
  });
});
