'use client';
/**
 * A box for the kid's own words ("Make my own"): it grows to several lines so they can see all
 * they typed or said, and says "Almost full!" near the limit rather than stopping silently.
 * Enter sends; spoken words (the voice button) come in as an input event, so it grows for those
 * too.
 */
import { useEffect, useRef, useState } from 'react';

/** "Almost full!" shows for the last this many characters. */
export const ALMOST_FULL = 40;

export function WordsBox({
  id,
  name = 'text',
  max,
  placeholder,
  defaultValue = '',
  className = '',
}: {
  id: string;
  /** The form field's name (default `text`). */
  name?: string;
  max: number;
  placeholder: string;
  defaultValue?: string;
  className?: string;
}) {
  const box = useRef<HTMLTextAreaElement>(null);
  const [length, setLength] = useState(defaultValue.length);
  const grow = () => {
    const el = box.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
    setLength(el.value.length);
  };
  useEffect(grow, []);
  const left = max - length;
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-1">
      <textarea
        ref={box}
        id={id}
        name={name}
        required
        rows={1}
        maxLength={max}
        defaultValue={defaultValue}
        placeholder={placeholder}
        onInput={grow}
        onKeyDown={(event) => {
          if (event.key === 'Enter' && !event.shiftKey) {
            event.preventDefault();
            event.currentTarget.form?.requestSubmit();
          }
        }}
        className={`min-h-11 w-full resize-none bg-transparent py-2.5 text-[15px] leading-snug text-ink placeholder:text-ink-dim focus:outline-none ${className}`}
      />
      {left <= ALMOST_FULL && (
        <p role="status" className="text-xs font-semibold text-spark">
          {left <= 0 ? "That's full! Send it to Pixel." : 'Almost full!'}
        </p>
      )}
    </div>
  );
}
