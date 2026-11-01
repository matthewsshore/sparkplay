/**
 * Draws the world with Phaser. The world is stepped by the fixed-step loop; this scene
 * only feeds it real frame time and mirrors entity positions onto display objects.
 */
import * as Phaser from 'phaser';
import type { FixedStepLoop } from '../runtime/loop.js';
import type { World } from '../runtime/world.js';

/** Fill color for image slots with no placeholder color, by slot kind. */
const KIND_COLORS: Readonly<Record<string, number>> = {
  hero: 0x4dabf7,
  enemy: 0xff6b6b,
  collectible: 0xffd43b,
  hazard: 0x845ef7,
  terrain: 0x8d6e63,
  background: 0x343a40,
  ui: 0xdee2e6,
};
const FALLBACK_COLOR = 0xadb5bd;

export class RuntimeScene extends Phaser.Scene {
  private readonly sprites = new Map<number, Phaser.GameObjects.Rectangle>();
  private shownSceneIndex = -1;

  constructor(
    private readonly world: World,
    private readonly loop: FixedStepLoop,
  ) {
    super('sparkplay-runtime');
  }

  create(): void {
    this.sync();
  }

  override update(_time: number, deltaMs: number): void {
    this.loop.advance(deltaMs);
    this.sync();
  }

  private sync(): void {
    if (this.shownSceneIndex !== this.world.sceneIndex) {
      this.shownSceneIndex = this.world.sceneIndex;
      const { width, height } = this.world.sceneSize;
      this.cameras.main.setBounds(0, 0, width, height);
    }

    const alive = new Set<number>();
    for (const entity of this.world.liveEntities) {
      const template = this.world.manifest.entities[entity.entity];
      if (template?.asset === undefined) continue; // Invisible, e.g. a spawner.
      alive.add(entity.id);
      let sprite = this.sprites.get(entity.id);
      if (!sprite) {
        sprite = this.add.rectangle(
          0,
          0,
          entity.width,
          entity.height,
          this.colorOf(template.asset),
        );
        this.sprites.set(entity.id, sprite);
      }
      sprite.setPosition(entity.x, entity.y);
      sprite.setSize(entity.width, entity.height);
    }
    for (const [id, sprite] of this.sprites) {
      if (!alive.has(id)) {
        sprite.destroy();
        this.sprites.delete(id);
      }
    }
  }

  private colorOf(slotId: string): number {
    const slot = this.world.manifest.assets[slotId];
    if (slot && 'placeholder' in slot && slot.placeholder) {
      return Number.parseInt(slot.placeholder.color.slice(1), 16);
    }
    return (slot && KIND_COLORS[slot.kind]) ?? FALLBACK_COLOR;
  }
}
