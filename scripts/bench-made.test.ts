import { describe, expect, it } from 'vitest';
import { ludoBalance, openaiAnswers } from './lib/bench-made.ts';

const answer = (status: number, body: unknown) => () =>
  Promise.resolve(new Response(JSON.stringify(body), { status }));

describe('the free key checks before pnpm bench:made spends', () => {
  it("reads Ludo's credits, or nothing when the key is refused", async () => {
    expect(await ludoBalance('key', answer(200, { credits: { available: 321.5 } }))).toBe(321.5);
    expect(await ludoBalance('key', answer(401, { message: 'no' }))).toBeUndefined();
    expect(await ludoBalance('key', answer(200, {}))).toBeUndefined();
    expect(await ludoBalance('key', () => Promise.reject(new Error('offline')))).toBeUndefined();
  });

  it('asks OpenAI whether it takes the key', async () => {
    expect(await openaiAnswers('key', answer(200, { data: [] }))).toBe(true);
    expect(await openaiAnswers('key', answer(401, {}))).toBe(false);
    expect(await openaiAnswers('key', () => Promise.reject(new Error('offline')))).toBe(false);
  });
});
