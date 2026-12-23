import { describe, expect, it } from 'vitest';
import { cachingMarkdown } from './lib/caching.ts';

describe('cachingMarkdown', () => {
  it('has a row per build and the total cost', () => {
    const usage = { inputTokens: 1200, outputTokens: 10, cacheReadTokens: 0, cacheWriteTokens: 50 };
    const text = cachingMarkdown(
      [
        {
          id: 'before',
          commit: 'aaa',
          result: { ok: true, attempts: [{}], totals: { costUsd: 0.5, usage } },
        },
        {
          id: 'after-1',
          commit: 'bbb',
          result: {
            ok: false,
            attempts: [{}, {}],
            totals: { costUsd: 0.25, usage: { ...usage, cacheWrite1hTokens: 40 } },
          },
        },
      ],
      '2026-12-21',
    );
    expect(text).toContain('| before | aaa | yes | 1 | 1,200 | 0 | 50 | 0 | 10 | $0.500 |');
    expect(text).toContain('| after-1 | bbb | no | 2 | 1,200 | 0 | 50 | 40 | 10 | $0.250 |');
    expect(text).toContain('Total: $0.75.');
  });
});
