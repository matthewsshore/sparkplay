import type { Metadata } from 'next';
import Link from 'next/link';
import { chosenPicture } from '@sparkplay/pixel';
import { KidButton } from '@/components/kid-button';
import { KidShell, PixelAvatar } from '@/components/kid/ui';
import { getDb } from '@/db/client';
import { requireKid } from '@/kid/server';
import { listWorlds, roundsOf } from '@/worlds/worlds';
import { newWorldAction } from './actions';

export const metadata: Metadata = { title: 'Worlds · Sparkplay' };
export const dynamic = 'force-dynamic';

/** A kid's worlds, and a button to make a new one. */
export default async function WorldsPage() {
  const kid = await requireKid();
  const worlds = await listWorlds(await getDb(), kid);
  return (
    <KidShell nav="create">
      <div className="flex flex-1 flex-col gap-6 px-5 pb-6 pt-8 lg:px-0 lg:pt-12">
        <div className="flex items-start gap-3">
          <PixelAvatar />
          <p className="rounded-[14px] rounded-tl-[4px] bg-surface-raised px-4 py-3 text-[15px] leading-relaxed">
            Make a whole world to live in, with your pet, your home and places to explore!
          </p>
        </div>
        <form action={newWorldAction} className="lg:max-w-sm">
          <KidButton type="submit" icon="sparkle" label="Make a world" size="large" wide />
        </form>
        {worlds.length > 0 && (
          <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="My worlds">
            {worlds.map((w) => {
              const picture =
                chosenPicture(roundsOf(w))?.url ?? roundsOf(w).rounds.at(-1)?.pictures[0]?.url;
              return (
                <li key={w.id}>
                  <Link
                    href={`/worlds/${w.id}`}
                    className="flex flex-col overflow-hidden rounded-card border border-line bg-surface hover:border-sky"
                  >
                    {picture ? (
                      // eslint-disable-next-line @next/next/no-img-element -- drawn pictures
                      <img src={picture} alt="" className="aspect-[3/2] w-full object-cover" />
                    ) : (
                      <span
                        aria-hidden="true"
                        className="flex aspect-[3/2] items-center justify-center text-5xl"
                      >
                        🌍
                      </span>
                    )}
                    <span className="p-3 font-semibold">{w.title}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </KidShell>
  );
}
