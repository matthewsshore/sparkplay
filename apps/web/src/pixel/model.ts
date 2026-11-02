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
    const { AnthropicModelClient } = await import(/* turbopackIgnore: true */ '@sparkplay/model');
    return new AnthropicModelClient();
  });
}

/** The edit classifier: keyword rules + the real `classifyEdit` by default; Claude when real. */
export function getEditClassifier(): Promise<EditClassifier> {
  return singleton('edit-classifier', async (): Promise<EditClassifier> => {
    if (choosePixelModel().name === 'dev') return devEditClassifier();
    const [{ classifyEditRequest }, { AnthropicModelClient }] = await Promise.all([
      import(/* turbopackIgnore: true */ '@sparkplay/coder-agent'),
      import(/* turbopackIgnore: true */ '@sparkplay/model'),
    ]);
    const model = new AnthropicModelClient();
    return (options) => classifyEditRequest({ ...options, model });
  });
}
