/** Free checks of the keys `pnpm bench:made` needs, before it spends anything. */

type Fetch = (url: string, init?: RequestInit) => Promise<Response>;

/** Ludo's credits left, or undefined when it refuses the key or doesn't answer. */
export async function ludoBalance(
  key: string | undefined,
  fetchFn: Fetch = fetch,
): Promise<number | undefined> {
  const response = await fetchFn('https://api.ludo.ai/api/assets/account', {
    headers: { authorization: `ApiKey ${key ?? 'proxy-injected'}` },
  }).catch(() => undefined);
  if (!response?.ok) return undefined;
  const account = (await response.json().catch(() => ({}))) as {
    credits?: { available?: number };
  };
  return account.credits?.available;
}

/** Whether OpenAI takes the key (listing its models is free). */
export async function openaiAnswers(
  key: string | undefined,
  fetchFn: Fetch = fetch,
): Promise<boolean> {
  const response = await fetchFn('https://api.openai.com/v1/models', {
    headers: { authorization: `Bearer ${key ?? 'proxy-injected'}` },
  }).catch(() => undefined);
  return response?.ok ?? false;
}
