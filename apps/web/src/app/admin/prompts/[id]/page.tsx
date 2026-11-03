import Link from 'next/link';
import { notFound } from 'next/navigation';
import { renderPixelPrompt } from '@sparkplay/pixel';
import { asPixelPrompt, getPromptVersion } from '@/admin/prompts';
import { PromptTestChat } from '@/components/prompt-test-chat';
import { getDb } from '@/db/client';

export default async function PromptVersionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const version = await getPromptVersion(await getDb(), id);
  if (!version) notFound();
  const prompt = asPixelPrompt(version.prompt);
  const keySet = Boolean(process.env.SPARKPLAY_ANTHROPIC_API_KEY || process.env.ANTHROPIC_API_KEY);
  return (
    <main className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-4">
        <h1 className="font-gu-display text-3xl font-bold">Pixel prompt v{version.number}</h1>
        {version.active && <span className="text-gu-orange">● live</span>}
        <Link
          href={`/admin/prompts/new?from=${version.id}`}
          className="text-gu-blue hover:underline"
        >
          Edit as new
        </Link>
      </div>
      {version.note && <p>{version.note}</p>}
      <PromptTestChat versionId={version.id} keySet={keySet} />
      {(
        [
          [6, 'ages 5-7'],
          [9, 'ages 8-10'],
          [12, 'ages 11-12'],
        ] as const
      ).map(([age, label]) => (
        <details key={age}>
          <summary className="cursor-pointer text-gu-muted">Full prompt for {label}</summary>
          <pre className="mt-2 max-h-[60vh] overflow-auto whitespace-pre-wrap rounded-gu bg-gu-card p-4 text-sm">
            {renderPixelPrompt(prompt, age)}
          </pre>
        </details>
      ))}
    </main>
  );
}
