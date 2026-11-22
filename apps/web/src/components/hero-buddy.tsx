'use client';
/**
 * Something to do while the game builds: the kid's hero from the picture cards hops and
 * sparkles when tapped, and counts the hops.
 */
import { useState } from 'react';
import { CardPicture } from './card-picture';

export function HeroBuddy({ picture, label }: { picture: string; label: string }) {
  const [hops, setHops] = useState(0);
  return (
    <div className="flex flex-col items-center gap-2" data-testid="hero-buddy">
      <button
        type="button"
        onClick={() => setHops((n) => n + 1)}
        aria-label={`Make the ${label.toLowerCase()} hop`}
        className="relative flex size-[168px] items-center justify-center rounded-[38px] border border-line bg-surface active:scale-95"
      >
        {/* A new key restarts the hop animation on every tap. */}
        <span key={hops} className={hops > 0 ? 'animate-hop' : 'animate-pulse'}>
          <CardPicture picture={picture} size="big" />
        </span>
        {hops > 0 && (
          <span
            key={`s${hops}`}
            aria-hidden="true"
            className="animate-sparkle absolute -top-2 right-3 text-3xl"
          >
            ✨
          </span>
        )}
      </button>
      <p className="text-sm font-semibold text-ink-muted" aria-live="polite">
        {hops === 0
          ? `Tap your ${label.toLowerCase()} while you wait!`
          : `Boing! ${hops} ${hops === 1 ? 'hop' : 'hops'}`}
      </p>
    </div>
  );
}
