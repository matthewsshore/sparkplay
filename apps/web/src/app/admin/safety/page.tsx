import { revalidatePath } from 'next/cache';
import Link from 'next/link';
import { markReviewed, safetyQueue } from '@/admin/admin';
import { requireAdmin } from '@/admin/server';
import { getDb } from '@/db/client';
import { pacificDateTime } from '@/admin/time';
import { WELLBEING_ADMIN_PATH, WELLBEING_KIND } from '@/safety/wellbeing-alerts';

const time = { format: pacificDateTime };

async function reviewAction(form: FormData) {
  'use server';
  await requireAdmin();
  const id = form.get('eventId');
  if (typeof id === 'string') await markReviewed(await getDb(), id);
  revalidatePath('/admin', 'layout');
}

export default async function AdminSafety({
  searchParams,
}: {
  searchParams: Promise<{ reviewed?: string; kind?: string }>;
}) {
  const params = await searchParams;
  const reviewed = params.reviewed === '1';
  const wellbeing = params.kind === WELLBEING_KIND;
  const rows = await safetyQueue(await getDb(), {
    reviewed,
    ...(wellbeing && { kind: WELLBEING_KIND }),
  });
  const tab = (on: boolean) =>
    `flex min-h-target items-center rounded-button px-4 ${on ? 'bg-gu-blue text-white' : 'bg-gu-card'}`;
  return (
    <main className="flex flex-col gap-6">
      <h1 className="font-gu-display text-3xl font-bold">Safety events</h1>
      <p className="text-gu-muted">
        Kids are shown by age only. Personal information was removed before it was stored; events
        say what kind was removed, never the value. Wellbeing flags (something a kid said about
        their safety) need a person now; parents are never told automatically.
      </p>
      <nav className="flex gap-2" aria-label="Filter safety events">
        <Link href="/admin/safety" className={tab(!reviewed && !wellbeing)}>
          To review
        </Link>
        <Link href={WELLBEING_ADMIN_PATH} className={tab(!reviewed && wellbeing)}>
          Wellbeing
        </Link>
        <Link href="/admin/safety?reviewed=1" className={tab(reviewed)}>
          Reviewed
        </Link>
      </nav>
      {rows.length === 0 && <p className="text-gu-muted">Nothing here.</p>}
      <ul className="flex flex-col gap-3" data-testid="safety-events">
        {rows.map(({ event, kidAge, gameTitle }) => (
          <li
            key={event.id}
            className="flex flex-wrap items-center justify-between gap-3 rounded-gu bg-gu-card px-5 py-3"
          >
            <span>
              {event.kind === WELLBEING_KIND ? (
                <strong className="text-[#c62828]">wellbeing flag</strong>
              ) : (
                <strong>{event.kind}</strong>
              )}{' '}
              · age {kidAge}
              {gameTitle && <> · {gameTitle}</>} · turn {event.turn ?? '-'} ·{' '}
              <span className="text-gu-muted">{time.format(event.createdAt)}</span>
              <br />
              {event.detail}
            </span>
            {!reviewed && (
              <form action={reviewAction}>
                <input type="hidden" name="eventId" value={event.id} />
                <button
                  type="submit"
                  className="min-h-target rounded-button bg-gu-soft px-4 hover:bg-gu-line"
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
