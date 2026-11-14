import { describe, expect, it } from 'vitest';
import { MOODS, renderMusic, SAMPLE_RATE, wavBytes } from './lib/music.ts';

describe('generated music', () => {
  it('renders a 16-bar loop at a steady level, the same every time', { timeout: 30_000 }, () => {
    const a = renderMusic('fast');
    // 16 bars of 4 beats at 150 BPM.
    expect(a.seconds).toBeCloseTo((16 * 4 * 60) / 150, 2);
    expect(a.samples.length).toBe(Math.round(a.seconds * SAMPLE_RATE));
    let peak = 0;
    for (const v of a.samples) peak = Math.max(peak, Math.abs(v));
    expect(peak).toBeCloseTo(0.9, 3);
    const b = renderMusic('fast');
    expect(b.samples.subarray(0, 50_000)).toEqual(a.samples.subarray(0, 50_000));
  });

  it('has a track for every mood the sound catalog uses', () => {
    expect(MOODS).toEqual(['happy', 'adventure', 'spooky', 'space', 'calm', 'fast']);
  });

  it('writes mono 16-bit WAV files', () => {
    const wav = wavBytes(new Float32Array([0, 0.5, -1, 1]));
    expect(wav.toString('ascii', 0, 4)).toBe('RIFF');
    expect(wav.readUInt16LE(22)).toBe(1);
    expect(wav.readUInt32LE(24)).toBe(SAMPLE_RATE);
    expect(wav.readUInt32LE(40)).toBe(8);
    expect(wav.readInt16LE(44 + 4)).toBe(-32767);
  });
});
