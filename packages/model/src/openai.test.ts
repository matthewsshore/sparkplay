import { describe, expect, it } from 'vitest';
import {
  OPENAI_KEY_NAMES,
  OpenAIBlockedError,
  OpenAIModelClient,
  openaiImage,
  openaiKeyFromEnv,
  type Fetch,
} from './openai.js';
import { AnthropicModelClient, costOf, modelClient } from './model.js';

/** A fake fetch that records requests and answers with `body`. */
function fake(body: unknown, status = 200) {
  const calls: { url: string; init: RequestInit }[] = [];
  const fetch: Fetch = (url, init) => {
    calls.push({ url, init });
    return Promise.resolve(new Response(JSON.stringify(body), { status }));
  };
  return { fetch, calls };
}
const bodyOf = (init: RequestInit) => JSON.parse(init.body as string) as Record<string, unknown>;

const answer = (text: string, finish = 'stop') => ({
  model: 'gpt-6.2-sol',
  choices: [{ message: { content: text }, finish_reason: finish }],
  usage: {
    prompt_tokens: 1200,
    completion_tokens: 400,
    prompt_tokens_details: { cached_tokens: 200, cache_write_tokens: 100 },
  },
});

describe('OpenAI', () => {
  it('sends the system prompt, messages, images and effort the way OpenAI expects', async () => {
    const { fetch, calls } = fake(answer('hello'));
    const client = new OpenAIModelClient('gpt-6.2-sol', { fetch, apiKey: 'k' });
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
      effort: 'xhigh',
    });
    const call = calls[0]!;
    expect(call.url).toBe('https://api.openai.com/v1/chat/completions');
    expect((call.init.headers as Record<string, string>).authorization).toBe('Bearer k');
    expect(bodyOf(call.init)).toEqual({
      model: 'gpt-6.2-sol',
      messages: [
        { role: 'developer', content: 'You build games.' },
        {
          role: 'user',
          content: [
            { type: 'text', text: 'look' },
            { type: 'image_url', image_url: { url: 'data:image/png;base64,AAA' } },
          ],
        },
        { role: 'assistant', content: 'ok' },
      ],
      max_completion_tokens: 1000,
      reasoning_effort: 'high',
    });
    // Cached and newly cached tokens are billed apart from plain input.
    expect(response.text).toBe('hello');
    expect(response.usage).toEqual({
      inputTokens: 900,
      outputTokens: 400,
      cacheReadTokens: 200,
      cacheWriteTokens: 100,
    });
  });

  it('sends a placeholder key for the proxy to replace when none is set', async () => {
    const { fetch, calls } = fake(answer('hi'));
    const saved = OPENAI_KEY_NAMES.map((name) => [name, process.env[name]] as const);
    for (const [name] of saved) delete process.env[name];
    try {
      await new OpenAIModelClient(undefined, { fetch }).generate({
        system: 's',
        messages: [{ role: 'user', content: 'x' }],
      });
    } finally {
      for (const [name, value] of saved) if (value !== undefined) process.env[name] = value;
    }
    expect((calls[0]!.init.headers as Record<string, string>).authorization).toBe(
      'Bearer proxy-injected',
    );
  });

  it('says plainly when OpenAI blocks something or the call fails', async () => {
    const filtered = fake(answer('', 'content_filter'));
    await expect(
      new OpenAIModelClient('m', { fetch: filtered.fetch }).generate({
        system: 's',
        messages: [{ role: 'user', content: 'x' }],
      }),
    ).rejects.toBeInstanceOf(OpenAIBlockedError);
    const unsafe = fake({ error: { code: 'moderation_blocked', message: 'no' } }, 400);
    await expect(openaiImage('a castle', { fetch: unsafe.fetch })).rejects.toBeInstanceOf(
      OpenAIBlockedError,
    );
    const bad = fake({ error: { message: 'Incorrect API key provided.' } }, 401);
    await expect(
      new OpenAIModelClient('m', { fetch: bad.fetch }).generate({
        system: 's',
        messages: [{ role: 'user', content: 'x' }],
      }),
    ).rejects.toThrow('401 Incorrect API key provided.');
  });

  it('tries again when the connection drops or the server fails, but not on other errors', async () => {
    let calls = 0;
    const flaky: Fetch = () => {
      calls++;
      if (calls === 1) return Promise.reject(new TypeError('fetch failed'));
      if (calls === 2) return Promise.resolve(new Response('{}', { status: 503 }));
      return Promise.resolve(new Response(JSON.stringify(answer('back')), { status: 200 }));
    };
    const client = new OpenAIModelClient('m', { fetch: flaky, retryDelayMs: 0 });
    const request = { system: 's', messages: [{ role: 'user' as const, content: 'x' }] };
    expect((await client.generate(request)).text).toBe('back');
    expect(calls).toBe(3);

    const down: Fetch = () => Promise.reject(new TypeError('fetch failed'));
    await expect(
      new OpenAIModelClient('m', { fetch: down, retryDelayMs: 0, attempts: 2 }).generate(request),
    ).rejects.toThrow('fetch failed');

    let bad = 0;
    const refused: Fetch = () => {
      bad++;
      return Promise.resolve(
        new Response(JSON.stringify({ error: { message: 'no' } }), { status: 400 }),
      );
    };
    await expect(
      new OpenAIModelClient('m', { fetch: refused, retryDelayMs: 0 }).generate(request),
    ).rejects.toThrow('400 no');
    expect(bad).toBe(1);
  });

  it('draws a picture, and edits an earlier one when asked', async () => {
    const reply = {
      data: [{ b64_json: 'PNG' }],
      output_format: 'png',
      usage: { input_tokens: 15, output_tokens: 1449 },
    };
    const first = fake(reply);
    const picture = await openaiImage('a reef', { fetch: first.fetch });
    expect(picture).toMatchObject({ data: 'PNG', mimeType: 'image/png' });
    expect(first.calls[0]!.url).toBe('https://api.openai.com/v1/images/generations');
    expect(bodyOf(first.calls[0]!.init)).toMatchObject({
      model: 'gpt-image-2.6-flare',
      prompt: 'a reef',
      quality: 'medium',
    });
    // About four cents a picture.
    expect(costOf(picture.usage, 'gpt-image-2.6-flare')).toBeCloseTo(0.044, 2);

    const edit = fake(reply);
    await openaiImage('make it night', {
      fetch: edit.fetch,
      from: [{ data: Buffer.from('old').toString('base64'), mimeType: 'image/png' }],
    });
    expect(edit.calls[0]!.url).toBe('https://api.openai.com/v1/images/edits');
    const form = edit.calls[0]!.init.body as FormData;
    expect(form.get('prompt')).toBe('make it night');
    expect(form.getAll('image[]')).toHaveLength(1);
  });

  it('picks OpenAI for gpt-* model names and Claude otherwise', () => {
    expect(modelClient('gpt-6.1-terra')).toBeInstanceOf(OpenAIModelClient);
    expect(modelClient('claude-sonnet-5-5')).toBeInstanceOf(AnthropicModelClient);
    expect(
      costOf(
        { inputTokens: 1e6, outputTokens: 1e6, cacheReadTokens: 0, cacheWriteTokens: 0 },
        'gpt-6.2-sol',
      ),
    ).toBeCloseTo(12);
  });
});

describe('the OpenAI key', () => {
  it('is read from any of the names it may be saved under', () => {
    expect(openaiKeyFromEnv({ OPENAI_API_KEY: ' b ' })).toBe('b');
    expect(openaiKeyFromEnv({ SPARKPLAY_OPENAI_API_KEY: 'c', OPENAI_API_KEY: 'b' })).toBe('c');
    expect(openaiKeyFromEnv({})).toBeUndefined();
  });
});
