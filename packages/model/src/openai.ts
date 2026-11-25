/**
 * OpenAI through its REST API (no SDK, so no new dependency): text with the same `ModelClient`
 * interface as Claude (so the builder and benchmarks can compare them), and pictures
 * (`openaiImage`) for picture-first worlds.
 *
 * The key is `OPENAI_API_KEY` (or `SPARKPLAY_OPENAI_API_KEY`), or a network secret on the
 * environment that the proxy adds to requests to api.openai.com (then a placeholder header is
 * sent and replaced). In Node, requests go through the environment's proxy with
 * `NODE_USE_ENV_PROXY=1`.
 *
 * Kids' apps: OpenAI's Services Agreement allows minors with a parent's or guardian's consent.
 * Model names and prices change: check OpenAI's pricing page before relying on them.
 */
import type { ModelClient, ModelMessage, ModelRequest, ModelResponse, Usage } from './model.js';

/** Every name the key may be under. */
export const OPENAI_KEY_NAMES = ['SPARKPLAY_OPENAI_API_KEY', 'OPENAI_API_KEY'] as const;

/** The OpenAI key from the environment, if any. */
export function openaiKeyFromEnv(
  env: Record<string, string | undefined> = process.env,
): string | undefined {
  for (const name of OPENAI_KEY_NAMES) {
    const value = env[name]?.trim();
    if (value) return value;
  }
  return undefined;
}

export const OPENAI_BASE_URL = 'https://api.openai.com/v1';
/** The default text model, the cheap model for safety checks, and the picture model. */
export const OPENAI_TEXT_MODEL = 'gpt-6.2-sol';
export const OPENAI_CHECK_MODEL = 'gpt-6-luna';
export const OPENAI_IMAGE_MODEL = 'gpt-image-2.6-flare';

export type Fetch = (url: string, init: RequestInit) => Promise<Response>;

export interface OpenAIOptions {
  apiKey?: string;
  baseUrl?: string;
  fetch?: Fetch;
  /** Tries per call when the connection drops, the rate limit is hit or the server fails (default 3). */
  attempts?: number;
  /** The first wait before trying again, in ms (default 2000; then 4 times longer each time). */
  retryDelayMs?: number;
}

/** Thrown when OpenAI blocks a request or an answer for safety. */
export class OpenAIBlockedError extends Error {
  constructor(readonly reason: string) {
    super(`OpenAI blocked it (${reason}).`);
    this.name = 'OpenAIBlockedError';
  }
}

interface ChatAnswer {
  model?: string;
  choices?: {
    message?: { content?: string | null; refusal?: string | null };
    finish_reason?: string;
  }[];
  usage?: {
    prompt_tokens?: number;
    completion_tokens?: number;
    prompt_tokens_details?: { cached_tokens?: number; cache_write_tokens?: number };
  };
  error?: { message?: string; code?: string; type?: string };
}

interface ImageAnswer {
  data?: { b64_json?: string }[];
  usage?: { input_tokens?: number; output_tokens?: number };
  output_format?: string;
  error?: { message?: string; code?: string; type?: string };
}

const BLOCKED = new Set(['moderation_blocked', 'content_policy_violation', 'content_filter']);

async function send<T extends { error?: ChatAnswer['error'] }>(
  path: string,
  model: string,
  init: RequestInit,
  options: OpenAIOptions,
): Promise<T> {
  const key = options.apiKey ?? openaiKeyFromEnv() ?? 'proxy-injected';
  const url = `${options.baseUrl ?? OPENAI_BASE_URL}${path}`;
  const request = {
    ...init,
    headers: { authorization: `Bearer ${key}`, ...(init.headers as Record<string, string>) },
  };
  // A dropped connection, rate limit or server error is tried again (like the Anthropic SDK does).
  const attempts = options.attempts ?? 3;
  let response: Response | undefined;
  for (let attempt = 1; ; attempt++) {
    try {
      response = await (options.fetch ?? fetch)(url, request);
      if (response.ok || !(response.status === 429 || response.status >= 500)) break;
      if (attempt >= attempts) break;
    } catch (error) {
      if (attempt >= attempts) throw error;
    }
    await new Promise((r) => setTimeout(r, (options.retryDelayMs ?? 2000) * 4 ** (attempt - 1)));
  }
  const answer = (await response.json().catch(() => ({}))) as T;
  if (!response.ok) {
    const code = answer.error?.code ?? '';
    if (BLOCKED.has(code)) throw new OpenAIBlockedError(code);
    throw new Error(
      `OpenAI ${model}: ${response.status} ${answer.error?.message ?? answer.error?.type ?? ''}`.trim(),
    );
  }
  return answer;
}

function content(c: ModelMessage['content']) {
  if (typeof c === 'string') return c;
  return c.map((b) =>
    b.type === 'text'
      ? { type: 'text', text: b.text }
      : { type: 'image_url', image_url: { url: `data:${b.mediaType};base64,${b.data}` } },
  );
}

function usageOf(u: ChatAnswer['usage'] = {}): Usage {
  const cached = u.prompt_tokens_details?.cached_tokens ?? 0;
  const written = u.prompt_tokens_details?.cache_write_tokens ?? 0;
  return {
    inputTokens: Math.max(0, (u.prompt_tokens ?? 0) - cached - written),
    // Reasoning is billed as output and already counted in completion_tokens.
    outputTokens: u.completion_tokens ?? 0,
    cacheReadTokens: cached,
    cacheWriteTokens: written,
  };
}

/** OpenAI's reasoning effort for each of ours (it has no level above "high" for every model). */
const EFFORT: Record<NonNullable<ModelRequest['effort']>, string> = {
  low: 'low',
  medium: 'medium',
  high: 'high',
  xhigh: 'high',
  max: 'high',
};

/** OpenAI behind the same interface as Claude (system prompt, messages, effort, usage). */
export class OpenAIModelClient implements ModelClient {
  constructor(
    private readonly model: string = OPENAI_TEXT_MODEL,
    private readonly options: OpenAIOptions = {},
  ) {}

  async generate(request: ModelRequest): Promise<ModelResponse> {
    const answer = await send<ChatAnswer>(
      '/chat/completions',
      this.model,
      {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          model: this.model,
          messages: [
            { role: 'developer', content: request.system },
            ...request.messages.map((m) => ({ role: m.role, content: content(m.content) })),
          ],
          max_completion_tokens: request.maxTokens ?? 64_000,
          reasoning_effort: EFFORT[request.effort ?? 'high'],
        }),
      },
      this.options,
    );
    const choice = answer.choices?.[0];
    if (choice?.finish_reason === 'content_filter') throw new OpenAIBlockedError('content_filter');
    return {
      text: choice?.message?.content ?? '',
      model: answer.model ?? this.model,
      usage: usageOf(answer.usage),
      stopReason: choice?.finish_reason ?? null,
    };
  }
}

export interface OpenAIPicture {
  /** PNG, base64. */
  data: string;
  mimeType: string;
  usage: Usage;
}

/**
 * One picture from a prompt, optionally starting from earlier pictures (so a change keeps the
 * rest of the picture). Throws `OpenAIBlockedError` when OpenAI's own filters stop it.
 */
export async function openaiImage(
  prompt: string,
  options: OpenAIOptions & {
    model?: string;
    from?: { data: string; mimeType: string }[];
    quality?: 'low' | 'medium' | 'high';
    /** The picture's shape: square (default), wide (a sky panorama) or tall. */
    size?: '1024x1024' | '1536x1024' | '1024x1536';
  } = {},
): Promise<OpenAIPicture> {
  const model = options.model ?? OPENAI_IMAGE_MODEL;
  const quality = options.quality ?? 'medium';
  const size = options.size ?? '1024x1024';
  const from = options.from ?? [];
  let init: RequestInit;
  if (from.length > 0) {
    const form = new FormData();
    form.set('model', model);
    form.set('prompt', prompt);
    form.set('size', size);
    form.set('quality', quality);
    from.forEach((p, i) =>
      form.append(
        'image[]',
        new Blob([Buffer.from(p.data, 'base64')], { type: p.mimeType }),
        `from-${i}.png`,
      ),
    );
    init = { method: 'POST', body: form };
  } else {
    init = {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ model, prompt, size, quality, n: 1 }),
    };
  }
  const answer = await send<ImageAnswer>(
    from.length > 0 ? '/images/edits' : '/images/generations',
    model,
    init,
    options,
  );
  const data = answer.data?.[0]?.b64_json;
  if (!data) throw new Error(`OpenAI ${model} returned no picture.`);
  return {
    data,
    mimeType: `image/${answer.output_format ?? 'png'}`,
    usage: {
      inputTokens: answer.usage?.input_tokens ?? 0,
      outputTokens: answer.usage?.output_tokens ?? 0,
      cacheReadTokens: 0,
      cacheWriteTokens: 0,
    },
  };
}
