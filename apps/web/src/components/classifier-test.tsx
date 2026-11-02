'use client';
/** Try the edit classifier: one request against an example game, with a chosen version. */
import { useState, useTransition } from 'react';
import { testClassifierAction, type ClassifierTestResult } from '@/app/admin/prompts/actions';

export function ClassifierTest(props: {
  versions: { id: string; label: string }[];
  examples: string[];
  keySet: boolean;
}) {
  const [versionId, setVersionId] = useState('live');
  const [exampleId, setExampleId] = useState(props.examples[0] ?? '');
  const [model, setModel] = useState<'dev' | 'real'>('dev');
  const [request, setRequest] = useState('');
  const [result, setResult] = useState<ClassifierTestResult | null>(null);
  const [pending, startTransition] = useTransition();
  const select = 'min-h-target rounded-button bg-night px-2';
  return (
    <section
      className="flex flex-col gap-4 rounded-card bg-surface p-5"
      data-testid="classifier-test"
    >
      <h2 className="font-display text-2xl font-semibold">Try it</h2>
      <div className="flex flex-wrap gap-3">
        <label className="flex items-center gap-2">
          Instructions
          <select
            value={versionId}
            onChange={(e) => setVersionId(e.target.value)}
            className={select}
          >
            <option value="live">live</option>
            <option value="default">built-in</option>
            {props.versions.map((v) => (
              <option key={v.id} value={v.id}>
                {v.label}
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-2">
          Game
          <select
            value={exampleId}
            onChange={(e) => setExampleId(e.target.value)}
            className={select}
          >
            {props.examples.map((id) => (
              <option key={id} value={id}>
                {id}
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-2">
          Model
          <select
            value={model}
            onChange={(e) => setModel(e.target.value === 'real' ? 'real' : 'dev')}
            className={select}
          >
            <option value="dev">dev (keywords; ignores the instructions)</option>
            {props.keySet && <option value="real">Claude (costs money)</option>}
          </select>
        </label>
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!request.trim()) return;
          startTransition(async () => {
            setResult(await testClassifierAction({ versionId, exampleId, request, model }));
          });
        }}
        className="flex gap-2"
      >
        <input
          value={request}
          onChange={(e) => setRequest(e.target.value)}
          placeholder="A kid's change request, e.g. make the music spooky"
          aria-label="Change request"
          className="min-h-target flex-1 rounded-button border-2 border-surface-raised bg-night px-3"
        />
        <button
          disabled={pending}
          className="min-h-target rounded-button bg-sky px-4 font-semibold text-on-sky disabled:opacity-50"
        >
          {pending ? '…' : 'Classify'}
        </button>
      </form>
      {result && (
        <div data-testid="classifier-result">
          {result.error ? (
            <p className="text-coral">{result.error}</p>
          ) : (
            <>
              <p>
                <strong>{result.category}</strong> · drift {result.drift?.toFixed(2)} ·{' '}
                {result.summary}
              </p>
              <ul className="mt-2 list-inside list-disc text-ink-muted">
                {(result.reasons ?? []).map((r, i) => (
                  <li key={i}>{r}</li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}
    </section>
  );
}
