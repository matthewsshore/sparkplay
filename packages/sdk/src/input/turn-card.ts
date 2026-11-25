/**
 * The "turn your phone sideways" card: landscape games (3D walk-around games) on a phone held
 * upright show it over the game, which waits until the phone is turned (PLANNING.md,
 * 2026-11-24). Output only; the game's world is paused, never changed, while it shows.
 */

/** True when a game wider than tall is on a touch screen held taller than wide. */
export function needsTurning(
  game: { width: number; height: number },
  screen: {
    width: number;
    height: number;
    touch: boolean;
  },
): boolean {
  return screen.touch && game.width > game.height && screen.height > screen.width;
}

const STYLE = `
.spark-turn{position:fixed;inset:0;z-index:20;display:none;flex-direction:column;align-items:center;
justify-content:center;gap:20px;background:#141a33;color:#fff;font:700 22px/1.3 system-ui,sans-serif;
text-align:center;padding:24px}
.spark-turn.on{display:flex}
.spark-turn-phone{width:56px;height:96px;border:5px solid #fff;border-radius:12px;
animation:spark-turn 2.4s ease-in-out infinite}
@keyframes spark-turn{0%,25%{transform:rotate(0)}55%,100%{transform:rotate(-90deg)}}
`;

/**
 * Shows the card while `needsTurning`; returns whether it's showing now (the game waits while it
 * is) and how to remove it.
 */
export function showTurnCard(
  game: { width: number; height: number },
  win: Window = window,
): { showing: () => boolean; remove: () => void } {
  const doc = win.document;
  const style = doc.createElement('style');
  style.textContent = STYLE;
  const card = doc.createElement('div');
  card.className = 'spark-turn';
  card.setAttribute('role', 'alert');
  const phone = doc.createElement('div');
  phone.className = 'spark-turn-phone';
  const words = doc.createElement('div');
  words.textContent = 'Turn your phone sideways to play!';
  card.append(phone, words);
  doc.head.appendChild(style);
  doc.body.appendChild(card);
  let on = false;
  const update = () => {
    on = needsTurning(game, {
      width: win.innerWidth,
      height: win.innerHeight,
      touch: win.navigator.maxTouchPoints > 0,
    });
    card.classList.toggle('on', on);
  };
  update();
  win.addEventListener('resize', update);
  return {
    showing: () => on,
    remove: () => {
      win.removeEventListener('resize', update);
      card.remove();
      style.remove();
    },
  };
}
