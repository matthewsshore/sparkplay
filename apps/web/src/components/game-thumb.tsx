/**
 * A game's thumbnail, drawn from its plan like the mocks' tiles: a colored world with a
 * ground strip, the hero as a circle, the thing to collect as a star, and a cloud if there is
 * something to dodge. Deterministic, so the same game always looks the same. A launched game
 * shows a frame of the real game instead (its cover, `image`).
 */
import type { GameSpecDraft } from '@sparkplay/spec';

export interface ThumbInfo {
  movement?: string;
  look?: string;
  hasHazard?: boolean;
  seed: string;
  /** A picture of the real game (its cover), shown instead of the drawing when there is one. */
  image?: string;
}

const WORLDS: Record<string, { sky: string; ground: string; hero: string; star: string }> = {
  flying: { sky: '#24305e', ground: '#3a4a8c', hero: '#5b8cff', star: '#ff8a2b' },
  'top-down': { sky: '#4a2e1a', ground: '#6e4526', hero: '#ff8a2b', star: '#5b8cff' },
  platformer: { sky: '#173d2a', ground: '#24583c', hero: '#7be495', star: '#5b8cff' },
  'auto-runner': { sky: '#3b2457', ground: '#55357d', hero: '#ffb067', star: '#7be495' },
  'tap-to-move': { sky: '#1f3b4d', ground: '#2c5670', hero: '#8fb0ff', star: '#ff8a2b' },
  unknown: { sky: '#2a2d4f', ground: '#3a3e66', hero: '#8a90b8', star: '#ff8a2b' },
};

const LOOK_COLORS: [RegExp, string][] = [
  [/purple|violet/, '#b48cff'],
  [/pink/, '#ff8ccf'],
  [/red/, '#ff6b6b'],
  [/green/, '#7be495'],
  [/blue/, '#5b8cff'],
  [/orange/, '#ff8a2b'],
  [/yellow|gold/, '#ffd23f'],
];

export function thumbInfo(draft: GameSpecDraft | undefined, seed: string): ThumbInfo {
  const look = draft?.core.hero?.look?.value;
  const movement = draft?.core.movement?.value;
  return {
    seed,
    ...(movement && { movement }),
    ...(look && { look }),
    hasHazard: Boolean(draft?.flavor.hazards?.value.length || draft?.flavor.enemies?.value.length),
  };
}

export function GameThumb({
  info,
  className = 'h-[100px]',
}: {
  info: ThumbInfo;
  className?: string;
}) {
  if (info.image)
    return (
      // eslint-disable-next-line @next/next/no-img-element -- a bundle file, served by the app
      <img
        src={info.image}
        alt=""
        aria-hidden="true"
        className={`block w-full rounded-[10px] bg-deep object-cover object-[50%_62%] ${className}`}
      />
    );
  const world = WORLDS[info.movement ?? 'unknown'] ?? WORLDS.unknown!;
  const hero =
    LOOK_COLORS.find(([re]) => re.test(info.look?.toLowerCase() ?? ''))?.[1] ?? world.hero;
  let hash = 0;
  for (const c of info.seed) hash = (hash * 31 + c.charCodeAt(0)) >>> 0;
  const starX = 118 + (hash % 30);
  const heroX = 44 + ((hash >> 5) % 16);
  return (
    <svg
      viewBox="0 0 200 100"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      className={`block w-full rounded-[10px] ${className}`}
    >
      <rect width="200" height="100" fill={world.sky} />
      <rect y="84" width="200" height="16" fill={world.ground} />
      {info.hasHazard && <ellipse cx="96" cy="26" rx="26" ry="9" fill="#ffffff" opacity="0.3" />}
      <circle cx={heroX} cy="58" r="20" fill={hero} />
      <path
        transform={`translate(${starX} 14)`}
        d="M24 2l6.6 13.4 14.8 2.2-10.7 10.4 2.5 14.7L24 35.8 10.8 42.7l2.5-14.7L2.6 17.6l14.8-2.2z"
        fill={world.star}
      />
    </svg>
  );
}
