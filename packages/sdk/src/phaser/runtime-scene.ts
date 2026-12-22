/**
 * Draws the world with Phaser. Each frame it hands real frame time to `onFrame` (which
 * polls input and runs the fixed-step loop), then mirrors entity positions onto sprites.
 *
 * Every image slot becomes a texture named `slot:<id>`: real art from the asset pack when
 * there is some, otherwise a placeholder shape (see `assets/placeholders.ts`).
 */
import Phaser from './vendor/phaser-sparkplay.js';
import type { ResolvedSlot } from '../assets/asset-pack.js';
import {
  BACKGROUND_TILE,
  backgroundDots,
  colorToNumber,
  darken,
  isImageSlot,
  lighten,
  placeholderFor,
  shapePoints,
  textureSizeFor,
} from '../assets/placeholders.js';
import { fitPicture } from '../assets/picture-fit.js';
import { hudModel } from '../hud/hud-model.js';
import type { World } from '../runtime/world.js';
import type { GameSession } from '../session.js';
import type { ScreenButton } from '../input/buttons.js';
import { Effects } from './effects.js';
import { groundFillColor } from '../ground-fill.js';
import { Hud, HUD_ART_SLOTS, type HudArt } from './hud.js';

/** Texture key for an image slot. */
export const slotTexture = (slot: string) => `slot:${slot}`;
/** Texture key for a placeholder background's see-through pattern (layers after the first). */
const patternTexture = (slot: string) => `slot:${slot}:pattern`;

/** An entity on screen, and how far below its middle the picture is drawn. */
interface EntitySprite {
  object: Phaser.GameObjects.Image | Phaser.GameObjects.TileSprite;
  offsetY: number;
}

interface BackgroundLayer {
  sprite: Phaser.GameObjects.TileSprite;
  parallax: number;
}

export class RuntimeScene extends Phaser.Scene {
  private readonly sprites = new Map<number, EntitySprite>();
  private backgrounds: BackgroundLayer[] = [];
  private groundFill: Phaser.GameObjects.Rectangle | undefined;
  /** Slots drawn with a real picture that isn't ground (`fitPicture`). */
  private readonly pictures = new Set<string>();
  private shownSceneIndex = -1;
  private shownGeneration = -1;
  private hud: Hud | undefined;
  private effects: Effects | undefined;

  constructor(
    private readonly session: GameSession,
    private readonly onFrame: (deltaMs: number) => void,
    private readonly slots: readonly ResolvedSlot[],
    private readonly buttons: readonly ScreenButton[] = [],
    /** Sneak-peek sketch style: pencil outlines, and real art in grayscale. */
    private readonly sketch = false,
  ) {
    super('sparkplay-runtime');
  }

  /** The current world (replaced when the kid plays again). */
  private get world(): World {
    return this.session.world;
  }

  preload(): void {
    for (const resolved of this.slots) {
      if (resolved.source === 'image') this.load.image(slotTexture(resolved.slot), resolved.url);
    }
    Effects.preload(this, this.slots);
  }

  create(): void {
    for (const resolved of this.slots) {
      const slot = resolved.slot;
      if (!isImageSlot(this.world.manifest.assets[slot]!)) continue;
      if (this.textures.exists(slotTexture(slot))) {
        if (resolved.source === 'image' && this.world.manifest.assets[slot].kind !== 'terrain')
          this.pictures.add(slot);
        continue;
      }
      // Missing art (none in the pack, or it failed to load or decode) falls back to a placeholder.
      if (resolved.source === 'image') {
        console.warn(`Sparkplay: couldn't load art for slot "${slot}"; using a placeholder.`);
      }
      this.makePlaceholder(slot);
    }
    // HUD icons use real art only when an asset pack filled the hud-* ui slots.
    const art: HudArt = {};
    for (const [key, slot] of Object.entries(HUD_ART_SLOTS) as [keyof HudArt, string][]) {
      const filled = this.slots.some((r) => r.slot === slot && r.source === 'image');
      if (filled && this.textures.exists(slotTexture(slot))) art[key] = slotTexture(slot);
    }
    this.hud = new Hud(
      this,
      (entity) => {
        const asset = this.world.manifest.entities[entity]?.asset;
        return asset === undefined ? undefined : slotTexture(asset);
      },
      { at: this.world.manifest.hud?.at ?? 'top', art },
    );
    this.effects = new Effects(this);
    if (this.sketch && this.slots.some((s) => s.source === 'image')) {
      // Real art in a sneak peek is shown in grayscale (WebGL only).
      this.cameras.main.postFX?.addColorMatrix().grayscale();
    }
    this.drawButtons();
    this.sync();
  }

  override update(): void {
    // Phaser's `delta` argument is smoothed and capped, which slows the game down on slow
    // devices. The fixed-step loop needs the real frame time.
    this.onFrame(this.game.loop.rawDelta);
    this.effects?.play(this.world.drainEvents());
    this.sync();
  }

  /** See-through on-screen buttons with an arrow (or a dot for the action button). */
  private drawButtons(): void {
    for (const b of this.buttons) {
      const g = this.add.graphics().setScrollFactor(0).setDepth(9000);
      g.fillStyle(0xffffff, 0.18);
      g.fillCircle(b.x, b.y, b.radius);
      g.lineStyle(4, 0xffffff, 0.5);
      g.strokeCircle(b.x, b.y, b.radius);
      g.fillStyle(0xffffff, 0.75);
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
        g.fillTriangle(
          b.x + tri[0]![0],
          b.y + tri[0]![1],
          b.x + tri[1]![0],
          b.y + tri[1]![1],
          b.x + tri[2]![0],
          b.y + tri[2]![1],
        );
      } else {
        g.fillCircle(b.x, b.y, a * 0.9);
      }
    }
  }

  private makePlaceholder(slot: string): void {
    const def = this.world.manifest.assets[slot]!;
    const { shape, color } = placeholderFor(slot, def);
    const g = this.make.graphics({}, false);

    if (this.sketch) {
      this.makeSketch(g, slot, def.kind === 'background', color, shape);
      return;
    }

    if (def.kind === 'background') {
      // Solid tile with soft dots for the back layer...
      g.fillStyle(colorToNumber(color));
      g.fillRect(0, 0, BACKGROUND_TILE, BACKGROUND_TILE);
      this.drawDots(g, slot, lighten(color, 0.25), 0.5);
      g.generateTexture(slotTexture(slot), BACKGROUND_TILE, BACKGROUND_TILE);
      // ...and dots only, so layers in front stay see-through.
      g.clear();
      this.drawDots(g, slot, lighten(color, 0.45), 0.8);
      g.generateTexture(patternTexture(slot), BACKGROUND_TILE, BACKGROUND_TILE);
      g.destroy();
      return;
    }

    const { width, height } = textureSizeFor(this.world.manifest, slot);
    const outline = Math.max(2, Math.round(Math.min(width, height) * 0.06));
    const inset = outline / 2;
    const w = width - outline;
    const h = height - outline;
    g.fillStyle(colorToNumber(color));
    g.lineStyle(outline, colorToNumber(darken(color, 0.35)));
    if (shape === 'circle') {
      g.fillEllipse(width / 2, height / 2, w, h);
      g.strokeEllipse(width / 2, height / 2, w, h);
    } else if (shape === 'rect') {
      const radius = Math.min(w, h) * 0.15;
      g.fillRoundedRect(inset, inset, w, h, radius);
      g.strokeRoundedRect(inset, inset, w, h, radius);
    } else {
      const points = shapePoints(shape, w, h).map((p) => ({ x: p.x + inset, y: p.y + inset }));
      g.fillPoints(points, true);
      g.strokePoints(points, true);
    }
    g.generateTexture(slotTexture(slot), width, height);
    g.destroy();
  }

  /** Sneak-peek look: graph paper backgrounds and colored pencil outlines with a light tint. */
  private makeSketch(
    g: Phaser.GameObjects.Graphics,
    slot: string,
    background: boolean,
    color: string,
    shape: ReturnType<typeof placeholderFor>['shape'],
  ): void {
    if (background) {
      const tile = BACKGROUND_TILE;
      g.fillStyle(0x23232e, 1);
      g.fillRect(0, 0, tile, tile);
      g.lineStyle(1, 0xffffff, 0.08);
      for (let i = 0; i <= tile; i += 32) {
        g.lineBetween(i, 0, i, tile);
        g.lineBetween(0, i, tile, i);
      }
      g.generateTexture(slotTexture(slot), tile, tile);
      g.clear();
      g.generateTexture(patternTexture(slot), tile, tile); // Later layers: nothing (paper only).
      g.destroy();
      return;
    }
    const { width, height } = textureSizeFor(this.world.manifest, slot);
    const pad = 4;
    const w = width - pad * 2;
    const h = height - pad * 2;
    const points =
      shape === 'circle'
        ? Array.from({ length: 24 }, (_, i) => ({
            x: width / 2 + Math.cos((i / 24) * Math.PI * 2) * (w / 2),
            y: height / 2 + Math.sin((i / 24) * Math.PI * 2) * (h / 2),
          }))
        : shape === 'rect'
          ? [
              { x: pad, y: pad },
              { x: pad + w, y: pad },
              { x: pad + w, y: pad + h },
              { x: pad, y: pad + h },
            ]
          : shapePoints(shape, w, h).map((p) => ({ x: p.x + pad, y: p.y + pad }));
    // Pencil outlines in the slot's own color (as in the sneak peek design), over a light
    // tint, so a hazard still reads as a hazard: lava stays orange, coins stay gold.
    const pencil = colorToNumber(lighten(color, 0.1));
    g.fillStyle(colorToNumber(color), 0.32);
    g.fillPoints(points, true);
    // Two slightly offset strokes look hand-drawn.
    g.lineStyle(3, pencil, 1);
    g.strokePoints(points, true);
    g.lineStyle(2, pencil, 0.5);
    g.strokePoints(
      points.map((p, i) => ({ x: p.x + (i % 2 ? 1.5 : -1.5), y: p.y + (i % 3 ? 1 : -1) })),
      true,
    );
    g.generateTexture(slotTexture(slot), width, height);
    g.destroy();
  }

  private drawDots(g: Phaser.GameObjects.Graphics, slot: string, color: string, alpha: number) {
    g.fillStyle(colorToNumber(color), alpha);
    for (const dot of backgroundDots(slot)) g.fillCircle(dot.x, dot.y, dot.r);
  }

  /** Builds the current scene's background layers, back to front. */
  private showBackground(): void {
    for (const layer of this.backgrounds) layer.sprite.destroy();
    const { width, height } = this.scale;
    this.backgrounds = (this.world.scene.background ?? []).map((layer, index) => {
      const usePattern = index > 0 && this.textures.exists(patternTexture(layer.slot));
      const key = usePattern ? patternTexture(layer.slot) : slotTexture(layer.slot);
      const sprite = this.add
        .tileSprite(0, 0, width, height, key)
        .setOrigin(0)
        .setScrollFactor(0)
        .setDepth(-1000 + index);
      return { sprite, parallax: layer.parallax ?? (index === 0 ? 0 : 0.5) };
    });
  }

  /**
   * Sizes an entity's sprite to its box: a placeholder, or terrain, fills it; a real picture
   * keeps close to its own proportions, and repeats along a strip (`fitPicture`).
   */
  private fit(sprite: EntitySprite, slot: string, box: { width: number; height: number }): void {
    if (!this.pictures.has(slot)) {
      sprite.object.setDisplaySize(box.width, box.height);
      return;
    }
    const key = slotTexture(slot);
    const { width, height } = this.textures.getFrame(key);
    const fit = fitPicture(box, { width, height });
    const strip = fit.across > 1 || fit.down > 1;
    if (strip !== sprite.object instanceof Phaser.GameObjects.TileSprite) {
      sprite.object.destroy();
      sprite.object = strip ? this.add.tileSprite(0, 0, 1, 1, key) : this.add.image(0, 0, key);
    }
    sprite.offsetY = fit.offsetY;
    if (sprite.object instanceof Phaser.GameObjects.TileSprite)
      sprite.object
        .setSize(fit.width, fit.height)
        .setTileScale(fit.width / fit.across / width, fit.height / fit.down / height);
    else sprite.object.setDisplaySize(fit.width, fit.height);
  }

  private sync(): void {
    if (this.shownGeneration !== this.session.generation) {
      // Play again: a new world whose entity ids start over.
      this.shownGeneration = this.session.generation;
      for (const { object } of this.sprites.values()) object.destroy();
      this.sprites.clear();
      this.shownSceneIndex = -1;
    }
    if (this.shownSceneIndex !== this.world.sceneIndex) {
      this.shownSceneIndex = this.world.sceneIndex;
      const { width, height } = this.world.sceneSize;
      // Side-on games may look below the scene (GROUND_BAND); that strip is more ground.
      const band = this.world.groundBand;
      this.cameras.main.setBounds(0, 0, width, height + band);
      this.showBackground();
      this.groundFill?.destroy();
      this.groundFill = undefined;
      if (band > 0) {
        const color = this.sketch
          ? '#2c2c38'
          : groundFillColor(this.world.manifest, this.world.liveEntities);
        this.groundFill = this.add
          .rectangle(0, height, width, band, colorToNumber(color))
          .setOrigin(0)
          .setDepth(-500);
      }
    }
    const camera = this.cameras.main;
    // The world owns the camera (deterministic); Phaser just shows that view.
    camera.setScroll(this.world.camera.x, this.world.camera.y);
    for (const { sprite, parallax } of this.backgrounds) {
      sprite.setTilePosition(camera.scrollX * parallax, camera.scrollY * parallax);
    }

    const alive = new Set<number>();
    for (const entity of this.world.liveEntities) {
      const template = this.world.manifest.entities[entity.entity];
      if (template?.asset === undefined) continue; // Invisible, e.g. a spawner.
      alive.add(entity.id);
      let sprite = this.sprites.get(entity.id);
      if (!sprite) {
        sprite = { object: this.add.image(0, 0, slotTexture(template.asset)), offsetY: 0 };
        this.sprites.set(entity.id, sprite);
      }
      this.fit(sprite, template.asset, entity);
      sprite.object.setPosition(entity.x, entity.y + sprite.offsetY);
    }
    for (const [id, sprite] of this.sprites) {
      if (!alive.has(id)) {
        sprite.object.destroy();
        this.sprites.delete(id);
      }
    }
    this.hud?.update(hudModel(this.world.getState(), this.world.manifest));
  }
}
