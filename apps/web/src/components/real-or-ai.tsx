'use client';
/**
 * Real photo or made by AI? (TASKS.md, "While the game builds"), for every age: a picture, two
 * buttons, then the answer with one clue to look for, which "Listen" reads aloud. Six pictures a
 * round, half real and half AI, in an order that's the same on the server and in the browser
 * (from the game's id), then a score and another round. Credits for the real photos show under
 * them, as their licences ask. The pictures are in `apps/web/public/real-or-ai/` and the list in
 * `kid/real-or-ai-pictures.ts`; how they were made is in `assets/real-or-ai/README.md`.
 */
import { useMemo, useState } from 'react';
import { REAL_OR_AI, type RealOrAiPicture } from '@/kid/real-or-ai-pictures';
import { ReadAloud } from './read-aloud';

export const ROUND = 6;

/**
 * The pictures in playing order: every six are half real and half AI, shuffled. Seeded, so the
 * server and the browser agree, and each game has its own order.
 */
export function roundOrder(
  seed: string,
  pictures: readonly RealOrAiPicture[] = REAL_OR_AI,
): RealOrAiPicture[] {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  const next = () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  };
  const shuffle = <T,>(list: T[]): T[] => {
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(next() * (i + 1));
      [list[i], list[j]] = [list[j]!, list[i]!];
    }
    return list;
  };
  const real = shuffle(pictures.filter((p) => p.answer === 'real'));
  const ai = shuffle(pictures.filter((p) => p.answer === 'ai'));
  const order: RealOrAiPicture[] = [];
  const half = ROUND / 2;
  for (let i = 0; i < Math.min(real.length, ai.length); i += half)
    order.push(...shuffle([...real.slice(i, i + half), ...ai.slice(i, i + half)]));
  return order;
}

type Phase = 'ask' | 'answer' | 'score';

export function RealOrAi({ seed, young }: { seed: string; young: boolean }) {
  const order = useMemo(() => roundOrder(seed), [seed]);
  const [pos, setPos] = useState(0);
  const [phase, setPhase] = useState<Phase>('ask');
  const [guess, setGuess] = useState<'real' | 'ai'>('real');
  const [score, setScore] = useState(0);
  if (order.length === 0) return null;
  const picture = order[pos % order.length]!;
  const inRound = (pos % ROUND) + 1;

  if (phase === 'score') {
    return (
      <section
        data-testid="real-or-ai"
        className="flex w-full flex-col items-center gap-3 text-center"
      >
        <h2 className="font-display text-xl font-bold">
          You got {score} out of {ROUND}!
        </h2>
        <p className="text-[15px] text-ink-muted">
          {young
            ? "You're a picture detective!"
            : "Remember: look for things that can't happen, count legs and wings, and ask a grown-up when you can't tell."}
        </p>
        <button
          type="button"
          onClick={() => {
            setScore(0);
            setPos((p) => (p + 1) % order.length);
            setPhase('ask');
          }}
          className="min-h-target w-full rounded-button bg-spark px-6 font-display text-lg font-bold text-on-spark"
        >
          Play again
        </button>
      </section>
    );
  }

  const right = guess === picture.answer;
  const clue = young ? picture.clue.young : picture.clue.old;
  const said = `${right ? 'Yes!' : 'Not this time.'} It's ${
    picture.answer === 'real' ? 'a real photo' : 'made by AI'
  }. ${clue}`;
  return (
    <section data-testid="real-or-ai" className="flex w-full flex-col gap-3">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="font-display text-xl font-bold">Real photo or made by AI?</h2>
        <span className="shrink-0 text-sm text-ink-muted">
          {inRound} of {ROUND}
        </span>
      </div>
      <figure className="flex flex-col gap-1">
        {/* eslint-disable-next-line @next/next/no-img-element -- small static pictures */}
        <img
          src={`/real-or-ai/${picture.id}.jpg`}
          alt={picture.alt}
          className="aspect-[4/3] w-full rounded-card border border-line object-cover"
        />
        {phase === 'answer' && picture.credit && (
          <figcaption className="text-[11px] text-ink-dim">Photo: {picture.credit}</figcaption>
        )}
      </figure>
      {phase === 'ask' ? (
        <div className="grid grid-cols-2 gap-2.5">
          {(['real', 'ai'] as const).map((choice) => (
            <button
              key={choice}
              type="button"
              onClick={() => {
                setGuess(choice);
                if (choice === picture.answer) setScore((s) => s + 1);
                setPhase('answer');
              }}
              className={`min-h-target rounded-button px-3 font-display text-lg font-bold ${
                choice === 'real' ? 'bg-spark text-on-spark' : 'bg-sky text-on-sky'
              }`}
            >
              {choice === 'real' ? 'Real photo' : 'Made by AI'}
            </button>
          ))}
        </div>
      ) : (
        <>
          <div
            role="status"
            className={`flex items-start gap-2 rounded-card p-3 text-[15px] ${
              right ? 'bg-mint-bg text-mint' : 'bg-amber-bg text-amber'
            }`}
          >
            <p className="flex-1">
              <b className="text-ink">
                {right ? 'Yes!' : 'Not this time.'} It&apos;s{' '}
                {picture.answer === 'real' ? 'a real photo' : 'made by AI'}.
              </b>{' '}
              {clue}
            </p>
            <ReadAloud text={said} />
          </div>
          <button
            type="button"
            onClick={() => {
              if (inRound === ROUND) setPhase('score');
              else {
                setPos((p) => (p + 1) % order.length);
                setPhase('ask');
              }
            }}
            className="min-h-target rounded-button bg-surface-raised px-6 font-semibold text-ink"
          >
            {inRound === ROUND ? 'See my score' : 'Next picture'}
          </button>
        </>
      )}
    </section>
  );
}
