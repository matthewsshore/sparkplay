import { describe, expect, it } from 'vitest';
import {
  GEMINI_KEY_NAMES,
  GeminiBlockedError,
  GeminiModelClient,
  geminiImage,
  type Fetch,
} from './gemini.js';
import { AnthropicModelClient, costOf, modelClient } from './model.js';

/** A fake fetch that records requests and answers with `body`. */
function fake(body: unknown, status = 200) {
  const calls: { url: string; init: RequestInit; body: Record<string, unknown> }[] = [];
  const fetch: Fetch = (url, init) => {
    calls.push({ url, init, body: JSON.parse(init.body as string) as Record<string, unknown> });
    return Promise.resolve(new Response(JSON.stringify(body), { status }));
  };
  return { fetch, calls };
}

const answer = (text: string, extra: Record<string, unknown> = {}) => ({
  candidates: [
    { content: { parts: [{ text: 'thinking…', thought: true }, { text }] }, finishReason: 'STOP' },
  ],
  usageMetadata: {
    promptTokenCount: 1200,
    candidatesTokenCount: 300,
    thoughtsTokenCount: 100,
    cachedContentTokenCount: 200,
  },
  ...extra,
});

describe('Gemini', () => {
  it('sends the system prompt, messages, images and effort the way Gemini expects', async () => {
    const { fetch, calls } = fake(answer('hello'));
    const client = new GeminiModelClient('gemini-2.5-flash', { fetch, apiKey: 'k' });
    const response = await client.generate({
      system: 'You build games.',
      messages: [
        {
          role: 'user',
          content: [
            { type: 'text', text: 'look' },
            { type: 'image', mediaType: 'image/png', data: 'AAA' },
          ],
        },
        { role: 'assistant', content: 'ok' },
      ],
      maxTokens: 1000,
      effort: 'low',
    });
    const call = calls[0]!;
    expect(call.url).toBe(
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent',
    );
    expect((call.init.headers as Record<string, string>)['x-goog-api-key']).toBe('k');
    expect(call.body).toMatchObject({
      systemInstruction: { parts: [{ text: 'You build games.' }] },
      contents: [
        {
          role: 'user',
          parts: [{ text: 'look' }, { inlineData: { mimeType: 'image/png', data: 'AAA' } }],
        },
        { role: 'model', parts: [{ text: 'ok' }] },
      ],
      generationConfig: { maxOutputTokens: 1000, thinkingConfig: { thinkingBudget: 512 } },
    });
    // Thoughts are left out of the text but billed as output; cached tokens are cache reads.
    expect(response.text).toBe('hello');
    expect(response.usage).toEqual({
      inputTokens: 1000,
      outputTokens: 400,
      cacheReadTokens: 200,
      cacheWriteTokens: 0,
    });
  });

  it('sends a placeholder key for the proxy to replace when none is set', async () => {
    const { fetch, calls } = fake(answer('hi'));
    // Every name the key may be under (the environment may set any of them).
    const saved = GEMINI_KEY_NAMES.map((name) => [name, process.env[name]] as const);
    for (const [name] of saved) delete process.env[name];
    try {
      await new GeminiModelClient(undefined, { fetch }).generate({
        system: 's',
        messages: [{ role: 'user', content: 'x' }],
      });
    } finally {
      for (const [name, value] of saved) if (value !== undefined) process.env[name] = value;
    }
    expect((calls[0]!.init.headers as Record<string, string>)['x-goog-api-key']).toBe(
      'proxy-injected',
    );
  });

  it('says plainly when Gemini blocks something or the call fails', async () => {
    const blocked = fake({ promptFeedback: { blockReason: 'SAFETY' } });
    await expect(
      new GeminiModelClient('m', { fetch: blocked.fetch }).generate({
        system: 's',
        messages: [{ role: 'user', content: 'x' }],
      }),
    ).rejects.toBeInstanceOf(GeminiBlockedError);
    const unsafe = fake({ candidates: [{ finishReason: 'IMAGE_SAFETY' }] });
    await expect(geminiImage('a castle', { fetch: unsafe.fetch })).rejects.toThrow('IMAGE_SAFETY');
    const bad = fake({ error: { message: 'API key not valid.' } }, 400);
    await expect(
      new GeminiModelClient('m', { fetch: bad.fetch }).generate({
        system: 's',
        messages: [{ role: 'user', content: 'x' }],
      }),
    ).rejects.toThrow('400 API key not valid.');
  });

  it('draws a picture, starting from earlier ones when asked', async () => {
    const { fetch, calls } = fake({
      candidates: [
        {
          content: { parts: [{ inlineData: { mimeType: 'image/png', data: 'PNG' } }] },
          finishReason: 'STOP',
        },
      ],
      usageMetadata: { promptTokenCount: 50, candidatesTokenCount: 1290 },
    });
    const picture = await geminiImage('a reef', {
      fetch,
      from: [{ data: 'OLD', mimeType: 'image/png' }],
    });
    expect(picture).toMatchObject({ data: 'PNG', mimeType: 'image/png' });
    expect(calls[0]!.url).toContain('gemini-2.5-flash-image:generateContent');
    expect(calls[0]!.body).toMatchObject({
      contents: [{ parts: [{ inlineData: { data: 'OLD' } }, { text: 'a reef' }] }],
      generationConfig: { responseModalities: ['IMAGE'] },
    });
    // About four cents a picture.
    expect(costOf(picture.usage, 'gemini-2.5-flash-image')).toBeCloseTo(0.039, 2);
  });

  it('picks Gemini for gemini-* model names and Claude otherwise', () => {
    expect(modelClient('gemini-2.5-pro')).toBeInstanceOf(GeminiModelClient);
    expect(modelClient('claude-sonnet-5-5')).toBeInstanceOf(AnthropicModelClient);
    expect(
      costOf(
        { inputTokens: 1e6, outputTokens: 1e6, cacheReadTokens: 0, cacheWriteTokens: 0 },
        'gemini-2.5-flash',
      ),
    ).toBeCloseTo(2.8);
  });
});

describe('the Gemini key', () => {
  it('is read from any of the names it may be saved under', async () => {
    const { geminiKeyFromEnv } = await import('./gemini.js');
    expect(geminiKeyFromEnv({ gemini_api_key: ' a ' })).toBe('a');
    expect(geminiKeyFromEnv({ GEMINI_API_KEY: 'b', gemini_api_key: 'a' })).toBe('b');
    expect(geminiKeyFromEnv({ SPARKPLAY_GEMINI_API_KEY: 'c', GEMINI_API_KEY: 'b' })).toBe('c');
    expect(geminiKeyFromEnv({})).toBeUndefined();
  });
});
