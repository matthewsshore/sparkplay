/**
 * Tells the page around a game how play is going: a `start` when a run begins (and on every
 * Play again), and an `end` when it is won, lost or the sneak peek is over, with the score,
 * level and game seconds. The host app records these to learn how kids play (no personal
 * data: nothing here comes from the player). Output only; never affects the game.
 */
export interface PlayEvent {
  event: 'start' | 'end';
  /** For `end`: how the run finished. */
  result?: 'won' | 'lost' | 'peek-over';
  /** For a loss: why (`out-of-lives`, `time-up`, `hazard`). */
  reason?: string | null;
  score: number;
  /** Game seconds since the run started. */
  seconds: number;
  /** 1-based level the run is on, and how many there are. */
  level: number;
  levels: number;
}

/** What the reporter reads from the world when it reports. */
export interface PlayState {
  loseReason: string | null;
  score: number;
  time: number;
  sceneIndex: number;
}

export class PlayReporter {
  private generation = -1;
  private ended = false;

  constructor(
    private readonly levels: number,
    private readonly post: (event: PlayEvent) => void,
  ) {}

  /**
   * Call once per step with the world's status and the session's generation (it changes on
   * Play again). `details` is only read when something is reported.
   */
  update(status: string, generation: number, details: () => PlayState): void {
    const startNow = generation !== this.generation;
    const endNow =
      !startNow && !this.ended && (status === 'won' || status === 'lost' || status === 'peek-over');
    if (!startNow && !endNow) return;
    const world = details();
    const base = {
      score: world.score,
      seconds: Math.round(world.time * 10) / 10,
      level: world.sceneIndex + 1,
      levels: this.levels,
    };
    if (startNow) {
      this.generation = generation;
      this.ended = false;
      this.post({ event: 'start', ...base });
      // A run can end on its first step (rare): report that next step.
      return;
    }
    this.ended = true;
    this.post({
      event: 'end',
      result: status as 'won' | 'lost' | 'peek-over',
      ...(status === 'lost' && { reason: world.loseReason }),
      ...base,
    });
  }
}
