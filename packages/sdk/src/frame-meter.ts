/**
 * How smoothly a game runs on the device it's played on: frames each second, measured from the
 * frame times the browser hands the game (no clock of its own), reported to the host app so a
 * kid test shows the frame rate on every kid's tablet or phone. Reports after `firstAfterMs` of
 * play (the first seconds load the world and don't count), then every `everyMs`, at most `max`
 * times a page.
 */
export interface FrameReport {
  /** Average frames a second since the meter settled. */
  fps: number;
  /** The median second's frames a second (one slow moment doesn't move it). */
  median: number;
  /** The slowest one second. */
  slowest: number;
  /** Seconds measured. */
  seconds: number;
}

export class FrameMeter {
  private elapsed = 0;
  private frames = 0;
  private readonly perSecond: number[] = [];
  private played = 0;
  private reports = 0;
  private nextAt: number;

  constructor(
    private readonly post: (report: FrameReport) => void,
    private readonly options: {
      settleMs?: number;
      firstAfterMs?: number;
      everyMs?: number;
      max?: number;
    } = {},
  ) {
    this.nextAt = options.firstAfterMs ?? 20_000;
  }

  /** One frame drawn, `deltaMs` after the last. */
  frame(deltaMs: number): void {
    // A long gap (the tab was hidden, the phone asleep) isn't slowness: start the second again.
    if (deltaMs > 1000) {
      this.elapsed = 0;
      this.frames = 0;
      return;
    }
    this.played += deltaMs;
    this.elapsed += deltaMs;
    this.frames++;
    if (this.elapsed >= 999.5) {
      if (this.played > (this.options.settleMs ?? 3000))
        this.perSecond.push((this.frames * 1000) / this.elapsed);
      this.elapsed = 0;
      this.frames = 0;
    }
    if (this.played + 0.5 < this.nextAt || this.perSecond.length === 0) return;
    if (this.reports >= (this.options.max ?? 5)) return;
    this.reports++;
    this.nextAt = this.played + (this.options.everyMs ?? 60_000);
    const average = this.perSecond.reduce((a, b) => a + b, 0) / this.perSecond.length;
    const sorted = [...this.perSecond].sort((a, b) => a - b);
    const middle = sorted.length / 2;
    const median =
      sorted.length % 2 ? sorted[Math.floor(middle)]! : (sorted[middle - 1]! + sorted[middle]!) / 2;
    this.post({
      fps: Math.round(average * 10) / 10,
      median: Math.round(median * 10) / 10,
      slowest: Math.round(Math.min(...this.perSecond) * 10) / 10,
      seconds: this.perSecond.length,
    });
  }
}

/** What the device is, for the report: its screen, pixel ratio and graphics chip (if it says). */
export function deviceInfo(): { screen: string; ratio: number; gpu: string } {
  let gpu = 'unknown';
  try {
    const gl = document.createElement('canvas').getContext('webgl');
    const info = gl?.getExtension('WEBGL_debug_renderer_info');
    if (gl && info) gpu = String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)).slice(0, 80);
  } catch {
    // Some browsers hide it; the frame rate still says how the game runs.
  }
  return {
    screen: `${screen.width}x${screen.height}`,
    ratio: Math.round(window.devicePixelRatio * 100) / 100,
    gpu,
  };
}
