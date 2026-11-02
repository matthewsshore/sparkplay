import { DEFAULT_PIXEL_PROMPT } from '@sparkplay/pixel';
import { asPixelPrompt, getPromptVersion } from '@/admin/prompts';
import { ErrorNote } from '@/components/form';
import { getDb } from '@/db/client';
import { savePromptAction } from '../actions';

const AREA =
  'w-full rounded-gu border-2 border-gu-line bg-white p-3 font-mono text-sm text-gu-ink focus:border-gu-blue';

export default async function NewPromptVersion({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; error?: string }>;
}) {
  const { from, error } = await searchParams;
  const base = from && from !== 'default' ? await getPromptVersion(await getDb(), from) : undefined;
  const prompt = base ? asPixelPrompt(base.prompt) : DEFAULT_PIXEL_PROMPT;
  return (
    <main className="flex flex-col gap-6">
      <h1 className="font-gu-display text-3xl font-bold">
        New Pixel prompt {base ? `(from v${base.number})` : '(from the built-in prompt)'}
      </h1>
      <ErrorNote error={error} />
      <form action={savePromptAction} className="flex flex-col gap-5">
        <label className="flex flex-col gap-2">
          <span className="font-semibold">What changed (note)</span>
          <input name="note" maxLength={200} className={`${AREA} min-h-target font-sans`} />
        </label>
        <label className="flex flex-col gap-2">
          <span className="font-semibold">Template</span>
          <span className="text-sm text-gu-muted">
            Placeholders: <code>{'{{tone}}'}</code> (the age band&apos;s tone),{' '}
            <code>{'{{capabilities}}'}</code> (what can be built, generated from the spec schema),{' '}
            <code>{'{{safety}}'}</code> (the safety rules below). Keep the JSON answer format, or
            Pixel&apos;s answers won&apos;t parse.
          </span>
          <textarea name="template" rows={24} defaultValue={prompt.template} className={AREA} />
        </label>
        <div className="grid gap-4 lg:grid-cols-3">
          {(
            [
              ['little', 'Tone: ages 5-7'],
              ['middle', 'Tone: ages 8-10'],
              ['older', 'Tone: ages 11-12'],
            ] as const
          ).map(([band, label]) => (
            <label key={band} className="flex flex-col gap-2">
              <span className="font-semibold">{label}</span>
              <textarea name={band} rows={6} defaultValue={prompt.tone[band]} className={AREA} />
            </label>
          ))}
        </div>
        <label className="flex flex-col gap-2">
          <span className="font-semibold">Safety rules</span>
          <textarea name="safety" rows={8} defaultValue={prompt.safety} className={AREA} />
        </label>
        <div>
          <button className="min-h-target-sm rounded-full bg-gu-blue px-6 font-extrabold text-white hover:bg-gu-blue-dark">
            Save as new version
          </button>
        </div>
      </form>
    </main>
  );
}
