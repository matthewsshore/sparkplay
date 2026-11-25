/**
 * Pixel, the designer kids talk to: a small blue robot (Matt's pick, 2026-11-25) with a black
 * screen face, glowing eyes, headphone ears, a star on its chest and little jets, so it hovers.
 * Drawn here as a stand-in until the real character is made; its mood follows the conversation.
 */
export type PixelMood = 'hello' | 'listening' | 'thinking' | 'excited' | 'building';

const EYE = '#7ff6ff';

/** Where the eyes look: up to listen, up and aside to think. */
const LOOK: Record<PixelMood, readonly [number, number]> = {
  hello: [0, 0],
  listening: [0, -2],
  thinking: [3, -3],
  excited: [0, 0],
  building: [-2, 1],
};

export function PixelCharacter({
  mood = 'hello',
  size = 96,
  className = '',
}: {
  mood?: PixelMood;
  size?: number;
  className?: string;
}) {
  const [dx, dy] = LOOK[mood];
  const wave = mood === 'hello';
  return (
    <svg
      viewBox="0 0 120 140"
      width={size}
      height={size * (140 / 120)}
      role="img"
      aria-label="Pixel"
      className={`shrink-0 overflow-visible motion-safe:animate-pixel-hover ${className}`}
    >
      <defs>
        <linearGradient id="pixel-blue" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#6aa8ff" />
          <stop offset="1" stopColor="#2f6be0" />
        </linearGradient>
        <radialGradient id="pixel-jet" cx="50%" cy="0%" r="100%">
          <stop offset="0" stopColor="#bdfbff" />
          <stop offset="1" stopColor="#38c8ff" stopOpacity="0" />
        </radialGradient>
      </defs>
      {/* Jets under the feet. */}
      <ellipse cx="48" cy="132" rx="7" ry="9" fill="url(#pixel-jet)" />
      <ellipse cx="72" cy="132" rx="7" ry="9" fill="url(#pixel-jet)" />
      <rect x="40" y="114" width="16" height="10" rx="5" fill="#2a5bc4" />
      <rect x="64" y="114" width="16" height="10" rx="5" fill="#2a5bc4" />
      {/* Body, arms and the star on its chest. */}
      <rect x="34" y="76" width="52" height="42" rx="18" fill="url(#pixel-blue)" />
      <path
        d="M60 86 C61 92 63 94 69 95 C63 96 61 98 60 104 C59 98 57 96 51 95 C57 94 59 92 60 86Z"
        fill={EYE}
      />
      <ellipse
        cx="26"
        cy="96"
        rx="8"
        ry="11"
        fill="url(#pixel-blue)"
        transform="rotate(20 26 96)"
      />
      {wave ? (
        <g>
          <ellipse
            cx="96"
            cy="70"
            rx="8"
            ry="11"
            fill="url(#pixel-blue)"
            transform="rotate(-25 96 70)"
          />
          <path
            d="M108 56 q6 6 3 14"
            stroke="#cfe0ff"
            strokeWidth="2.5"
            fill="none"
            strokeLinecap="round"
          />
        </g>
      ) : (
        <ellipse
          cx="94"
          cy="96"
          rx="8"
          ry="11"
          fill="url(#pixel-blue)"
          transform="rotate(-20 94 96)"
        />
      )}
      {/* Headphone ears and the helmet head. */}
      <circle cx="16" cy="42" r="10" fill="#2a5bc4" />
      <circle cx="104" cy="42" r="10" fill="#2a5bc4" />
      <circle cx="16" cy="42" r="5" fill="none" stroke={EYE} strokeWidth="2" />
      <circle cx="104" cy="42" r="5" fill="none" stroke={EYE} strokeWidth="2" />
      <rect x="18" y="6" width="84" height="72" rx="30" fill="url(#pixel-blue)" />
      <rect x="28" y="18" width="64" height="48" rx="18" fill="#0b1020" />
      {/* The screen face: glowing eyes and a smile. */}
      <g
        className="motion-safe:animate-pixel-blink"
        style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
      >
        <ellipse cx={46 + dx} cy={40 + dy} rx="7" ry={mood === 'excited' ? 9 : 8} fill={EYE} />
        <ellipse cx={74 + dx} cy={40 + dy} rx="7" ry={mood === 'excited' ? 9 : 8} fill={EYE} />
        <circle cx={48 + dx} cy={37 + dy} r="2" fill="#fff" />
        <circle cx={76 + dx} cy={37 + dy} r="2" fill="#fff" />
      </g>
      {mood === 'excited' ? (
        <path d="M52 52 Q60 62 68 52 Z" fill={EYE} />
      ) : mood === 'thinking' ? (
        <path
          d="M54 55 Q60 53 66 54"
          stroke={EYE}
          strokeWidth="2.5"
          fill="none"
          strokeLinecap="round"
        />
      ) : mood === 'listening' ? (
        <ellipse cx="60" cy="55" rx="3" ry="3.5" fill={EYE} />
      ) : (
        <path
          d="M53 53 Q60 59 67 53"
          stroke={EYE}
          strokeWidth="2.5"
          fill="none"
          strokeLinecap="round"
        />
      )}
      {mood === 'thinking' && (
        <g fill="#cfe0ff">
          <circle cx="104" cy="12" r="3" />
          <circle cx="112" cy="2" r="4" />
        </g>
      )}
      {mood === 'excited' && (
        <g fill="#ffd36b">
          <path d="M8 18 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2z" />
          <path d="M110 70 l1.5 4 4 1.5 -4 1.5 -1.5 4 -1.5 -4 -4 -1.5 4 -1.5z" />
        </g>
      )}
      {mood === 'building' && (
        // A builder's hard hat.
        <g>
          <path d="M26 20 Q60 -14 94 20 Z" fill="#ffc83d" />
          <rect x="20" y="17" width="80" height="7" rx="3.5" fill="#f2a900" />
        </g>
      )}
    </svg>
  );
}
