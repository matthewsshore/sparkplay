/**
 * The model behind the agents. `AnthropicModelClient` calls Claude through the official SDK;
 * tests use `FakeModelClient`. Every call reports token usage so the build loop can log cost.
 */
import Anthropic from '@anthropic-ai/sdk';

/** A piece of a message: text, or a PNG or JPEG image (base64) for vision checks. */
export type ContentBlock =
  | { type: 'text'; text: string }
  | { type: 'image'; mediaType: 'image/png' | 'image/jpeg'; data: string };

export interface ModelMessage {
  role: 'user' | 'assistant';
  content: string | ContentBlock[];
}

/** Message content in the Messages API's shape. */
function apiContent(
  content: ModelMessage['content'],
): string | Anthropic.Beta.BetaContentBlockParam[] {
  if (typeof content === 'string') return content;
  return content.map((b) =>
    b.type === 'text'
      ? { type: 'text' as const, text: b.text }
      : {
          type: 'image' as const,
          source: { type: 'base64' as const, media_type: b.mediaType, data: b.data },
        },
  );
}

export interface ModelRequest {
  /** Stable instructions (the agent manual). Cached across calls. */
  system: string;
  messages: ModelMessage[];
  maxTokens?: number;
  effort?: 'low' | 'medium' | 'high' | 'xhigh' | 'max';
}

export interface Usage {
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
}

export interface ModelResponse {
  text: string;
  model: string;
  usage: Usage;
  stopReason: string | null;
}

export interface ModelClient {
  generate(request: ModelRequest): Promise<ModelResponse>;
}

/** The default model (the current Opus). */
export const DEFAULT_MODEL = 'claude-opus-5-5';

/** US dollars per million tokens: input, output, cache read, cache write (5-minute TTL). */
export const PRICES: Readonly<
  Record<string, { input: number; output: number; cacheRead: number; cacheWrite: number }>
> = {
  'claude-opus-5-5': { input: 4, output: 20, cacheRead: 0.2, cacheWrite: 5 },
  'claude-sonnet-5-5': { input: 2, output: 10, cacheRead: 0.1, cacheWrite: 2.5 },
  'claude-haiku-5-5': { input: 0.1, output: 0.5, cacheRead: 0.01, cacheWrite: 0.125 },
  // OpenAI (standard, short context; 30-minute cache writes), from OpenAI's pricing page 2026-11-23.
  'gpt-6.2-sol': { input: 2, output: 10, cacheRead: 0.1, cacheWrite: 2.5 },
  'gpt-6.1-terra': { input: 1, output: 5, cacheRead: 0.05, cacheWrite: 1.25 },
  'gpt-6-luna': { input: 0.1, output: 0.5, cacheRead: 0.01, cacheWrite: 0.125 },
  // Pictures: about 1,450 output tokens at medium quality, so about $0.04 a picture.
  'gpt-image-2.6-flare': { input: 8, output: 30, cacheRead: 2, cacheWrite: 0 },
};

/** Cost of one call in US dollars (unknown models cost as Opus, to stay on the safe side). */
export function costOf(usage: Usage, model: string): number {
  const p = PRICES[model] ?? PRICES[DEFAULT_MODEL]!;
  return (
    (usage.inputTokens * p.input +
      usage.outputTokens * p.output +
      usage.cacheReadTokens * p.cacheRead +
      usage.cacheWriteTokens * p.cacheWrite) /
    1_000_000
  );
}

/** Wraps a model client to add up the usage and cost of its calls. */
export function trackCost(model: ModelClient): ModelClient & { usage: Usage; costUsd: number } {
  const tracked = {
    usage: emptyUsage(),
    costUsd: 0,
    async generate(request: Parameters<ModelClient['generate']>[0]) {
      const response = await model.generate(request);
      tracked.usage = addUsage(tracked.usage, response.usage);
      tracked.costUsd += costOf(response.usage, response.model);
      return response;
    },
  };
  return tracked;
}

export const emptyUsage = (): Usage => ({
  inputTokens: 0,
  outputTokens: 0,
  cacheReadTokens: 0,
  cacheWriteTokens: 0,
});

export function addUsage(a: Usage, b: Usage): Usage {
  return {
    inputTokens: a.inputTokens + b.inputTokens,
    outputTokens: a.outputTokens + b.outputTokens,
    cacheReadTokens: a.cacheReadTokens + b.cacheReadTokens,
    cacheWriteTokens: a.cacheWriteTokens + b.cacheWriteTokens,
  };
}

/** Thrown when the model declines (after the server-side fallback also declined). */
export class ModelRefusalError extends Error {
  constructor(readonly category: string | null) {
    super(`The model declined the request${category ? ` (${category})` : ''}.`);
    this.name = 'ModelRefusalError';
  }
}

/** Our own variable names. Some hosts (e.g. Claude Code cloud sessions) drop `ANTHROPIC_*`. */
export const SPARKPLAY_KEY_ENV = 'SPARKPLAY_ANTHROPIC_API_KEY';
export const SPARKPLAY_BASE_URL_ENV = 'SPARKPLAY_ANTHROPIC_BASE_URL';
export const DEFAULT_BASE_URL = 'https://api.anthropic.com';

/** The hint the CLIs print when no credentials work. */
export const NO_CREDENTIALS_MESSAGE = `No Claude credentials: set ${SPARKPLAY_KEY_ENV} or ANTHROPIC_API_KEY (or run \`ant auth login\`).`;

/**
 * SDK client options from the environment. `SPARKPLAY_ANTHROPIC_API_KEY` wins; it is sent to
 * `SPARKPLAY_ANTHROPIC_BASE_URL` or the public API, never to an inherited `ANTHROPIC_BASE_URL`
 * (a host may point that at its own endpoint). Without it, the SDK's defaults apply.
 */
export function clientOptionsFromEnv(
  env: Record<string, string | undefined> = process.env,
): { apiKey: string; baseURL: string } | undefined {
  const apiKey = env[SPARKPLAY_KEY_ENV]?.trim();
  if (!apiKey) return undefined;
  return { apiKey, baseURL: env[SPARKPLAY_BASE_URL_ENV]?.trim() || DEFAULT_BASE_URL };
}

/**
 * Calls Claude. Credentials come from the environment (SPARKPLAY_ANTHROPIC_API_KEY,
 * ANTHROPIC_API_KEY or an `ant auth` profile); nothing is ever hard-coded. Uses streaming (long outputs), adaptive thinking,
 * prompt caching on the system prompt, and server-side refusal fallbacks.
 */
export class AnthropicModelClient implements ModelClient {
  private readonly client: Anthropic;

  constructor(
    private readonly model: string = DEFAULT_MODEL,
    client?: Anthropic,
  ) {
    this.client = client ?? new Anthropic(clientOptionsFromEnv());
  }

  async generate(request: ModelRequest): Promise<ModelResponse> {
    const stream = this.client.beta.messages.stream({
      model: this.model,
      max_tokens: request.maxTokens ?? 64_000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      thinking: { type: 'adaptive' },
      output_config: { effort: request.effort ?? 'high' },
      system: [{ type: 'text', text: request.system, cache_control: { type: 'ephemeral' } }],
      messages: request.messages.map((m) => ({ role: m.role, content: apiContent(m.content) })),
    });
    const message = await stream.finalMessage();
    if (message.stop_reason === 'refusal') {
      throw new ModelRefusalError(message.stop_details?.category ?? null);
    }
    const text = message.content
      .filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === 'text')
      .map((b) => b.text)
      .join('\n');
    return {
      text,
      model: message.model,
      stopReason: message.stop_reason,
      usage: {
        inputTokens: message.usage.input_tokens,
        outputTokens: message.usage.output_tokens,
        cacheReadTokens: message.usage.cache_read_input_tokens ?? 0,
        cacheWriteTokens: message.usage.cache_creation_input_tokens ?? 0,
      },
    };
  }
}

/** A scripted model for tests: answers from a function of the request. */
export class FakeModelClient implements ModelClient {
  readonly requests: ModelRequest[] = [];

  constructor(private readonly answer: (request: ModelRequest, call: number) => string) {}

  generate(request: ModelRequest): Promise<ModelResponse> {
    this.requests.push(structuredClone(request));
    const text = this.answer(request, this.requests.length - 1);
    return Promise.resolve({
      text,
      model: 'fake',
      stopReason: 'end_turn',
      usage: {
        inputTokens: 1000,
        outputTokens: Math.ceil(text.length / 4),
        cacheReadTokens: 0,
        cacheWriteTokens: 0,
      },
    });
  }
}

export {
  OPENAI_BASE_URL,
  OPENAI_CHECK_MODEL,
  OPENAI_IMAGE_MODEL,
  OPENAI_KEY_NAMES,
  openaiKeyFromEnv,
  OPENAI_TEXT_MODEL,
  OpenAIBlockedError,
  OpenAIModelClient,
  openaiImage,
  type OpenAIPicture,
} from './openai.js';
import { OpenAIModelClient } from './openai.js';

/** The client for a model name: OpenAI for `gpt-*`, else Claude (the default). */
export function modelClient(name?: string): ModelClient {
  return name?.startsWith('gpt-') ? new OpenAIModelClient(name) : new AnthropicModelClient(name);
}
