/**
 * A game's title card: the world and the hero the kid picked, with the game's name in the
 * lettering they chose (`kid/title-card.ts`). The colors come from the pictures, so the card
 * always matches the game. Wobbly letters each tilt a little.
 */
import type { TitleArt, TitleStyle } from '@/kid/title-styles';

export function TitleLetters({ name, style }: { name: string; style: TitleStyle }) {
  if (style !== 'wobbly') return <span className={`title-${style}`}>{name}</span>;
  return (
    <span className="title-wobbly" aria-label={name}>
      {[...name].map((letter, i) => (
        <span key={i} aria-hidden="true" className={i % 2 ? 'wobble-b' : 'wobble-a'}>
          {letter === ' ' ? ' ' : letter}
        </span>
      ))}
    </span>
  );
}

export function TitleCard({
  name,
  style,
  art,
}: {
  name: string;
  style: TitleStyle;
  art: TitleArt;
}) {
  return (
    <div
      data-testid="title-card"
      className="title-card relative aspect-video w-full overflow-hidden rounded-card border border-line bg-gradient-to-b from-sky to-surface-raised"
    >
      {art.world && (
        // eslint-disable-next-line @next/next/no-img-element -- the kid's own pictures
        <img src={art.world} alt="" className="absolute inset-0 size-full object-cover" />
      )}
      <div className="absolute inset-0 bg-gradient-to-b from-deep/55 via-transparent to-deep/30" />
      {art.hero && (
        // eslint-disable-next-line @next/next/no-img-element -- the kid's own pictures
        <img
          src={art.hero}
          alt=""
          className="absolute bottom-[5%] left-1/2 h-[52%] max-w-[60%] -translate-x-1/2 rounded-xl object-contain drop-shadow-[0_6px_10px_rgba(0,0,0,0.45)]"
        />
      )}
      <p className="absolute inset-x-0 top-[7%] px-[6%] text-center leading-[1.08] [text-wrap:balance]">
        <TitleLetters name={name || 'My game'} style={style} />
      </p>
    </div>
  );
}
