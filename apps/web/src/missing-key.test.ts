import { describe, expect, it } from 'vitest';
import { MISSING_KEY } from './missing-key';

describe('real mode without a key', () => {
  it('says what is wrong and how to fix it', () => {
    const message = MISSING_KEY('SPARKPLAY_BUILDER', 'builds');
    expect(message).toContain('SPARKPLAY_BUILDER=real is set');
    expect(message).toContain('SPARKPLAY_ANTHROPIC_API_KEY');
    expect(message).toContain('apps/web/.env.local');
  });
});
