/**
 * Draws the HUD (score, hearts, goal progress, timer, level) and the end screen on top of the
 * game, fixed to the screen. What to show comes from `hudModel`; this file only draws it.
 * Icons are drawn shapes and text uses the system font, so nothing is downloaded.
 */
import Phaser from './vendor/phaser-sparkplay.js';
import type { HudModel } from '../hud/hud-model.js';

const DEPTH = 10_000;
const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const HEART = 'hud:heart';
const HEART_EMPTY = 'hud:heart-empty';
const CLOCK = 'hud:clock';
const FLAG = 'hud:flag';
const ICON = 44;

/** Chip colors for active power-ups. */
const POWER_UP_COLORS: Readonly<Record<string, number>> = {
  speed: 0x4dabf7,
  'big-jump': 0x69db7c,
  shield: 0xffd43b,
  magnet: 0xff6b6b,
  'double-points': 0xcc5de8,
};

/** Real art for HUD icons (texture keys), from `ui` slots named hud-heart / hud-clock / hud-flag. */
export interface HudArt {
  heart?: string;
  clock?: string;
  flag?: string;
}

export interface HudOptions {
  at?: 'top' | 'bottom';
  art?: HudArt;
}

/** The `ui` slot names the HUD looks for. */
export const HUD_ART_SLOTS = { heart: 'hud-heart', clock: 'hud-clock', flag: 'hud-flag' } as const;

function drawHeart(g: Phaser.GameObjects.Graphics, size: number, fill: number, alpha: number) {
  const r = size * 0.27;
  g.fillStyle(fill, alpha);
  g.fillCircle(size * 0.3, size * 0.35, r);
  g.fillCircle(size * 0.7, size * 0.35, r);
  g.fillTriangle(size * 0.05, size * 0.45, size * 0.95, size * 0.45, size * 0.5, size * 0.92);
}

export class Hud {
  private readonly texts: Record<'score' | 'goal' | 'timer' | 'level', Phaser.GameObjects.Text>;
  private readonly scoreLabel: Phaser.GameObjects.Text;
  private readonly hearts: Phaser.GameObjects.Image[] = [];
  private readonly goalIcon: Phaser.GameObjects.Image;
  private readonly clock: Phaser.GameObjects.Image;
  private readonly flag: Phaser.GameObjects.Image;
  private readonly end: Phaser.GameObjects.Container;
  private readonly endTitle: Phaser.GameObjects.Text;
  private readonly endSubtitle: Phaser.GameObjects.Text;
  private readonly endScore: Phaser.GameObjects.Text;
  private readonly banner: Phaser.GameObjects.Container;
  private readonly bannerText: Phaser.GameObjects.Text;
  private readonly bannerBox: Phaser.GameObjects.Graphics;
  private readonly peekBadge: Phaser.GameObjects.Text;
  private readonly chips: { dot: Phaser.GameObjects.Arc; label: Phaser.GameObjects.Text }[] = [];
  private readonly at: 'top' | 'bottom';
  private readonly screenHeight: number;
  private readonly art: HudArt;
  private lastKey = '';

  constructor(
    private readonly scene: Phaser.Scene,
    /** Texture key for an entity's image (its asset slot), or undefined if invisible. */
    private readonly entityTexture: (entity: string) => string | undefined,
    options: HudOptions = {},
  ) {
    this.makeIcons();
    const { width, height } = scene.scale;
    this.at = options.at ?? 'top';
    this.screenHeight = height;
    this.art = options.art ?? {};
    const text = (x: number, y: number, size: number, originX = 0) =>
      scene.add
        .text(x, y, '', {
          fontFamily: FONT,
          fontSize: `${size}px`,
          fontStyle: 'bold',
          color: '#ffffff',
          stroke: '#1b1a2e',
          strokeThickness: Math.round(size / 6),
        })
        .setOrigin(originX, 0.5)
        .setScrollFactor(0)
        .setDepth(DEPTH);
    const icon = (key: string) =>
      scene.add.image(0, 0, key).setDisplaySize(ICON, ICON).setScrollFactor(0).setDepth(DEPTH);

    this.scoreLabel = text(24, this.y(36), 20).setText('SCORE');
    this.texts = {
      score: text(24, this.y(70), 40),
      goal: text(width / 2 + 6, this.y(56), 40),
      timer: text(width / 2 + 6, this.y(116), 36),
      level: text(width - 24, this.y(150), 28, 1),
    };
    this.goalIcon = icon(HEART).setVisible(false);
    this.clock = icon(this.art.clock ?? CLOCK).setVisible(false);
    this.flag = icon(this.art.flag ?? FLAG).setVisible(false);

    // End screen: dim the game, show a card with the result and "play again".
    const shade = scene.add.rectangle(0, 0, width, height, 0x0b0a1a, 0.7).setOrigin(0);
    const cardW = Math.min(width - 60, 560);
    const cardH = 420;
    const card = scene.add.graphics();
    card.fillStyle(0x2b2950, 1);
    card.fillRoundedRect((width - cardW) / 2, (height - cardH) / 2, cardW, cardH, 36);
    card.lineStyle(6, 0xffd43b, 1);
    card.strokeRoundedRect((width - cardW) / 2, (height - cardH) / 2, cardW, cardH, 36);
    this.endTitle = text(width / 2, height / 2 - 140, 64, 0.5);
    this.endSubtitle = text(width / 2, height / 2 - 72, 32, 0.5);
    this.endScore = text(width / 2, height / 2 - 10, 40, 0.5);
    const button = scene.add.graphics();
    const bw = Math.min(cardW - 80, 380);
    const by = height / 2 + 60;
    button.fillStyle(0x51cf66, 1);
    button.fillRoundedRect((width - bw) / 2, by, bw, 100, 50);
    // A "play" triangle, so the button reads without words.
    button.fillStyle(0xffffff, 1);
    const tx = (width - bw) / 2 + 60;
    button.fillTriangle(tx, by + 28, tx, by + 72, tx + 38, by + 50);
    const again = text(width / 2 + 30, by + 50, 40, 0.5).setText('Play again');
    this.end = scene.add
      .container(0, 0, [shade, card, this.endTitle, this.endScore, button, again, this.endSubtitle])
      .setScrollFactor(0)
      .setDepth(DEPTH + 1)
      .setVisible(false);

    this.peekBadge = text(width / 2, this.y(170), 26, 0.5)
      .setColor('#ffd43b')
      .setVisible(false);

    // Message banner (scene intros and `say`), below the HUD.
    this.bannerBox = scene.add.graphics();
    this.bannerText = text(width / 2, this.y(240), 34, 0.5).setWordWrapWidth(width - 120);
    this.banner = scene.add
      .container(0, 0, [this.bannerBox, this.bannerText])
      .setScrollFactor(0)
      .setDepth(DEPTH)
      .setVisible(false);
  }

  /** HUD y position: measured from the top, or mirrored from the bottom. */
  private y(fromTop: number): number {
    return this.at === 'bottom' ? this.screenHeight - fromTop : fromTop;
  }

  private makeIcons(): void {
    const { textures } = this.scene;
    const g = this.scene.make.graphics({}, false);
    if (!textures.exists(HEART)) {
      drawHeart(g, 64, 0xff4d6d, 1);
      g.generateTexture(HEART, 64, 64);
      g.clear();
      drawHeart(g, 64, 0xffffff, 0.25);
      g.generateTexture(HEART_EMPTY, 64, 64);
      g.clear();
      g.fillStyle(0xffffff, 1);
      g.fillCircle(32, 34, 28);
      g.fillStyle(0x339af0, 1);
      g.fillCircle(32, 34, 22);
      g.lineStyle(5, 0xffffff, 1);
      g.lineBetween(32, 34, 32, 18);
      g.lineBetween(32, 34, 44, 40);
      g.generateTexture(CLOCK, 64, 64);
      g.clear();
      g.fillStyle(0xffffff, 1);
      g.fillRect(14, 6, 6, 54);
      g.fillStyle(0xff922b, 1);
      g.fillTriangle(20, 8, 58, 20, 20, 34);
      g.generateTexture(FLAG, 64, 64);
    }
    g.destroy();
  }

  /** Redraws when something changed. */
  update(model: HudModel): void {
    const key = JSON.stringify(model);
    if (key === this.lastKey) return;
    this.lastKey = key;
    const { width } = this.scene.scale;

    this.texts.score.setText(String(model.score));

    // Hearts, right-aligned at the top.
    const lives = model.lives;
    const count = lives?.max ?? 0;
    while (this.hearts.length < count) {
      this.hearts.push(
        this.scene.add
          .image(0, 0, this.art.heart ?? HEART)
          .setDisplaySize(ICON, ICON)
          .setScrollFactor(0)
          .setDepth(DEPTH),
      );
    }
    this.hearts.forEach((heart, i) => {
      const visible = lives !== null && i < count;
      heart.setVisible(visible);
      if (!visible || !lives) return;
      if (this.art.heart) {
        // Real heart art: lost lives are the same picture, faded.
        heart.setTexture(this.art.heart).setAlpha(i < lives.left ? 1 : 0.3);
      } else {
        heart.setTexture(i < lives.left ? HEART : HEART_EMPTY);
      }
      heart.setDisplaySize(ICON, ICON);
      heart.setPosition(width - 24 - ICON / 2 - (count - 1 - i) * (ICON + 6), this.y(56));
    });

    // Goal progress with the target's own icon.
    const goal = model.goal;
    const goalTexture = goal && goal.kind !== 'score' ? this.entityTexture(goal.entity) : undefined;
    this.goalIcon.setVisible(goalTexture !== undefined);
    if (goalTexture)
      this.goalIcon
        .setTexture(goalTexture)
        // As big as fits: a picture keeps its own proportions.
        .setScale(ICON / Math.max(this.goalIcon.width, this.goalIcon.height))
        .setPosition(width / 2 - 30, this.y(56));
    this.texts.goal.setVisible(goal !== null);
    if (goal) {
      this.texts.goal.setText(
        goal.kind === 'score'
          ? `${goal.done} / ${goal.target} pts`
          : `${goal.done} / ${goal.target}`,
      );
      this.texts.goal.setX(goalTexture ? width / 2 + 6 : width / 2 - 60);
    }

    // Countdown, below the goal.
    this.clock.setVisible(model.timer !== null).setPosition(width / 2 - 30, this.y(116));
    this.texts.timer.setVisible(model.timer !== null);
    if (model.timer) this.texts.timer.setText(String(model.timer.seconds));

    // Level number, under the hearts.
    this.texts.level.setVisible(model.level !== null);
    if (model.level) this.texts.level.setText(`${model.level.number} / ${model.level.count}`);
    // The flag sits just left of the right-aligned level text.
    this.flag
      .setVisible(model.level !== null)
      .setPosition(width - 24 - this.texts.level.width - ICON / 2 - 4, this.y(150));

    this.banner.setVisible(model.message !== null && model.end === null);
    if (model.message !== null) {
      this.bannerText.setText(model.message);
      const w = Math.min(width - 60, this.bannerText.width + 60);
      const h = this.bannerText.height + 30;
      this.bannerBox.clear();
      this.bannerBox.fillStyle(0x1b1a2e, 0.8);
      this.bannerBox.fillRoundedRect((width - w) / 2, this.y(240) - h / 2, w, h, 24);
    }

    // Active power-ups: a colored dot and the seconds left, under the level.
    model.powerUps.forEach((p, i) => {
      let chip = this.chips[i];
      if (!chip) {
        chip = {
          dot: this.scene.add.circle(0, 0, 14).setScrollFactor(0).setDepth(DEPTH),
          label: this.scene.add
            .text(0, 0, '', {
              fontFamily: FONT,
              fontSize: '26px',
              fontStyle: 'bold',
              color: '#ffffff',
              stroke: '#1b1a2e',
              strokeThickness: 4,
            })
            .setOrigin(0, 0.5)
            .setScrollFactor(0)
            .setDepth(DEPTH),
        };
        this.chips.push(chip);
      }
      const y = this.y(200);
      const x = width - 24 - (model.powerUps.length - i) * 84;
      chip.dot
        .setPosition(x + 14, y)
        .setFillStyle(POWER_UP_COLORS[p.effect] ?? 0xffffff)
        .setVisible(true);
      chip.label
        .setPosition(x + 34, y)
        .setText(String(p.seconds))
        .setVisible(true);
    });
    for (const chip of this.chips.slice(model.powerUps.length)) {
      chip.dot.setVisible(false);
      chip.label.setVisible(false);
    }

    this.peekBadge.setVisible(model.peek !== null && model.end === null);
    if (model.peek)
      this.peekBadge.setText(
        model.peek.seconds === null ? 'SNEAK PEEK' : `SNEAK PEEK  ${model.peek.seconds}`,
      );

    this.end.setVisible(model.end !== null);
    if (model.end) {
      this.endTitle.setText(model.end.title).setColor(model.end.won ? '#ffd43b' : '#ffffff');
      this.endScore.setText(`Score: ${model.end.score}`);
      this.endSubtitle.setText(model.end.subtitle);
    }
    this.scoreLabel.setVisible(true);
  }
}
