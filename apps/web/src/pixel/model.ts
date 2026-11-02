/**
 * Pixel's model in the app: the scripted dev model by default; Claude only when asked for
 * (`SPARKPLAY_PIXEL=real`) and a key is set, like the builder.
 */
import type { EditClassifier, TextModel } from '@sparkplay/pixel';
import { singleton } from '@/singleton';
import { devEditClassifier } from './dev-classifier';
import { devPixelModel } from './dev-model';

export type PixelModelChoice = { name: 'dev' | 'real'; reason: string };

export function choosePixelModel(
  env: Record<string, string | undefined> = process.env,
): PixelModelChoice {
  const wanted = env.SPARKPLAY_PIXEL ?? 'dev';
  const hasKey = Boolean(env.SPARKPLAY_ANTHROPIC_API_KEY || env.ANTHROPIC_API_KEY);
  if (wanted === 'real' && hasKey) return { name: 'real', reason: 'SPARKPLAY_PIXEL=real' };
  if (wanted === 'real')
    return { name: 'dev', reason: 'SPARKPLAY_PIXEL=real but no API key is set' };
  return { name: 'dev', reason: 'default (set SPARKPLAY_PIXEL=real to talk to Claude)' };
}

export function getPixelModel(): Promise<TextModel> {
  return singleton('pixel-model', async () => {
    const choice = choosePixelModel();
    console.log(`[pixel] using the ${choice.name} model: ${choice.reason}`);
    if (choice.name === 'dev') return devPixelModel();
    const { AnthropicModelClient, costOf } = await import(
      /* turbopackIgnore: true */ '@sparkplay/model'
    );
    const client = new AnthropicModelClient();
    // Each answer carries its cost, so a conversation can add up what it spent.
    const priced: TextModel = {
      async generate(request) {
        const response = await client.generate(request);
        return { ...response, costUsd: costOf(response.usage, response.model) };
      },
    };
    return priced;
  });
}

/** Wraps a model to add up the cost its answers report (0 for the dev model). */
export function measured(model: TextModel): { model: TextModel; cost: () => number } {
  let total = 0;
  return {
    model: {
      async generate(request) {
        const response = await model.generate(request);
        const cost = (response as { costUsd?: unknown }).costUsd;
        if (typeof cost === 'number' && Number.isFinite(cost)) total += cost;
        return response;
      },
    },
    cost: () => total,
  };
}

/** The edit classifier: keyword rules + the real `classifyEdit` by default; Claude when real. */
export function getEditClassifier(): Promise<EditClassifier> {
  return singleton('edit-classifier', async (): Promise<EditClassifier> => {
    if (choosePixelModel().name === 'dev') return devEditClassifier();
    const [{ classifyEditRequest }, { AnthropicModelClient }] = await Promise.all([
      import(/* turbopackIgnore: true */ '@sparkplay/coder-agent'),
      import(/* turbopackIgnore: true */ '@sparkplay/model'),
    ]);
    const { trackCost } = await import(/* turbopackIgnore: true */ '@sparkplay/model');
    return async (options) => {
      // A fresh cost tracker per request, so the edit conversation can add up its cost.
      const model = trackCost(new AnthropicModelClient());
      const result = await classifyEditRequest({ ...options, model });
      return { ...result, costUsd: model.costUsd };
    };
  });
}
