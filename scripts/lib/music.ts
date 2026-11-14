/**
 * Music made for Sparkplay games: short chiptune-style loops, one per mood, written by code
 * (no samples, no model calls), so every track is original and free to use. Each loop is 16
 * bars: 8 bars of groove, then 8 with a melody, and it loops without a seam (the tail that
 * rings past the end is folded back onto the start).
 *
 * `renderMusic` returns raw samples; `scripts/music.ts` encodes them to M4A in
 * `assets/sounds/music/`. The same mood always renders the same track.
 */

export const SAMPLE_RATE = 44100;

export const MOODS = ['happy', 'adventure', 'spooky', 'space', 'calm', 'fast'] as const;
export type Mood = (typeof MOODS)[number];

/** A chord: bass root and three upper tones (MIDI note numbers). */
type Chord = readonly [root: number, tones: readonly [number, number, number]];

interface MoodStyle {
  bpm: number;
  /** Four chords, one per bar, repeated. */
  chords: readonly Chord[];
  /** Notes the melody may use (one octave, MIDI). */
  scale: readonly number[];
  /** Arpeggio notes per bar (8 or 16), its pulse width and loudness. */
  arp: { perBar: 8 | 16; duty: number; gain: number };
  /** Bass pattern: semitones above the chord root for each eighth note (null = rest). */
  bass: readonly (number | null)[];
  drums: { kick: readonly number[]; snare: readonly number[]; hats: 0 | 8 | 16 };
  /** Melody pulse width, loudness, and how many notes per bar (roughly). */
  melody: { duty: number; gain: number; busy: number };
  /** Echo (seconds, feedback), for a spacey sound. */
  echo?: { time: number; feedback: number };
  /** A soft held chord under everything. */
  pad?: number;
}

const C = 60;
const STYLES: Record<Mood, MoodStyle> = {
  happy: {
    bpm: 120,
    chords: [
      [48, [60, 64, 67]],
      [43, [59, 62, 67]],
      [45, [60, 64, 69]],
      [41, [60, 65, 69]],
    ],
    scale: [C, 62, 64, 65, 67, 69, 71],
    arp: { perBar: 16, duty: 0.25, gain: 0.05 },
    bass: [0, 12, 0, 12, 0, 12, 7, 12],
    drums: { kick: [0, 2], snare: [1, 3], hats: 8 },
    melody: { duty: 0.5, gain: 0.07, busy: 5 },
  },
  adventure: {
    bpm: 132,
    chords: [
      [50, [62, 65, 69]],
      [46, [62, 65, 70]],
      [41, [60, 65, 69]],
      [48, [60, 64, 67]],
    ],
    scale: [62, 64, 65, 67, 69, 70, 72],
    arp: { perBar: 16, duty: 0.125, gain: 0.045 },
    bass: [0, 0, 12, 0, 0, 0, 12, 7],
    drums: { kick: [0, 1.5, 2], snare: [1, 3], hats: 16 },
    melody: { duty: 0.25, gain: 0.075, busy: 6 },
  },
  spooky: {
    bpm: 96,
    chords: [
      [45, [57, 60, 64]],
      [50, [57, 62, 65]],
      [52, [56, 59, 64]],
      [45, [57, 60, 64]],
    ],
    scale: [57, 59, 60, 62, 64, 65, 68],
    arp: { perBar: 8, duty: 0.5, gain: 0.05 },
    bass: [0, null, null, 0, null, null, 12, null],
    drums: { kick: [0], snare: [2], hats: 0 },
    melody: { duty: 0.5, gain: 0.06, busy: 3 },
    echo: { time: 0.375, feedback: 0.35 },
  },
  space: {
    bpm: 100,
    chords: [
      [48, [64, 67, 71]],
      [50, [62, 66, 69]],
      [52, [64, 67, 71]],
      [50, [62, 66, 69]],
    ],
    scale: [C, 62, 64, 66, 67, 69, 71],
    arp: { perBar: 8, duty: 0.25, gain: 0.04 },
    bass: [0, null, null, null, 7, null, null, null],
    drums: { kick: [0, 2], snare: [], hats: 8 },
    melody: { duty: 0.5, gain: 0.055, busy: 3 },
    echo: { time: 0.45, feedback: 0.45 },
    pad: 0.05,
  },
  calm: {
    bpm: 90,
    chords: [
      [41, [65, 69, 72]],
      [50, [62, 65, 69]],
      [46, [62, 65, 70]],
      [48, [60, 64, 67]],
    ],
    scale: [65, 67, 69, 70, 72, 74, 76],
    arp: { perBar: 8, duty: 0.5, gain: 0.04 },
    bass: [0, null, null, null, 7, null, null, null],
    drums: { kick: [], snare: [], hats: 8 },
    melody: { duty: 0.5, gain: 0.05, busy: 3 },
    pad: 0.06,
  },
  fast: {
    bpm: 150,
    chords: [
      [43, [55, 59, 62]],
      [48, [55, 60, 64]],
      [50, [57, 62, 66]],
      [48, [55, 60, 64]],
    ],
    scale: [67, 69, 71, 72, 74, 76, 78],
    arp: { perBar: 16, duty: 0.25, gain: 0.045 },
    bass: [0, 12, 0, 12, 0, 12, 0, 12],
    drums: { kick: [0, 1, 2, 3], snare: [1, 3], hats: 16 },
    melody: { duty: 0.25, gain: 0.07, busy: 7 },
  },
};

/** Seeded random numbers (mulberry32), so a mood always renders the same track. */
function random(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

/** One band-limited cycle-accurate tone (pulse or triangle), peak 1. */
function tone(freq: number, samples: number, kind: 'pulse' | 'tri', duty = 0.5): Float32Array {
  const out = new Float32Array(samples);
  const harmonics: { k: number; amp: number }[] = [];
  for (let k = 1; k * freq < 9000; k++) {
    if (kind === 'tri') {
      if (k % 2) harmonics.push({ k, amp: (k % 4 === 1 ? 1 : -1) / (k * k) });
    } else {
      harmonics.push({ k, amp: Math.sin(Math.PI * k * duty) / k });
    }
  }
  let peak = 1e-9;
  for (let i = 0; i < samples; i++) {
    const phase = (2 * Math.PI * freq * i) / SAMPLE_RATE;
    let v = 0;
    for (const h of harmonics)
      v += h.amp * (kind === 'tri' ? Math.sin(h.k * phase) : Math.cos(h.k * phase));
    out[i] = v;
    peak = Math.max(peak, Math.abs(v));
  }
  for (let i = 0; i < samples; i++) out[i]! /= peak;
  return out;
}

interface Envelope {
  attack?: number;
  decay?: number;
  sustain?: number;
  release?: number;
}

/** Renders a mood's loop: mono samples at SAMPLE_RATE, peak 0.9, looping without a seam. */
export function renderMusic(mood: Mood): { samples: Float32Array; seconds: number } {
  const style = STYLES[mood];
  const bar = (60 / style.bpm) * 4;
  const bars = 16;
  const loop = Math.round(bar * bars * SAMPLE_RATE);
  const tail = Math.round(3 * SAMPLE_RATE);
  const buf = new Float32Array(loop + tail);
  const rand = random(MOODS.indexOf(mood) * 7919 + 17);

  const add = (start: number, data: Float32Array, gain: number) => {
    const i0 = Math.round(start * SAMPLE_RATE);
    for (let i = 0; i < data.length && i0 + i < buf.length; i++) buf[i0 + i]! += data[i]! * gain;
  };
  const note = (
    start: number,
    midi: number,
    seconds: number,
    kind: 'pulse' | 'tri',
    gain: number,
    duty = 0.5,
    env: Envelope = {},
  ) => {
    const { attack = 0.005, decay = 0.12, sustain = 0.5, release = 0.05 } = env;
    const n = Math.round(seconds * SAMPLE_RATE);
    const data = tone(hz(midi), n, kind, duty);
    for (let i = 0; i < n; i++) {
      const t = i / SAMPLE_RATE;
      const e = t < attack ? t / attack : sustain + (1 - sustain) * Math.exp(-(t - attack) / decay);
      data[i]! *= e * Math.min(1, (seconds - t) / release);
    }
    add(start, data, gain);
  };
  const kick = (start: number, gain: number) => {
    const n = Math.round(0.16 * SAMPLE_RATE);
    const data = new Float32Array(n);
    let phase = 0;
    for (let i = 0; i < n; i++) {
      const t = i / SAMPLE_RATE;
      phase += (2 * Math.PI * (50 + 90 * Math.exp(-t * 30))) / SAMPLE_RATE;
      data[i] = Math.sin(phase) * Math.exp(-t * 22);
    }
    add(start, data, gain);
  };
  const noise = (start: number, seconds: number, gain: number, bright: boolean, decay: number) => {
    const n = Math.round(seconds * SAMPLE_RATE);
    const data = new Float32Array(n);
    let last = 0;
    for (let i = 0; i < n; i++) {
      const x = rand() * 2 - 1;
      data[i] = (bright ? x - last : x) * 0.5 * Math.exp((-i / SAMPLE_RATE) * decay);
      last = x;
    }
    add(start, data, gain);
  };

  // A melody for bars 9-16: chord tones on strong beats, steps from the scale between them,
  // ending each 4-bar phrase on the chord's root.
  const melody: { at: number; midi: number; len: number }[] = [];
  for (let b = 8; b < 16; b++) {
    const [, tones] = style.chords[b % 4]!;
    const slots = 8;
    let prev = tones[0] + 12;
    for (let s = 0; s < slots; s++) {
      const strong = s % 2 === 0;
      if (!strong && rand() > style.melody.busy / 8) continue;
      const phraseEnd = b % 4 === 3 && s >= 6;
      let midi: number;
      if (phraseEnd) midi = tones[0] + 12;
      else if (strong) midi = tones[Math.floor(rand() * 3)]! + 12;
      else {
        const options = style.scale.map((m) => m + 12).filter((m) => Math.abs(m - prev) <= 4);
        midi = options[Math.floor(rand() * options.length)] ?? prev;
      }
      if (rand() < 0.15 && !phraseEnd) continue; // a breath
      melody.push({
        at: b * bar + (s * bar) / slots,
        midi,
        len: phraseEnd ? bar / 4 : bar / slots,
      });
      prev = midi;
      if (phraseEnd) break;
    }
  }

  for (let b = 0; b < bars; b++) {
    const t = b * bar;
    const [root, tones] = style.chords[b % 4]!;
    if (style.pad) {
      for (const m of tones)
        note(t, m, bar, 'tri', style.pad, 0.5, {
          attack: 0.3,
          decay: 1,
          sustain: 0.7,
          release: 0.3,
        });
    }
    const step = bar / style.arp.perBar;
    const arpNotes = [...tones, tones[0] + 12];
    for (let i = 0; i < style.arp.perBar; i++) {
      note(
        t + i * step,
        arpNotes[i % 4]! + 12,
        step * 0.9,
        'pulse',
        style.arp.gain,
        style.arp.duty,
        {
          decay: 0.06,
          sustain: 0.2,
          release: 0.02,
        },
      );
    }
    style.bass.forEach((off, i) => {
      if (off === null) return;
      note(t + (i * bar) / 8, root + off, bar / 8 - 0.02, 'tri', 0.16, 0.5, {
        decay: 0.15,
        sustain: 0.6,
        release: 0.03,
      });
    });
    const beat = bar / 4;
    for (const k of style.drums.kick) kick(t + k * beat, 0.5);
    for (const s of style.drums.snare) noise(t + s * beat, 0.12, 0.12, false, 30);
    if (style.drums.hats) {
      const n = style.drums.hats === 8 ? 8 : 16;
      for (let i = 0; i < n; i++) noise(t + (i * bar) / n, 0.03, i % 2 ? 0.04 : 0.03, true, 60);
    }
  }
  for (const m of melody) {
    note(m.at, m.midi, m.len * 0.95, 'pulse', style.melody.gain, style.melody.duty, {
      decay: 0.3,
      sustain: 0.6,
      release: 0.05,
    });
  }

  if (style.echo) {
    const d = Math.round(style.echo.time * SAMPLE_RATE);
    for (let i = d; i < buf.length; i++) buf[i]! += buf[i - d]! * style.echo.feedback;
  }

  // Fold the tail (notes ringing past the end) onto the start, so the loop has no seam.
  const out = buf.slice(0, loop);
  for (let i = 0; i < tail; i++) out[i]! += buf[loop + i]!;
  let peak = 1e-9;
  for (const v of out) peak = Math.max(peak, Math.abs(v));
  for (let i = 0; i < out.length; i++) out[i]! *= 0.9 / peak;
  return { samples: out, seconds: loop / SAMPLE_RATE };
}

/** 16-bit mono WAV bytes for samples in [-1, 1]. */
export function wavBytes(samples: Float32Array, sampleRate = SAMPLE_RATE): Buffer {
  const data = Buffer.alloc(samples.length * 2);
  for (let i = 0; i < samples.length; i++) {
    data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, samples[i]!)) * 32767), i * 2);
  }
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + data.length, 4);
  header.write('WAVEfmt ', 8);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20); // PCM
  header.writeUInt16LE(1, 22); // mono
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(sampleRate * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36);
  header.writeUInt32LE(data.length, 40);
  return Buffer.concat([header, data]);
}
