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

/** Message content in the Messages API's shape; `cache` marks its last block as a cache breakpoint. */
function apiContent(
  content: ModelMessage['content'],
  cache?: Anthropic.Beta.BetaCacheControlEphemeral,
): string | Anthropic.Beta.BetaContentBlockParam[] {
  if (typeof content === 'string')
    return cache ? [{ type: 'text', text: content, cache_control: cache }] : content;
  return content.map((b, i) => {
    const marker = cache && i === content.length - 1 ? { cache_control: cache } : {};
    return b.type === 'text'
      ? { type: 'text' as const, text: b.text, ...marker }
      : {
          type: 'image' as const,
          source: { type: 'base64' as const, media_type: b.mediaType, data: b.data },
          ...marker,
        };
  });
}

/** How long a cached prefix lives without a read: 5 minutes (writes cost 1.25x input) or 1 hour (2x). */
export type CacheTtl = '5m' | '1h';

/** The cache breakpoint for a TTL (5 minutes is the API's default, so it is left unsaid). */
function cacheControl(ttl: CacheTtl = '5m'): Anthropic.Beta.BetaCacheControlEphemeral {
  return ttl === '1h' ? { type: 'ephemeral', ttl: '1h' } : { type: 'ephemeral' };
}

export interface ModelRequest {
  /** Stable instructions (the agent manual). Cached across calls. */
  system: string;
  /**
   * How long the system prompt stays cached (default 5 minutes). Use `'1h'` for a long prompt
   * shared by calls that are often more than 5 minutes apart, like the builder's agent manual:
   * the write costs 2x input instead of 1.25x, but builds an hour apart still read it.
   */
  systemCache?: CacheTtl;
  messages: ModelMessage[];
  /**
   * Cache the conversation too: a 5-minute breakpoint on the last message, for loops that send
   * the same conversation back with more turns (fix rounds, QA fixes, edits). The next call then
   * reads every earlier turn at the cache price. Leave it off for one-off calls: the write would
   * cost 1.25x on turns nobody reads again.
   */
  cacheConversation?: boolean;
  maxTokens?: number;
  effort?: 'low' | 'medium' | 'high' | 'xhigh' | 'max';
}

export interface Usage {
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
  /** Of `cacheWriteTokens`, those written with the 1-hour TTL (priced at `cacheWrite1h`). */
  cacheWrite1hTokens?: number;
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

/**
 * US dollars per million tokens: input, output, cache read, cache write (5-minute TTL) and,
 * where the model has one, the 1-hour cache write (2x input; else priced as `cacheWrite`).
 */
export const PRICES: Readonly<
  Record<
    string,
    { input: number; output: number; cacheRead: number; cacheWrite: number; cacheWrite1h?: number }
  >
> = {
  'claude-opus-5-5': { input: 4, output: 20, cacheRead: 0.2, cacheWrite: 5, cacheWrite1h: 8 },
  'claude-sonnet-5-5': { input: 2, output: 10, cacheRead: 0.1, cacheWrite: 2.5, cacheWrite1h: 4 },
  'claude-haiku-5-5': {
    input: 0.1,
    output: 0.5,
    cacheRead: 0.01,
    cacheWrite: 0.125,
    cacheWrite1h: 0.2,
  },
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
  const oneHour = Math.min(usage.cacheWrite1hTokens ?? 0, usage.cacheWriteTokens);
  return (
    (usage.inputTokens * p.input +
      usage.outputTokens * p.output +
      usage.cacheReadTokens * p.cacheRead +
      (usage.cacheWriteTokens - oneHour) * p.cacheWrite +
      oneHour * (p.cacheWrite1h ?? p.cacheWrite)) /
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
  const oneHour = (a.cacheWrite1hTokens ?? 0) + (b.cacheWrite1hTokens ?? 0);
  return {
    inputTokens: a.inputTokens + b.inputTokens,
    outputTokens: a.outputTokens + b.outputTokens,
    cacheReadTokens: a.cacheReadTokens + b.cacheReadTokens,
    cacheWriteTokens: a.cacheWriteTokens + b.cacheWriteTokens,
    ...(oneHour > 0 && { cacheWrite1hTokens: oneHour }),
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
 * prompt caching (the system prompt always, for 5 minutes or an hour; the conversation when the
 * request asks), and server-side refusal fallbacks. The 1-hour breakpoint, when there is one, is
 * the system prompt, so it always comes before the 5-minute one (the API's rule).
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
      system: [
        { type: 'text', text: request.system, cache_control: cacheControl(request.systemCache) },
      ],
      messages: request.messages.map((m, i) => ({
        role: m.role,
        content: apiContent(
          m.content,
          request.cacheConversation && i === request.messages.length - 1
            ? cacheControl('5m')
            : undefined,
        ),
      })),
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
        ...(message.usage.cache_creation?.ephemeral_1h_input_tokens && {
          cacheWrite1hTokens: message.usage.cache_creation.ephemeral_1h_input_tokens,
        }),
      },
    };
  }
}

/**
 * A scripted model for tests: answers from a function of the request. Every call reports 1,000
 * input tokens, unless `cache` is on: then it counts tokens (4 characters each) and caches like
 * the API, so tests can see what the cache markers save. A breakpoint (the system prompt always,
 * the last message with `cacheConversation`) writes the prefix up to it; a later call reads the
 * longest prefix an earlier call wrote, up to its own last breakpoint.
 */
export class FakeModelClient implements ModelClient {
  readonly requests: ModelRequest[] = [];
  private readonly written = new Set<string>();

  constructor(
    private readonly answer: (request: ModelRequest, call: number) => string,
    private readonly options: { cache?: boolean } = {},
  ) {}

  generate(request: ModelRequest): Promise<ModelResponse> {
    this.requests.push(structuredClone(request));
    const text = this.answer(request, this.requests.length - 1);
    return Promise.resolve({
      text,
      model: 'fake',
      stopReason: 'end_turn',
      usage: {
        ...(this.options.cache
          ? this.cacheUsage(request)
          : { inputTokens: 1000, cacheReadTokens: 0, cacheWriteTokens: 0 }),
        outputTokens: Math.ceil(text.length / 4),
      },
    });
  }

  private cacheUsage(request: ModelRequest): Omit<Usage, 'outputTokens'> {
    const parts = [request.system, ...request.messages.map((m) => JSON.stringify(m))];
    const tokens = parts.map((p) => Math.ceil(p.length / 4));
    const upTo = (end: number) => tokens.slice(0, end + 1).reduce((a, b) => a + b, 0);
    const key = (end: number) => JSON.stringify(parts.slice(0, end + 1));
    const breakpoints = request.cacheConversation && parts.length > 1 ? [0, parts.length - 1] : [0];
    const last = breakpoints.at(-1)!;
    let read = -1;
    for (let i = last; i >= 0; i--) {
      if (this.written.has(key(i))) {
        read = i;
        break;
      }
    }
    const readTokens = read >= 0 ? upTo(read) : 0;
    const writeTokens = upTo(last) - readTokens;
    // The system prompt's share of the write takes its TTL; the rest is 5 minutes.
    const systemWrite = read < 0 ? tokens[0]! : 0;
    for (const b of breakpoints) this.written.add(key(b));
    return {
      inputTokens: upTo(parts.length - 1) - upTo(last),
      cacheReadTokens: readTokens,
      cacheWriteTokens: writeTokens,
      ...(request.systemCache === '1h' && systemWrite > 0 && { cacheWrite1hTokens: systemWrite }),
    };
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

/** The environment variable that caps what one process may spend on model calls, in US dollars. */
export const SPEND_CAP_ENV = 'SPARKPLAY_SPEND_CAP_USD';

/** Thrown instead of making a call once the spend cap is reached. */
export class SpendCapError extends Error {
  constructor(spentUsd: number, capUsd: number) {
    super(`Spend cap reached: $${spentUsd.toFixed(2)} of $${capUsd.toFixed(2)} spent.`);
    this.name = 'SpendCapError';
  }
}

/** The spend cap from the environment, if set; a value that isn't a positive amount throws. */
export function spendCapFromEnv(
  env: Record<string, string | undefined> = process.env,
): number | undefined {
  const value = env[SPEND_CAP_ENV]?.trim();
  if (!value) return undefined;
  const cap = Number(value);
  if (!Number.isFinite(cap) || cap <= 0)
    throw new Error(`${SPEND_CAP_ENV}: "${value}" isn't an amount like 20.`);
  return cap;
}

/**
 * Refuses new calls once `ledger` reaches the cap. Clients that share a ledger share the cap. A
 * call's cost is known only when it ends, so calls already running can go a little over.
 */
export function withSpendCap(
  model: ModelClient,
  capUsd: number,
  ledger: { usd: number },
): ModelClient {
  return {
    async generate(request) {
      if (ledger.usd >= capUsd) throw new SpendCapError(ledger.usd, capUsd);
      const response = await model.generate(request);
      ledger.usd += costOf(response.usage, response.model);
      return response;
    },
  };
}

/** What this process has spent through capped clients. */
const processLedger = { usd: 0 };

/**
 * The client for a model name: OpenAI for `gpt-*`, else Claude (the default). With
 * `SPARKPLAY_SPEND_CAP_USD` set, all the process's clients share that cap.
 */
export function modelClient(name?: string): ModelClient {
  const client = name?.startsWith('gpt-')
    ? new OpenAIModelClient(name)
    : new AnthropicModelClient(name);
  const cap = spendCapFromEnv();
  return cap === undefined ? client : withSpendCap(client, cap, processLedger);
}
