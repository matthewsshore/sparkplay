import Link from 'next/link';
import type { Metadata } from 'next';
import { GuAvatar, GuButton, GuCard, GU_INPUT, ParentShell } from '@/components/gu/ui';
import { requireParent } from '@/components/gu/parent-guard';
import { getDb } from '@/db/client';
import { listKids, MAX_AGE, MAX_KIDS, MAX_NAME_LENGTH, MIN_AGE } from '@/family/family';
import { addKidAction, removeKidAction } from '../../actions';

export const metadata: Metadata = { title: 'Kids · Sparkplay for parents' };
export const dynamic = 'force-dynamic';

const AGES = Array.from({ length: MAX_AGE - MIN_AGE + 1 }, (_, i) => MIN_AGE + i);

export default async function KidsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const parent = await requireParent();
  const kids = await listKids(await getDb(), parent.id);
  return (
    <ParentShell active="/parent/kids">
      <h1 className="font-gu-display text-[2rem] font-semibold">Kids</h1>
      {error && (
        <p role="alert" className="rounded-2xl bg-[#fde8e6] px-4 py-3 font-semibold text-gu-red">
          {error}
        </p>
      )}
      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <GuCard title="Your kids">
          {kids.length === 0 ? (
            <p className="text-gu-muted">No kids yet. Add one to get started.</p>
          ) : (
            <ul className="flex flex-col gap-3">
              {kids.map((kid) => (
                <li
                  key={kid.id}
                  className="flex flex-wrap items-center gap-3 rounded-2xl bg-gu-soft p-3"
                >
                  <GuAvatar name={kid.name} />
                  <span className="flex-1">
                    <span className="block text-lg font-extrabold">{kid.name}</span>
                    <span className="text-sm font-bold text-gu-muted">Age {kid.age}</span>
                  </span>
                  <Link href={`/parent/kids/${kid.id}`} className="font-bold text-gu-blue">
                    Games
                  </Link>
                  <form action={removeKidAction}>
                    <input type="hidden" name="kidId" value={kid.id} />
                    <button
                      type="submit"
                      className="min-h-target-sm rounded-full px-4 font-bold text-gu-red hover:bg-white"
                    >
                      Remove
                    </button>
                  </form>
                </li>
              ))}
            </ul>
          )}
        </GuCard>
        <GuCard title="Add a kid">
          {kids.length >= MAX_KIDS ? (
            <p className="text-gu-muted">A family can have up to {MAX_KIDS} kid profiles.</p>
          ) : (
            <form action={addKidAction} className="flex flex-col gap-4">
              <label className="flex flex-col gap-1.5 font-bold">
                First name or nickname
                <input name="name" required maxLength={MAX_NAME_LENGTH} className={GU_INPUT} />
              </label>
              <label className="flex flex-col gap-1.5 font-bold">
                Age
                <select name="age" required defaultValue="" className={GU_INPUT}>
                  <option value="" disabled>
                    Choose
                  </option>
                  {AGES.map((age) => (
                    <option key={age} value={age}>
                      {age}
                    </option>
                  ))}
                </select>
              </label>
              <p className="text-sm text-gu-muted">
                Pixel talks to each kid in a way that fits their age. We only keep a first name or
                nickname.
              </p>
              <GuButton label="Add a kid" />
            </form>
          )}
        </GuCard>
      </div>
    </ParentShell>
  );
}
