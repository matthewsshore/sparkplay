/**
 * Decides when "play again" happens on the end screen: a new press of `primary` (tap, Space,
 * gamepad A), but only after a short pause, so a kid still mashing flap doesn't skip it.
 */

/** Steps the end screen waits before a press restarts the game (about 0.75 s). */
export const RESTART_DELAY_STEPS = 45;

export class RestartGate {
  private endedFor = 0;
  private wasDown = true;

  /** Call once per step. Returns true when the game should restart. */
  update(playing: boolean, primaryDown: boolean): boolean {
    const pressed = primaryDown && !this.wasDown;
    this.wasDown = primaryDown;
    if (playing) {
      this.endedFor = 0;
      return false;
    }
    this.endedFor++;
    return this.endedFor > RESTART_DELAY_STEPS && pressed;
  }
}
