'use client';
/** Test chat for a prompt version: the conversation lives in the admin's browser. */
import { useState, useTransition } from 'react';
import type { PixelState } from '@sparkplay/pixel';
import { testTurnAction, type TestTurn } from '@/app/admin/prompts/actions';

export function PromptTestChat({ versionId, keySet }: { versionId: string; keySet: boolean }) {
  const [age, setAge] = useState(8);
  const [model, setModel] = useState<'dev' | 'real'>('dev');
  const [state, setState] = useState<PixelState | null>(null);
  const [last, setLast] = useState<TestTurn | null>(null);
  const [message, setMessage] = useState('');
  const [pending, startTransition] = useTransition();

  const send = () => {
    const text = message.trim();
    if (!text) return;
    setMessage('');
    startTransition(async () => {
      const turn = await testTurnAction({ versionId, age, state, message: text, model });
      setState(turn.state);
      setLast(turn);
    });
  };

  return (
    <section className="flex flex-col gap-4 rounded-card bg-surface p-5" data-testid="prompt-test">
      <h2 className="font-display text-2xl font-semibold">Test chat</h2>
      <div className="flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2">
          Kid&apos;s age
          <select
            value={age}
            onChange={(e) => {
              setAge(Number(e.target.value));
              setState(null);
              setLast(null);
            }}
            className="min-h-target rounded-button bg-night px-2"
          >
            {[5, 6, 7, 8, 9, 10, 11, 12].map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-2">
          Model
          <select
            value={model}
            onChange={(e) => setModel(e.target.value === 'real' ? 'real' : 'dev')}
            className="min-h-target rounded-button bg-night px-2"
          >
            <option value="dev">dev (ignores the prompt)</option>
            {keySet && <option value="real">Claude (costs money)</option>}
          </select>
        </label>
        <button
          type="button"
          onClick={() => {
            setState(null);
            setLast(null);
          }}
          className="min-h-target rounded-button px-3 hover:bg-surface-raised"
        >
          Start over
        </button>
      </div>
      <ol className="flex flex-col gap-2">
        {(state?.messages ?? []).map((m, i) => (
          <li
            key={i}
            className={`max-w-[85%] rounded-card px-4 py-2 ${m.from === 'pixel' ? 'self-start bg-surface-raised' : 'self-end bg-sky text-on-sky'}`}
          >
            {m.text}
          </li>
        ))}
      </ol>
      {last && (
        <p className="text-sm text-ink-muted" data-testid="test-status">
          {last.error ??
            `${last.ready ? 'Ready to build' : `Missing: ${last.missing.join(', ') || '-'}`} · safety: ${last.safety ?? 'ok'}`}
        </p>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
        className="flex gap-2"
      >
        <input
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Type as the kid…"
          aria-label="Message as the kid"
          className="min-h-target flex-1 rounded-button border-2 border-surface-raised bg-night px-3"
        />
        <button
          disabled={pending}
          className="min-h-target rounded-button bg-sky px-4 font-semibold text-on-sky disabled:opacity-50"
        >
          {pending ? '…' : 'Send'}
        </button>
      </form>
      {state && (
        <details>
          <summary className="cursor-pointer text-ink-muted">Spec draft (JSON)</summary>
          <pre className="mt-2 max-h-80 overflow-auto rounded-card bg-night p-3 text-xs">
            {JSON.stringify(state.draft, null, 2)}
          </pre>
        </details>
      )}
    </section>
  );
}
