/**
 * Google's Gemini through its REST API (no SDK, so no new dependency): text with the same
 * `ModelClient` interface as Claude (so the builder and benchmarks can compare them), and
 * pictures (`geminiImage`) for picture-first worlds.
 *
 * The key is `GEMINI_API_KEY` (or `gemini_api_key`, `SPARKPLAY_GEMINI_API_KEY`), or a network secret on the environment that the proxy adds to
 * requests to generativelanguage.googleapis.com (then a placeholder header is sent and replaced).
 * In Node, requests go through the environment's proxy with `NODE_USE_ENV_PROXY=1`.
 *
 * Model names and prices change: check Google's current list before relying on them.
 */
import type { ModelClient, ModelMessage, ModelRequest, ModelResponse, Usage } from './model.js';

export const GEMINI_KEY_ENV = 'GEMINI_API_KEY';
/** Every name the key may be under (environment settings keep the case they were typed in). */
export const GEMINI_KEY_NAMES = [
  'SPARKPLAY_GEMINI_API_KEY',
  GEMINI_KEY_ENV,
  'gemini_api_key',
] as const;

/** The Gemini key from the environment, if any. */
export function geminiKeyFromEnv(
  env: Record<string, string | undefined> = process.env,
): string | undefined {
  for (const name of GEMINI_KEY_NAMES) {
    const value = env[name]?.trim();
    if (value) return value;
  }
  return undefined;
}
export const GEMINI_BASE_URL = 'https://generativelanguage.googleapis.com/v1beta';
/** The default text model (fast and cheap) and the picture model. */
// gemini-2.5-flash and -pro are closed to new API keys (404 since late 2026).
export const GEMINI_TEXT_MODEL = 'gemini-3.8-flash';
export const GEMINI_IMAGE_MODEL = 'gemini-2.5-flash-image';

export type Fetch = (url: string, init: RequestInit) => Promise<Response>;

export interface GeminiOptions {
  apiKey?: string;
  baseUrl?: string;
  fetch?: Fetch;
}

/** Thrown when Gemini blocks a request or an answer for safety. */
export class GeminiBlockedError extends Error {
  constructor(readonly reason: string) {
    super(`Gemini blocked it (${reason}).`);
    this.name = 'GeminiBlockedError';
  }
}

interface GeminiPart {
  text?: string;
  inlineData?: { mimeType: string; data: string };
  thought?: boolean;
}

interface GeminiAnswer {
  candidates?: { content?: { parts?: GeminiPart[] }; finishReason?: string }[];
  promptFeedback?: { blockReason?: string };
  usageMetadata?: {
    promptTokenCount?: number;
    candidatesTokenCount?: number;
    thoughtsTokenCount?: number;
    cachedContentTokenCount?: number;
  };
  modelVersion?: string;
  error?: { message?: string; status?: string };
}

function parts(content: ModelMessage['content']): GeminiPart[] {
  if (typeof content === 'string') return [{ text: content }];
  return content.map((b) =>
    b.type === 'text' ? { text: b.text } : { inlineData: { mimeType: b.mediaType, data: b.data } },
  );
}

const BLOCKED = new Set(['SAFETY', 'PROHIBITED_CONTENT', 'BLOCKLIST', 'SPII', 'IMAGE_SAFETY']);

async function call(model: string, body: unknown, options: GeminiOptions): Promise<GeminiAnswer> {
  const key = options.apiKey ?? geminiKeyFromEnv() ?? 'proxy-injected';
  const response = await (options.fetch ?? fetch)(
    `${options.baseUrl ?? GEMINI_BASE_URL}/models/${model}:generateContent`,
    {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify(body),
    },
  );
  const answer = (await response.json().catch(() => ({}))) as GeminiAnswer;
  if (!response.ok)
    throw new Error(
      `Gemini ${model}: ${response.status} ${answer.error?.message ?? answer.error?.status ?? ''}`.trim(),
    );
  const blocked = answer.promptFeedback?.blockReason;
  if (blocked) throw new GeminiBlockedError(blocked);
  const finish = answer.candidates?.[0]?.finishReason;
  if (finish && BLOCKED.has(finish)) throw new GeminiBlockedError(finish);
  return answer;
}

function usageOf(answer: GeminiAnswer): Usage {
  const u = answer.usageMetadata ?? {};
  const cached = u.cachedContentTokenCount ?? 0;
  return {
    inputTokens: (u.promptTokenCount ?? 0) - cached,
    // Thinking is billed as output.
    outputTokens: (u.candidatesTokenCount ?? 0) + (u.thoughtsTokenCount ?? 0),
    cacheReadTokens: cached,
    cacheWriteTokens: 0,
  };
}

/** How much Gemini thinks for each effort (tokens). */
const THINKING: Record<NonNullable<ModelRequest['effort']>, number> = {
  low: 512,
  medium: 2048,
  high: 8192,
  xhigh: 16384,
  max: 24576,
};

/** Gemini behind the same interface as Claude (system prompt, messages, effort, usage). */
export class GeminiModelClient implements ModelClient {
  constructor(
    private readonly model: string = GEMINI_TEXT_MODEL,
    private readonly options: GeminiOptions = {},
  ) {}

  async generate(request: ModelRequest): Promise<ModelResponse> {
    const answer = await call(
      this.model,
      {
        systemInstruction: { parts: [{ text: request.system }] },
        contents: request.messages.map((m) => ({
          role: m.role === 'assistant' ? 'model' : 'user',
          parts: parts(m.content),
        })),
        generationConfig: {
          maxOutputTokens: request.maxTokens ?? 64_000,
          thinkingConfig: { thinkingBudget: THINKING[request.effort ?? 'high'] },
        },
      },
      this.options,
    );
    const candidate = answer.candidates?.[0];
    return {
      text: (candidate?.content?.parts ?? [])
        .filter((p) => p.text !== undefined && !p.thought)
        .map((p) => p.text)
        .join(''),
      model: this.model,
      usage: usageOf(answer),
      stopReason: candidate?.finishReason ?? null,
    };
  }
}

export interface GeminiPicture {
  /** PNG (or the format Gemini returns), base64. */
  data: string;
  mimeType: string;
  usage: Usage;
}

/**
 * One picture from a prompt, optionally starting from earlier pictures (so a change keeps the
 * rest of the picture). Throws `GeminiBlockedError` when Gemini's own filters stop it.
 */
export async function geminiImage(
  prompt: string,
  options: GeminiOptions & { model?: string; from?: { data: string; mimeType: string }[] } = {},
): Promise<GeminiPicture> {
  const model = options.model ?? GEMINI_IMAGE_MODEL;
  const answer = await call(
    model,
    {
      contents: [
        {
          role: 'user',
          parts: [...(options.from ?? []).map((p) => ({ inlineData: p })), { text: prompt }],
        },
      ],
      generationConfig: { responseModalities: ['IMAGE'] },
    },
    options,
  );
  const image = answer.candidates?.[0]?.content?.parts?.find((p) => p.inlineData)?.inlineData;
  if (!image) throw new Error(`Gemini ${model} returned no picture.`);
  return { data: image.data, mimeType: image.mimeType, usage: usageOf(answer) };
}
