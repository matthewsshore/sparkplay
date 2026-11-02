import { revalidatePath } from 'next/cache';
import Link from 'next/link';
import { markReviewed, safetyQueue } from '@/admin/admin';
import { requireAdmin } from '@/admin/server';
import { getDb } from '@/db/client';

const time = new Intl.DateTimeFormat('en', { dateStyle: 'short', timeStyle: 'short' });

async function reviewAction(form: FormData) {
  'use server';
  await requireAdmin();
  const id = form.get('eventId');
  if (typeof id === 'string') await markReviewed(await getDb(), id);
  revalidatePath('/admin/safety');
}

export default async function AdminSafety({
  searchParams,
}: {
  searchParams: Promise<{ reviewed?: string }>;
}) {
  const reviewed = (await searchParams).reviewed === '1';
  const rows = await safetyQueue(await getDb(), { reviewed });
  return (
    <main className="flex flex-col gap-6">
      <h1 className="font-display text-3xl font-bold">Safety events</h1>
      <p className="text-ink-muted">
        Kids are shown by age only. Personal information was removed before it was stored; events
        say what kind was removed, never the value.
      </p>
      <nav className="flex gap-2" aria-label="Filter safety events">
        <Link
          href="/admin/safety"
          className={`flex min-h-target items-center rounded-button px-4 ${!reviewed ? 'bg-spark text-on-spark' : 'bg-surface'}`}
        >
          To review
        </Link>
        <Link
          href="/admin/safety?reviewed=1"
          className={`flex min-h-target items-center rounded-button px-4 ${reviewed ? 'bg-spark text-on-spark' : 'bg-surface'}`}
        >
          Reviewed
        </Link>
      </nav>
      {rows.length === 0 && <p className="text-ink-muted">Nothing here.</p>}
      <ul className="flex flex-col gap-3" data-testid="safety-events">
        {rows.map(({ event, kidAge, gameTitle }) => (
          <li
            key={event.id}
            className="flex flex-wrap items-center justify-between gap-3 rounded-card bg-surface px-5 py-3"
          >
            <span>
              <strong>{event.kind}</strong> · age {kidAge}
              {gameTitle && <> · {gameTitle}</>} · turn {event.turn ?? '-'} ·{' '}
              <span className="text-ink-muted">{time.format(event.createdAt)}</span>
              <br />
              {event.detail}
            </span>
            {!reviewed && (
              <form action={reviewAction}>
                <input type="hidden" name="eventId" value={event.id} />
                <button
                  type="submit"
                  className="min-h-target rounded-button bg-surface-raised px-4 hover:bg-night"
                >
                  Mark reviewed
                </button>
              </form>
            )}
          </li>
        ))}
      </ul>
    </main>
  );
}
