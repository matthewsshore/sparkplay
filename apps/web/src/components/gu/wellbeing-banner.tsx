/**
 * The admin alert for wellbeing flags (roadmap G-3): a red bar at the top of every admin page while
 * any wellbeing flag is waiting for a person, linking to them. It goes away when each is marked
 * reviewed. Owners only: nothing here reaches parents (`apps/web/src/safety/wellbeing-alerts.ts`).
 */
import Link from 'next/link';
import { getDb } from '@/db/client';
import { pacificDateTime } from '@/admin/time';
import { unreviewedWellbeingFlags, WELLBEING_ADMIN_PATH } from '@/safety/wellbeing-alerts';

export async function WellbeingBanner() {
  const { count, oldest } = await unreviewedWellbeingFlags(await getDb());
  if (count === 0) return null;
  return (
    <Link
      href={WELLBEING_ADMIN_PATH}
      role="alert"
      data-testid="wellbeing-alert"
      className="mb-6 flex min-h-target flex-wrap items-center gap-x-3 rounded-gu bg-[#c62828] px-5 py-3 font-bold text-white hover:bg-[#a51f1f]"
    >
      <span>
        {count === 1 ? 'A wellbeing flag needs' : `${count} wellbeing flags need`} a person now.
      </span>
      {oldest && (
        <span className="font-normal">
          Waiting since {pacificDateTime(oldest)}. Read and review →
        </span>
      )}
    </Link>
  );
}
