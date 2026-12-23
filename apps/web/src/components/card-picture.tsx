/**
 * The picture on one of Pixel's cards: a rendered model or a ready world's screenshot (both from
 * `pnpm cards`), or a big emoji.
 */

/** Big emoji for cards without a model picture. */
const EMOJI: Record<string, string> = {
  'icon:jump': '🦘',
  'icon:run': '🏃',
  'icon:fly': '🕊️',
  'icon:explore': '🧭',
  'icon:tap': '👆',
  'icon:none': '🌈',
  'icon:speed': '⚡',
  'icon:spring': '🌀',
  'icon:survive': '⏱️',
  'icon:just-play': '🎈',
  'icon:collect-star': '⭐',
  'icon:collect-coin': '🪙',
  'icon:collect-gem': '💎',
  'icon:collect-mushroom': '🍄',
  'icon:collect-melon': '🍉',
  'icon:collect-key': '🗝️',
  'icon:collect-treasure-chest': '🧰',
  'icon:collect-carrot': '🥕',
  'icon:collect-crystal': '🔮',
  'icon:collect-supply-pod': '📦',
  'icon:camera-behind': '🎥',
  'icon:camera-side': '↔️',
  'icon:camera-above': '🗺️',
  'icon:make-own': '🎨',
  'icon:fun-catch': '🌠',
  'icon:fun-find': '🧭',
  'icon:fun-race': '🏁',
};

/** The file a card's picture is drawn from, or undefined for an emoji. */
export function pictureSrc(picture: string): string | undefined {
  if (picture.startsWith('/made/')) return picture;
  if (picture.startsWith('world:')) return `/cards/world--${picture.slice('world:'.length)}.jpg`;
  if (picture.startsWith('style:')) return `/cards/style--${picture.slice('style:'.length)}.jpg`;
  if (picture.startsWith('model:'))
    return `/cards/${picture.slice('model:'.length).replace('/', '--')}.png`;
  return undefined;
}

export function CardPicture({
  picture,
  size = 'card',
}: {
  picture: string;
  size?: 'card' | 'big';
}) {
  if (picture.startsWith('/made/')) {
    // A hero the kid made: the picture they picked.
    return (
      // eslint-disable-next-line @next/next/no-img-element -- drawn pictures
      <img
        src={picture}
        alt=""
        className={size === 'big' ? 'size-36 object-contain' : 'size-20 object-contain lg:size-24'}
      />
    );
  }
  if (picture.startsWith('world:')) {
    // A ready world, as the world player shows it.
    return (
      // eslint-disable-next-line @next/next/no-img-element -- small static pictures
      <img
        src={pictureSrc(picture)}
        alt=""
        className={`aspect-[3/2] w-full rounded-xl object-cover ${size === 'big' ? 'max-w-72' : ''}`}
      />
    );
  }
  if (picture.startsWith('style:')) {
    // An art style: the same little scene drawn in it (public/cards/style--<id>.jpg).
    return (
      // eslint-disable-next-line @next/next/no-img-element -- small static pictures
      <img
        src={pictureSrc(picture)}
        alt=""
        className={`aspect-square w-full rounded-xl object-cover ${size === 'big' ? 'max-w-56' : ''}`}
      />
    );
  }
  if (picture.startsWith('model:')) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- small static pictures
      <img
        src={pictureSrc(picture)}
        alt=""
        className={size === 'big' ? 'size-36 object-contain' : 'size-20 object-contain lg:size-24'}
      />
    );
  }
  return (
    <span aria-hidden="true" className="text-[56px] leading-none lg:text-[64px]">
      {EMOJI[picture] ?? '✨'}
    </span>
  );
}
