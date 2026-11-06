/**
 * The HUD for 3D games, drawn on a 2D canvas over the 3D view: the same `HudModel` and the
 * same layout as the Phaser HUD (score, hearts, goal, countdown, level, power-ups, messages,
 * the sneak-peek badge, the end screen) and the on-screen buttons. Shapes and the system font
 * only, so nothing is downloaded.
 */
import type { HudModel } from '../hud/hud-model.js';
import type { ScreenButton } from '../input/buttons.js';

const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const ICON = 44;
const POWER_UP_COLORS: Readonly<Record<string, string>> = {
  speed: '#4dabf7',
  'big-jump': '#69db7c',
  shield: '#ffd43b',
  magnet: '#ff6b6b',
  'double-points': '#cc5de8',
};

/** The parts of a 2D canvas context the HUD uses (so tests can pass a recording fake). */
export type HudContext = Pick<
  CanvasRenderingContext2D,
  | 'clearRect'
  | 'fillRect'
  | 'fillText'
  | 'strokeText'
  | 'beginPath'
  | 'arc'
  | 'moveTo'
  | 'lineTo'
  | 'closePath'
  | 'fill'
  | 'stroke'
  | 'roundRect'
  | 'measureText'
  | 'save'
  | 'restore'
> & {
  fillStyle: string | CanvasGradient | CanvasPattern;
  strokeStyle: string | CanvasGradient | CanvasPattern;
  lineWidth: number;
  font: string;
  textAlign: CanvasTextAlign;
  textBaseline: CanvasTextBaseline;
  globalAlpha: number;
  lineJoin: CanvasLineJoin;
};

export interface HudOptions {
  width: number;
  height: number;
  at: 'top' | 'bottom';
  buttons: readonly ScreenButton[];
  /** The color an entity is drawn in (for the goal icon). */
  entityColor: (entity: string) => string | undefined;
}

function heart(ctx: HudContext, x: number, y: number, size: number, fill: string, alpha: number) {
  const r = size * 0.27;
  const left = x - size / 2;
  const top = y - size / 2;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(left + size * 0.3, top + size * 0.35, r, 0, Math.PI * 2);
  ctx.arc(left + size * 0.7, top + size * 0.35, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(left + size * 0.05, top + size * 0.45);
  ctx.lineTo(left + size * 0.95, top + size * 0.45);
  ctx.lineTo(left + size * 0.5, top + size * 0.92);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function label(
  ctx: HudContext,
  text: string,
  x: number,
  y: number,
  size: number,
  align: CanvasTextAlign = 'left',
  color = '#ffffff',
) {
  ctx.font = `bold ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(4, size / 6);
  ctx.strokeStyle = '#1b1a2e';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

function circle(ctx: HudContext, x: number, y: number, r: number, fill: string) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

/** See-through buttons with an arrow (or a dot for the action button), as in the 2D HUD. */
function drawButtons(ctx: HudContext, buttons: readonly ScreenButton[]) {
  for (const b of buttons) {
    ctx.save();
    ctx.globalAlpha = 0.18;
    circle(ctx, b.x, b.y, b.radius, '#ffffff');
    ctx.globalAlpha = 0.5;
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 0.75;
    ctx.fillStyle = '#ffffff';
    const a = b.radius * 0.4;
    const arrows: Record<string, [number, number][]> = {
      left: [
        [-a, 0],
        [a * 0.6, -a],
        [a * 0.6, a],
      ],
      right: [
        [a, 0],
        [-a * 0.6, -a],
        [-a * 0.6, a],
      ],
      up: [
        [0, -a],
        [-a, a * 0.6],
        [a, a * 0.6],
      ],
      down: [
        [0, a],
        [-a, -a * 0.6],
        [a, -a * 0.6],
      ],
    };
    const tri = arrows[b.action];
    if (tri) {
      ctx.beginPath();
      ctx.moveTo(b.x + tri[0]![0], b.y + tri[0]![1]);
      ctx.lineTo(b.x + tri[1]![0], b.y + tri[1]![1]);
      ctx.lineTo(b.x + tri[2]![0], b.y + tri[2]![1]);
      ctx.closePath();
      ctx.fill();
    } else {
      circle(ctx, b.x, b.y, a * 0.9, '#ffffff');
    }
    ctx.restore();
  }
}

/** Draws the whole HUD for one frame. */
export function drawHud(ctx: HudContext, model: HudModel, options: HudOptions): void {
  const { width, height } = options;
  const y = (v: number) => (options.at === 'bottom' ? height - v : v);
  ctx.clearRect(0, 0, width, height);
  drawButtons(ctx, options.buttons);

  // Score, top left.
  label(ctx, 'SCORE', 24, y(30), 22);
  label(ctx, String(model.score), 24, y(70), 44);

  // Hearts, right-aligned.
  if (model.lives) {
    const { left, max } = model.lives;
    for (let i = 0; i < max; i++) {
      const x = width - 24 - ICON / 2 - (max - 1 - i) * (ICON + 6);
      if (i < left) heart(ctx, x, y(56), ICON, '#ff4d6d', 1);
      else heart(ctx, x, y(56), ICON, '#ffffff', 0.25);
    }
  }

  // Goal progress with the target's color as its icon.
  const goal = model.goal;
  if (goal) {
    const color = goal.kind === 'score' ? undefined : options.entityColor(goal.entity);
    if (color) {
      circle(ctx, width / 2 - 30, y(56), ICON / 2 - 4, color);
      label(ctx, `${goal.done} / ${goal.target}`, width / 2 + 6, y(56), 36);
    } else {
      const text =
        goal.kind === 'score'
          ? `${goal.done} / ${goal.target} pts`
          : `${goal.done} / ${goal.target}`;
      label(ctx, text, width / 2, y(56), 36, 'center');
    }
  }

  // Countdown, below the goal.
  if (model.timer) {
    circle(ctx, width / 2 - 30, y(116), 18, '#ffffff');
    circle(ctx, width / 2 - 30, y(116), 14, '#339af0');
    label(ctx, String(model.timer.seconds), width / 2 + 6, y(116), 36);
  }

  // Level, under the hearts.
  if (model.level)
    label(ctx, `${model.level.number} / ${model.level.count}`, width - 24, y(150), 30, 'right');

  // Power-ups: a colored dot and seconds left.
  model.powerUps.forEach((p, i) => {
    const x = width - 24 - (model.powerUps.length - i) * 84;
    circle(ctx, x + 14, y(200), 14, POWER_UP_COLORS[p.effect] ?? '#ffffff');
    label(ctx, String(p.seconds), x + 34, y(200), 26);
  });

  // Messages (intros, `say`).
  if (model.message !== null && model.end === null) {
    ctx.font = `bold 34px ${FONT}`;
    const w = Math.min(width - 60, ctx.measureText(model.message).width + 60);
    ctx.fillStyle = 'rgba(27, 26, 46, 0.8)';
    ctx.beginPath();
    ctx.roundRect((width - w) / 2, y(240) - 34, w, 68, 24);
    ctx.fill();
    label(ctx, model.message, width / 2, y(240), 34, 'center');
  }

  if (model.peek && model.end === null) {
    label(
      ctx,
      model.peek.seconds === null ? 'SNEAK PEEK' : `SNEAK PEEK  ${model.peek.seconds}`,
      width / 2,
      y(170),
      28,
      'center',
      '#ffd43b',
    );
  }

  // End screen: a card with the result and a big Play again button.
  if (model.end) {
    ctx.fillStyle = 'rgba(11, 10, 26, 0.7)';
    ctx.fillRect(0, 0, width, height);
    const cardW = Math.min(width - 60, 560);
    const cardH = 420;
    ctx.fillStyle = '#2b2950';
    ctx.beginPath();
    ctx.roundRect((width - cardW) / 2, (height - cardH) / 2, cardW, cardH, 36);
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#ffd43b';
    ctx.stroke();
    label(
      ctx,
      model.end.title,
      width / 2,
      height / 2 - 140,
      64,
      'center',
      model.end.won ? '#ffd43b' : '#ffffff',
    );
    label(ctx, model.end.subtitle, width / 2, height / 2 - 70, 32, 'center');
    label(ctx, `Score: ${model.end.score}`, width / 2, height / 2 - 10, 40, 'center');
    const bw = Math.min(cardW - 80, 380);
    const by = height / 2 + 60;
    ctx.fillStyle = '#51cf66';
    ctx.beginPath();
    ctx.roundRect((width - bw) / 2, by, bw, 100, 50);
    ctx.fill();
    const tx = (width - bw) / 2 + 60;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(tx, by + 28);
    ctx.lineTo(tx, by + 72);
    ctx.lineTo(tx + 38, by + 50);
    ctx.closePath();
    ctx.fill();
    label(ctx, 'Play again', width / 2 + 30, by + 50, 40, 'center');
  }
}
