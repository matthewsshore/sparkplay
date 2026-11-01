import type { InputSample } from '../input/mapper.js';
import type { Point } from '../runtime/world.js';

/** Input sent through the test API, merged with real device input every step. */
export class TestInput {
  private actions: string[] = [];
  private pointer: Point | null = null;
  private tapAt: Point | null = null;

  /** Holds these actions (and pointer) until changed. `[]` and `null` release them. */
  set(actions: readonly string[], pointer: Point | null): void {
    this.actions = [...actions];
    this.pointer = pointer && { x: pointer.x, y: pointer.y };
  }

  /** A one-step `primary` press at (`x`, `y`) screen pixels. */
  tap(x: number, y: number): void {
    this.tapAt = { x, y };
  }

  /** Device input plus test input for the next step. Call once per step. */
  merge(device: InputSample): { actions: string[]; pointer: Point | null } {
    const actions = new Set<string>([...device.actions, ...this.actions]);
    if (this.tapAt) actions.add('primary');
    const pointer = this.tapAt ?? this.pointer ?? device.pointer;
    this.tapAt = null;
    return { actions: [...actions], pointer };
  }
}
