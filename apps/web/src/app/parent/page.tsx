import type { Metadata } from 'next';
import { getAuth } from '@/auth/server';
import { Card, ErrorNote, Field, INPUT } from '@/components/form';
import { KidButton } from '@/components/kid-button';
import { getDb } from '@/db/client';
import { listKids, MAX_AGE, MAX_NAME_LENGTH, MIN_AGE } from '@/family/family';
import {
  addKidAction,
  consentAction,
  removeKidAction,
  signInAction,
  signOutAction,
} from '../actions';

export const metadata: Metadata = { title: 'Grown-ups · Sparkplay' };
export const dynamic = 'force-dynamic';

const AGES = Array.from({ length: MAX_AGE - MIN_AGE + 1 }, (_, i) => MIN_AGE + i);

export default async function ParentPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const parent = await (await getAuth()).parent();

  return (
    <main className="mx-auto flex min-h-dvh max-w-2xl flex-col gap-8 px-4 py-10 sm:px-8">
      <div>
        <KidButton href="/" icon="back" label="Back" variant="quiet" />
      </div>
      <h1 className="font-display text-3xl font-bold">Grown-ups</h1>
      <ErrorNote error={error} />

      {!parent ? (
        <Card title="Sign in">
          <p className="text-ink-muted">
            Dev sign-in: no password yet. Real sign-in and parental consent come later.
          </p>
          <form action={signInAction} className="flex flex-col gap-5">
            <Field label="Email">
              <input name="email" type="email" required autoComplete="email" className={INPUT} />
            </Field>
            <Field label="Your name">
              <input name="displayName" autoComplete="given-name" className={INPUT} />
            </Field>
            <KidButton type="submit" icon="sparkle" label="Sign in" />
          </form>
        </Card>
      ) : !parent.consentAt ? (
        <Card title={`Welcome, ${parent.displayName}`}>
          <form action={consentAction} className="flex flex-col gap-5">
            <label className="flex min-h-target items-start gap-3">
              <input name="consent" type="checkbox" value="yes" className="mt-1 size-6" />
              <span>
                I&apos;m the parent or guardian, and I agree to my kids using Sparkplay. (Stub:
                verifiable parental consent comes later.)
              </span>
            </label>
            <KidButton type="submit" icon="sparkle" label="Continue" />
          </form>
        </Card>
      ) : (
        <>
          <Card title="Your kids">
            <KidList parentId={parent.id} />
            <form action={addKidAction} className="flex flex-col gap-5">
              <Field label="First name or nickname">
                <input name="name" required maxLength={MAX_NAME_LENGTH} className={INPUT} />
              </Field>
              <Field label="Age">
                <select name="age" required defaultValue="" className={INPUT}>
                  <option value="" disabled>
                    Choose
                  </option>
                  {AGES.map((age) => (
                    <option key={age} value={age}>
                      {age}
                    </option>
                  ))}
                </select>
              </Field>
              <KidButton type="submit" icon="plus" label="Add a kid" variant="sky" />
            </form>
          </Card>
          <form action={signOutAction}>
            <KidButton type="submit" icon="back" label="Sign out" variant="quiet" />
          </form>
        </>
      )}
    </main>
  );
}

async function KidList({ parentId }: { parentId: string }) {
  const kids = await listKids(await getDb(), parentId);
  if (kids.length === 0) return <p className="text-ink-muted">No kids yet. Add one below.</p>;
  return (
    <ul className="flex flex-col gap-3">
      {kids.map((kid) => (
        <li
          key={kid.id}
          className="flex items-center justify-between gap-4 rounded-button bg-surface-raised px-4 py-2"
        >
          <span className="text-lg">
            {kid.name} <span className="text-ink-muted">· age {kid.age}</span>
          </span>
          <form action={removeKidAction}>
            <input type="hidden" name="kidId" value={kid.id} />
            <button
              type="submit"
              className="min-h-target min-w-target rounded-button px-3 text-coral hover:bg-surface"
            >
              Remove
            </button>
          </form>
        </li>
      ))}
    </ul>
  );
}
