/**
 * Plays what the world emits each step: sounds (pack audio, or a short synthesized beep when a
 * slot has no file), looping music, and sparkle bursts. Output only; never affects the game.
 */
import Phaser from './vendor/phaser-sparkplay.js';
import type { ResolvedSlot } from '../assets/asset-pack.js';
import { hashString } from '../assets/placeholders.js';
import type { WorldEvents } from '../runtime/world.js';

const SPARK = 'fx:spark';
export const soundKey = (slot: string) => `audio:${slot}`;

export class Effects {
  private readonly emitter: Phaser.GameObjects.Particles.ParticleEmitter;
  private music: Phaser.Sound.BaseSound | undefined;
  private musicSlot: string | undefined;

  constructor(private readonly scene: Phaser.Scene) {
    if (!scene.textures.exists(SPARK)) {
      const g = scene.make.graphics({}, false);
      g.fillStyle(0xffffff, 1);
      g.fillCircle(6, 6, 6);
      g.generateTexture(SPARK, 12, 12);
      g.destroy();
    }
    this.emitter = scene.add.particles(0, 0, SPARK, {
      speed: { min: 80, max: 240 },
      lifespan: 450,
      scale: { start: 1, end: 0 },
      emitting: false,
    });
    this.emitter.setDepth(5000);
  }

  /** Queues pack audio for loading (call from the scene's preload). */
  static preload(scene: Phaser.Scene, slots: readonly ResolvedSlot[]): void {
    for (const s of slots) if (s.source === 'audio') scene.load.audio(soundKey(s.slot), s.url);
  }

  play(events: WorldEvents): void {
    for (const burst of events.bursts) {
      this.emitter.setParticleTint(Number.parseInt(burst.color.slice(1), 16));
      this.emitter.explode(12, burst.x, burst.y);
    }
    // The same sound many times in one frame plays once.
    for (const slot of new Set(events.sounds)) this.playSound(slot);
    if (events.music !== undefined && events.music !== this.musicSlot) this.playMusic(events.music);
  }

  private playSound(slot: string): void {
    const key = soundKey(slot);
    if (this.scene.cache.audio.exists(key)) {
      this.scene.sound.play(key, { volume: 0.6 });
      return;
    }
    this.beep(slot);
  }

  /** A short tone whose pitch comes from the slot name, so each placeholder sound differs. */
  private beep(slot: string): void {
    const manager = this.scene.sound;
    if (!(manager instanceof Phaser.Sound.WebAudioSoundManager)) return;
    const ctx = manager.context;
    if (ctx.state !== 'running') return; // Audio starts after the first tap or key press.
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.value = 330 + (hashString(slot) % 8) * 70;
    const now = ctx.currentTime;
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    osc.connect(gain).connect(manager.destination);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  private playMusic(slot: string): void {
    this.music?.stop();
    this.music = undefined;
    this.musicSlot = slot;
    const key = soundKey(slot);
    if (!this.scene.cache.audio.exists(key)) return; // No placeholder music: silence.
    this.music = this.scene.sound.add(key, { loop: true, volume: 0.4 });
    this.music.play();
  }
}
