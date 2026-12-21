import type Anthropic from '@anthropic-ai/sdk';
import { describe, expect, it } from 'vitest';
import {
  AnthropicModelClient,
  clientOptionsFromEnv,
  costOf,
  DEFAULT_BASE_URL,
  FakeModelClient,
  ModelRefusalError,
  SpendCapError,
  spendCapFromEnv,
  trackCost,
  withSpendCap,
  type ModelMessage,
} from './model.js';

/** A stand-in for the SDK client: records the request and returns a canned message. */
function stubClient(message: Record<string, unknown>) {
  const calls: Record<string, unknown>[] = [];
  const client = {
    beta: {
      messages: {
        stream(params: Record<string, unknown>) {
          calls.push(params);
          return { finalMessage: () => Promise.resolve(message) };
        },
      },
    },
  } as unknown as Anthropic;
  return { client, calls };
}

const message = (extra: Record<string, unknown> = {}) => ({
  model: 'claude-opus-5-5',
  stop_reason: 'end_turn',
  content: [
    { type: 'thinking', thinking: '...' },
    { type: 'text', text: 'Hello' },
    { type: 'text', text: 'there' },
  ],
  usage: {
    input_tokens: 10,
    output_tokens: 20,
    cache_read_input_tokens: 1000,
    cache_creation_input_tokens: 0,
  },
  ...extra,
});

describe('AnthropicModelClient', () => {
  it('streams with adaptive thinking, a cached system prompt and refusal fallbacks', async () => {
    const { client, calls } = stubClient(message());
    const model = new AnthropicModelClient('claude-opus-5-5', client);
    const response = await model.generate({
      system: 'the manual',
      messages: [{ role: 'user', content: 'build it' }],
    });
    expect(response).toMatchObject({ text: 'Hello\nthere', model: 'claude-opus-5-5' });
    expect(response.usage).toEqual({
      inputTokens: 10,
      outputTokens: 20,
      cacheReadTokens: 1000,
      cacheWriteTokens: 0,
    });
    expect(calls[0]).toMatchObject({
      model: 'claude-opus-5-5',
      thinking: { type: 'adaptive' },
      fallbacks: 'default',
      system: [{ type: 'text', text: 'the manual', cache_control: { type: 'ephemeral' } }],
      messages: [{ role: 'user', content: 'build it' }],
    });
  });

  it('caches the system prompt for an hour and the conversation on its last message', async () => {
    const { client, calls } = stubClient(
      message({
        usage: {
          input_tokens: 10,
          output_tokens: 20,
          cache_read_input_tokens: 0,
          cache_creation_input_tokens: 31_000,
          cache_creation: { ephemeral_5m_input_tokens: 1_000, ephemeral_1h_input_tokens: 30_000 },
        },
      }),
    );
    const response = await new AnthropicModelClient('claude-opus-5-5', client).generate({
      system: 'the manual',
      systemCache: '1h',
      cacheConversation: true,
      messages: [
        { role: 'user', content: 'build it' },
        { role: 'assistant', content: 'here it is' },
        {
          role: 'user',
          content: [
            { type: 'text', text: 'QA saw this:' },
            { type: 'image', mediaType: 'image/png', data: 'iVBORw0KGgo=' },
          ],
        },
      ],
    });
    expect(calls[0]).toMatchObject({
      system: [
        { type: 'text', text: 'the manual', cache_control: { type: 'ephemeral', ttl: '1h' } },
      ],
      messages: [
        { role: 'user', content: 'build it' },
        { role: 'assistant', content: 'here it is' },
        {
          role: 'user',
          content: [
            { type: 'text', text: 'QA saw this:' },
            { type: 'image', cache_control: { type: 'ephemeral' } },
          ],
        },
      ],
    });
    // Only the last block carries a marker: two breakpoints in all, the 1-hour one first.
    const blocks = (calls[0]!.messages as { content: unknown }[]).flatMap((m) =>
      Array.isArray(m.content) ? (m.content as Record<string, unknown>[]) : [],
    );
    expect(blocks.filter((b) => 'cache_control' in b)).toHaveLength(1);
    expect(response.usage).toEqual({
      inputTokens: 10,
      outputTokens: 20,
      cacheReadTokens: 0,
      cacheWriteTokens: 31_000,
      cacheWrite1hTokens: 30_000,
    });
    // 1-hour writes cost 2x input ($8/M on Opus), 5-minute writes 1.25x ($5/M).
    expect(costOf(response.usage, 'claude-opus-5-5')).toBeCloseTo(
      (10 * 4 + 20 * 20 + 1_000 * 5 + 30_000 * 8) / 1e6,
    );
  });

  it('marks a plain-text last message as a cached text block', async () => {
    const { client, calls } = stubClient(message());
    await new AnthropicModelClient(undefined, client).generate({
      system: 's',
      cacheConversation: true,
      messages: [{ role: 'user', content: 'build it' }],
    });
    expect(calls[0]).toMatchObject({
      system: [{ cache_control: { type: 'ephemeral' } }],
      messages: [
        {
          role: 'user',
          content: [{ type: 'text', text: 'build it', cache_control: { type: 'ephemeral' } }],
        },
      ],
    });
    expect((calls[0]!.system as { cache_control: object }[])[0]!.cache_control).not.toHaveProperty(
      'ttl',
    );
  });

  it('sends images as base64 image blocks (vision checks)', async () => {
    const { client, calls } = stubClient(message());
    await new AnthropicModelClient(undefined, client).generate({
      system: 's',
      messages: [
        {
          role: 'user',
          content: [
            { type: 'text', text: 'Checkpoint "start":' },
            { type: 'image', mediaType: 'image/png', data: 'iVBORw0KGgo=' },
          ],
        },
      ],
    });
    expect((calls[0]!.messages as unknown[])[0]).toEqual({
      role: 'user',
      content: [
        { type: 'text', text: 'Checkpoint "start":' },
        {
          type: 'image',
          source: { type: 'base64', media_type: 'image/png', data: 'iVBORw0KGgo=' },
        },
      ],
    });
  });

  it('turns a refusal into an error', async () => {
    const { client } = stubClient(
      message({ stop_reason: 'refusal', stop_details: { category: 'cyber' }, content: [] }),
    );
    await expect(
      new AnthropicModelClient(undefined, client).generate({ system: 's', messages: [] }),
    ).rejects.toBeInstanceOf(ModelRefusalError);
  });
});

describe('FakeModelClient with a cache', () => {
  const system = 'm'.repeat(4000); // 1,000 tokens
  const say = (text: string) => ({ role: 'user' as const, content: text });

  it('caches only the system prompt by default', async () => {
    const model = new FakeModelClient(() => 'ok', { cache: true });
    const one = await model.generate({ system, messages: [say('a'.repeat(400))] });
    const two = await model.generate({ system, messages: [say('b'.repeat(400))] });
    expect(one.usage).toMatchObject({ cacheReadTokens: 0, cacheWriteTokens: 1000 });
    expect(two.usage).toMatchObject({ cacheReadTokens: 1000, cacheWriteTokens: 0 });
    expect(two.usage.inputTokens).toBeGreaterThan(100);
  });

  it('reads earlier turns when the conversation is cached, and reports 1-hour writes', async () => {
    const model = new FakeModelClient(() => 'x'.repeat(4000), { cache: true });
    const messages: ModelMessage[] = [say('spec '.repeat(400))];
    const one = await model.generate({
      system,
      systemCache: '1h',
      messages,
      cacheConversation: true,
    });
    expect(one.usage).toMatchObject({
      inputTokens: 0,
      cacheReadTokens: 0,
      cacheWrite1hTokens: 1000,
    });
    messages.push({ role: 'assistant', content: one.text }, say('fix it'));
    const two = await model.generate({
      system,
      systemCache: '1h',
      messages,
      cacheConversation: true,
    });
    expect(two.usage.cacheReadTokens).toBe(one.usage.cacheWriteTokens);
    expect(two.usage.cacheWrite1hTokens).toBeUndefined();
    expect(two.usage.cacheWriteTokens).toBeGreaterThan(1000); // the game it wrote, and "fix it"
  });
});

describe('trackCost', () => {
  it('adds up usage and cost by the model that answered', async () => {
    const { client } = stubClient(message());
    const tracked = trackCost(new AnthropicModelClient(undefined, client));
    await tracked.generate({ system: 's', messages: [] });
    await tracked.generate({ system: 's', messages: [] });
    expect(tracked.usage.cacheReadTokens).toBe(2000);
    expect(tracked.costUsd).toBeCloseTo(
      2 *
        costOf(
          { inputTokens: 10, outputTokens: 20, cacheReadTokens: 1000, cacheWriteTokens: 0 },
          'claude-opus-5-5',
        ),
    );
  });
});

describe('clientOptionsFromEnv', () => {
  it('leaves the SDK defaults alone without a Sparkplay key', () => {
    expect(clientOptionsFromEnv({ ANTHROPIC_API_KEY: 'sk-a' })).toBeUndefined();
    expect(clientOptionsFromEnv({ SPARKPLAY_ANTHROPIC_API_KEY: '  ' })).toBeUndefined();
  });

  it('uses the Sparkplay key with the public API, ignoring an inherited base URL', () => {
    expect(
      clientOptionsFromEnv({
        SPARKPLAY_ANTHROPIC_API_KEY: ' sk-s ',
        ANTHROPIC_BASE_URL: 'https://host-proxy.example',
      }),
    ).toEqual({ apiKey: 'sk-s', baseURL: DEFAULT_BASE_URL });
  });

  it('honours an explicit Sparkplay base URL', () => {
    expect(
      clientOptionsFromEnv({
        SPARKPLAY_ANTHROPIC_API_KEY: 'sk-s',
        SPARKPLAY_ANTHROPIC_BASE_URL: 'https://gateway.example',
      }),
    ).toEqual({ apiKey: 'sk-s', baseURL: 'https://gateway.example' });
  });
});

describe('the spend cap', () => {
  it('refuses new calls once clients sharing a ledger have spent the cap', async () => {
    const fake = new FakeModelClient(() => 'ok');
    const one = await fake.generate({ system: 's', messages: [] });
    const each = costOf(one.usage, one.model);
    const ledger = { usd: 0 };
    const a = withSpendCap(fake, each * 1.5, ledger);
    const b = withSpendCap(fake, each * 1.5, ledger);
    await a.generate({ system: 's', messages: [] });
    await b.generate({ system: 's', messages: [] });
    await expect(a.generate({ system: 's', messages: [] })).rejects.toThrow(SpendCapError);
    expect(fake.requests).toHaveLength(3);
    expect(ledger.usd).toBeCloseTo(each * 2);
  });

  it('is off when unset and rejects a value that is not an amount', () => {
    expect(spendCapFromEnv({})).toBeUndefined();
    expect(spendCapFromEnv({ SPARKPLAY_SPEND_CAP_USD: '20' })).toBe(20);
    expect(() => spendCapFromEnv({ SPARKPLAY_SPEND_CAP_USD: 'lots' })).toThrow(/amount/);
    expect(() => spendCapFromEnv({ SPARKPLAY_SPEND_CAP_USD: '0' })).toThrow(/amount/);
  });
});
