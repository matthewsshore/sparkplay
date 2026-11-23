import type { Metadata } from 'next';
import { KidButton } from '@/components/kid-button';
import { KidShell, PixelAvatar } from '@/components/kid/ui';
import { ReadAloud } from '@/components/read-aloud';
import { requireKid } from '@/kid/server';
import { createGameAction } from '../actions';
import { newWorldAction } from '../../worlds/actions';

export const metadata: Metadata = { title: 'Create · Sparkplay' };
export const dynamic = 'force-dynamic';

/** Starter ideas a kid can tap instead of typing (each starts a game with Pixel). */
const STARTERS = [
  { idea: 'a parrot that flies and collects stars', label: 'Flying parrot' },
  { idea: 'a bunny that jumps over rocks', label: 'Jumping bunny' },
  { idea: 'an astronaut on the moon collecting crystals', label: 'Moon astronaut' },
  { idea: 'a cat in a garden dodging broccoli', label: 'Garden cat' },
];

export default async function CreatePage() {
  const kid = await requireKid();
  return (
    <KidShell nav="create">
      <div className="flex flex-1 flex-col gap-6 px-5 pb-6 pt-8 lg:gap-8 lg:px-0 lg:pt-12">
        <div className="flex items-start gap-3">
          <PixelAvatar />
          <p className="rounded-[14px] rounded-tl-[4px] bg-surface-raised px-4 py-3 text-[15px] leading-relaxed">
            Hi {kid.name}! What do you want to make? Pick an idea or tell me your own.
            <span className="block">
              <ReadAloud
                text={`Hi ${kid.name}! What do you want to make? Pick an idea or tell me your own.`}
              />
            </span>
          </p>
        </div>
        <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-5" aria-label="Starter ideas">
          {STARTERS.map((s) => (
            <li key={s.idea}>
              <form action={createGameAction}>
                <input type="hidden" name="idea" value={s.idea} />
                <button
                  type="submit"
                  className="flex min-h-[88px] w-full items-center justify-center rounded-card border-[1.5px] border-sky px-3 text-center font-semibold text-sky-soft hover:bg-chip lg:min-h-[140px] lg:text-lg"
                >
                  {s.label}
                </button>
              </form>
            </li>
          ))}
        </ul>
        <form action={createGameAction} className="mt-auto lg:mt-0 lg:max-w-sm">
          <KidButton type="submit" icon="sparkle" label="My own idea" size="large" wide />
        </form>
        <form action={newWorldAction} className="lg:max-w-sm">
          <KidButton
            type="submit"
            icon="sparkle"
            label="Make a world"
            variant="sky"
            size="large"
            wide
          />
        </form>
      </div>
    </KidShell>
  );
}
