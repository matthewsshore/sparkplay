import { describe, expect, it } from 'vitest';
import {
  buildPlan,
  KEYS_TEMPLATE,
  missingKeys,
  parseKeys,
  REQUIRED_KEYS,
  testEnvironment,
} from './lib/kid-test.ts';

describe('pnpm kid-test', () => {
  it('reads the keys file, skipping comments, blanks and quotes', () => {
    const keys = parseKeys(
      '# a comment\n\nSPARKPLAY_ANTHROPIC_API_KEY=sk-a\nexport OPENAI_API_KEY="sk-b"\r\nLUDO_API_KEY=\n# SPARKPLAY_CHARACTERS=tripo\n',
    );
    expect(keys).toEqual({ SPARKPLAY_ANTHROPIC_API_KEY: 'sk-a', OPENAI_API_KEY: 'sk-b' });
    expect(missingKeys(keys)).toEqual(['LUDO_API_KEY']);
  });

  it('starts with an empty keys file that asks for every key', () => {
    expect(missingKeys(parseKeys(KEYS_TEMPLATE))).toEqual(REQUIRED_KEYS);
  });

  it('runs everything real, and the file may change a setting', () => {
    const env = testEnvironment(
      { LUDO_API_KEY: 'k', SPARKPLAY_CHARACTERS: 'tripo' },
      { PATH: '/bin' },
    );
    expect(env).toMatchObject({
      PATH: '/bin',
      SPARKPLAY_KID_TEST: '1',
      SPARKPLAY_BUILDER: 'real',
      SPARKPLAY_PIXEL: 'real',
      SPARKPLAY_PICTURES: 'openai',
      SPARKPLAY_CHARACTERS: 'tripo',
      LUDO_API_KEY: 'k',
    });
  });

  it('builds unless --quick, and --quick still builds an app that was never built', () => {
    expect(buildPlan(false, 5, 1)).toEqual({ install: true, build: true });
    expect(buildPlan(true, 5, 1)).toEqual({ install: false, build: false });
    expect(buildPlan(true, undefined, 1)).toMatchObject({ install: false, build: true });
    const stale = buildPlan(true, 1, 5);
    expect(stale.build).toBe(false);
    expect(stale.note).toMatch(/older/);
  });
});
