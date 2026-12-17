import { describe, expect, it } from 'vitest';
import { FrameMeter, type FrameReport } from './frame-meter.js';

describe('the frame meter', () => {
  it('reports frames a second after the world settles, then now and then, a few times', () => {
    const reports: FrameReport[] = [];
    const meter = new FrameMeter((r) => reports.push(r), {
      settleMs: 1000,
      firstAfterMs: 5000,
      everyMs: 4000,
      max: 2,
    });
    // 30 fps for 5 s, with one slow second at 10 fps in the middle.
    for (let s = 0; s < 5; s++) {
      const fps = s === 3 ? 10 : 30;
      for (let f = 0; f < fps; f++) meter.frame(1000 / fps);
    }
    expect(reports).toHaveLength(1);
    expect(reports[0]!.slowest).toBe(10);
    // The median ignores the one slow second.
    expect(reports[0]!.median).toBe(30);
    expect(reports[0]!.fps).toBeGreaterThan(20);
    expect(reports[0]!.fps).toBeLessThan(30);
    // A hidden tab (a long gap) isn't counted as slowness.
    meter.frame(30_000);
    for (let i = 0; i < 60 * 20; i++) meter.frame(1000 / 60);
    expect(reports).toHaveLength(2);
    expect(reports[1]!.slowest).toBe(10);
  });
});
