/**
 * Sound for 3D games, with Web Audio: the 3D counterpart of the sound part of
 * `phaser/effects.ts`. Pack audio plays when it has loaded; a slot with no file plays a short
 * beep whose pitch comes from its name; each scene's music loops. Browsers only allow sound
 * after the first tap or key press, so the audio context starts then. Output only; never
 * affects the game.
 */
import type { ResolvedSlot } from '../assets/asset-pack.js';
import { hashString } from '../assets/placeholders.js';

/** Volumes, as in 2D games. */
export const SFX_VOLUME = 0.6;
export const MUSIC_VOLUME = 0.4;

/** The pitch of a slot's placeholder beep (Hz): each slot sounds different. */
export function beepPitch(slot: string): number {
  return 330 + (hashString(slot) % 8) * 70;
}

export class Sounds {
  private ctx: AudioContext | undefined;
  private readonly buffers = new Map<string, AudioBuffer>();
  private music: AudioBufferSourceNode | undefined;
  private musicSlot: string | undefined;
  private wantedMusic: string | undefined;
  private readonly unlock = () => {
    void this.context()
      ?.resume()
      .then(() => {
        // Music asked for before the first tap starts now.
        if (this.wantedMusic !== undefined && this.musicSlot === undefined)
          this.playMusic(this.wantedMusic);
      });
  };

  constructor(
    private readonly slots: readonly ResolvedSlot[],
    private readonly target: EventTarget = globalThis,
  ) {
    for (const type of ['pointerdown', 'keydown', 'touchstart']) {
      target.addEventListener(type, this.unlock, { passive: true });
    }
  }

  private context(): AudioContext | undefined {
    if (this.ctx) return this.ctx;
    const Ctor = (globalThis as { AudioContext?: typeof AudioContext }).AudioContext;
    if (!Ctor) return undefined;
    this.ctx = new Ctor();
    return this.ctx;
  }

  /** Loads every pack sound (same-site files only). Failures fall back to beeps. */
  load(): Promise<void> {
    const ctx = this.context();
    if (!ctx) return Promise.resolve();
    const audio = this.slots.filter(
      (s): s is Extract<ResolvedSlot, { source: 'audio' }> => s.source === 'audio',
    );
    return Promise.all(
      audio.map((s) =>
        fetch(s.url)
          .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
          .then((data) => ctx.decodeAudioData(data))
          .then((buffer) => {
            this.buffers.set(s.slot, buffer);
          })
          .catch(() => {
            console.warn(`Sparkplay: couldn't load the sound for slot "${s.slot}"; using a beep.`);
          }),
      ),
    ).then(() => undefined);
  }

  /** Plays a sound effect; the same slot many times in one frame should be passed once. */
  play(slot: string): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    const buffer = this.buffers.get(slot);
    const gain = ctx.createGain();
    gain.connect(ctx.destination);
    if (buffer) {
      gain.gain.value = SFX_VOLUME;
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(gain);
      source.start();
      return;
    }
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.value = beepPitch(slot);
    const now = ctx.currentTime;
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    osc.connect(gain);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  /** Loops a scene's music (no placeholder music: a slot with no file stays silent). */
  playMusic(slot: string): void {
    this.wantedMusic = slot;
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return; // Starts on the first tap.
    if (this.musicSlot === slot && this.music) return;
    this.music?.stop();
    this.music = undefined;
    this.musicSlot = slot;
    const buffer = this.buffers.get(slot);
    if (!buffer) return;
    const gain = ctx.createGain();
    gain.gain.value = MUSIC_VOLUME;
    gain.connect(ctx.destination);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.connect(gain);
    source.start();
    this.music = source;
  }

  destroy(): void {
    for (const type of ['pointerdown', 'keydown', 'touchstart']) {
      this.target.removeEventListener(type, this.unlock);
    }
    this.music?.stop();
    void this.ctx?.close();
  }
}
