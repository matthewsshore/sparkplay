/** The picture on one of Pixel's cards: a rendered model (`pnpm cards`) or a big emoji. */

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
  'place:forest': '🌲',
  'place:jungle': '🌴',
  'place:castle': '🏰',
  'place:snow': '❄️',
  'place:beach': '🏖️',
  'place:meadow': '🌼',
  'place:space': '🪐',
  'place:sky': '☁️',
  'place:space-station': '🛰️',
};

export function CardPicture({
  picture,
  size = 'card',
}: {
  picture: string;
  size?: 'card' | 'big';
}) {
  if (picture.startsWith('model:')) {
    const file = picture.slice('model:'.length).replace('/', '--');
    return (
      // eslint-disable-next-line @next/next/no-img-element -- small static pictures
      <img
        src={`/cards/${file}.png`}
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
