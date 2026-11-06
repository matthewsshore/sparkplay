import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { beepPitch, MUSIC_VOLUME, SFX_VOLUME, Sounds } from './sound.js';

/** A fake Web Audio context that records what was played. */
class FakeContext {
  static last: FakeContext | undefined;
  state: 'suspended' | 'running' | 'closed' = 'suspended';
  currentTime = 0;
  destination = {};
  started: {
    kind: 'buffer' | 'beep';
    loop?: boolean;
    volume?: number | undefined;
    pitch?: number;
  }[] = [];
  constructor() {
    FakeContext.last = this;
  }
  resume() {
    this.state = 'running';
    return Promise.resolve();
  }
  close() {
    this.state = 'closed';
    return Promise.resolve();
  }
  decodeAudioData(data: ArrayBuffer) {
    return Promise.resolve({ length: data.byteLength });
  }
  createGain() {
    const node = {
      gain: { value: 1, setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
      connect: () => node,
    };
    return node;
  }
  createBufferSource() {
    const source = {
      buffer: undefined as unknown,
      loop: false,
      gainNode: undefined as { gain: { value: number } } | undefined,
      connect: (gain: { gain: { value: number } }) => {
        source.gainNode = gain;
      },
      start: () =>
        this.started.push({
          kind: 'buffer',
          loop: source.loop,
          volume: source.gainNode?.gain.value,
        }),
      stop: vi.fn(),
    };
    return source;
  }
  createOscillator() {
    const osc = {
      type: 'sine',
      frequency: { value: 0 },
      connect: () => undefined,
      start: () => this.started.push({ kind: 'beep', pitch: osc.frequency.value }),
      stop: vi.fn(),
    };
    return osc;
  }
}

const slots = [
  { slot: 'ding', source: 'audio', url: 'sounds/ding.m4a' },
  { slot: 'tune', source: 'audio', url: 'sounds/tune.m4a' },
  { slot: 'ouch', source: 'silent' },
] as const;

let target: EventTarget;
beforeEach(() => {
  vi.stubGlobal('AudioContext', FakeContext);
  vi.stubGlobal(
    'fetch',
    vi.fn(() =>
      Promise.resolve({ ok: true, arrayBuffer: () => Promise.resolve(new ArrayBuffer(8)) }),
    ),
  );
  target = new EventTarget();
});
afterEach(() => vi.unstubAllGlobals());

async function unlocked(): Promise<{ sounds: Sounds; ctx: FakeContext }> {
  const sounds = new Sounds(slots, target);
  await sounds.load();
  target.dispatchEvent(new Event('pointerdown'));
  await Promise.resolve();
  await Promise.resolve();
  return { sounds, ctx: FakeContext.last! };
}

describe('Sounds (3D games)', () => {
  it('stays silent until the first tap or key press', async () => {
    const sounds = new Sounds(slots, target);
    await sounds.load();
    sounds.play('ding');
    expect(FakeContext.last!.started).toEqual([]);
  });

  it('plays pack sounds, and a beep for slots without a file', async () => {
    const { sounds, ctx } = await unlocked();
    sounds.play('ding');
    sounds.play('ouch');
    expect(ctx.started).toEqual([
      { kind: 'buffer', loop: false, volume: SFX_VOLUME },
      { kind: 'beep', pitch: beepPitch('ouch') },
    ]);
  });

  it('loops music, starting it on the first tap if a scene asked earlier', async () => {
    const sounds = new Sounds(slots, target);
    await sounds.load();
    sounds.playMusic('tune');
    expect(FakeContext.last!.started).toEqual([]);
    target.dispatchEvent(new Event('keydown'));
    await Promise.resolve();
    await Promise.resolve();
    expect(FakeContext.last!.started).toEqual([
      { kind: 'buffer', loop: true, volume: MUSIC_VOLUME },
    ]);
    sounds.playMusic('tune'); // Already playing: not restarted.
    expect(FakeContext.last!.started).toHaveLength(1);
  });

  it('falls back to beeps when a file fails to load', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve({ ok: false, status: 404 })),
    );
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { sounds, ctx } = await unlocked();
    sounds.play('ding');
    expect(ctx.started).toEqual([{ kind: 'beep', pitch: beepPitch('ding') }]);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('slot "ding"'));
  });

  it('gives each slot its own beep pitch', () => {
    expect(new Set(['ding', 'ouch', 'boing', 'zap'].map(beepPitch)).size).toBeGreaterThan(1);
  });
});
