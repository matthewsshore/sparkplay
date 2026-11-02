import type Anthropic from '@anthropic-ai/sdk';
import { describe, expect, it } from 'vitest';
import { AnthropicModelClient, costOf, ModelRefusalError, trackCost } from './model.js';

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
