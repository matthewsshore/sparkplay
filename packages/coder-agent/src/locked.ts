/**
 * The locked core of a game, read from its manifest: what a kid can't change after launch, and
 * what a launch build must keep from the approved sneak peek.
 */
import { MOVEMENT_BEHAVIORS, type GameManifest } from '@sparkplay/spec';

/** What a kid can't change after launch, read from a manifest. */
export function lockedCore(manifest: GameManifest) {
  const player = manifest.entities[manifest.player];
  const movement = player?.behaviors.find((b) =>
    (MOVEMENT_BEHAVIORS as readonly string[]).includes(b.type),
  )?.type;
  const winTypes = [
    ...new Set([manifest.rules.win.type, ...manifest.scenes.flatMap((s) => s.win?.type ?? [])]),
  ].sort();
  return {
    player: manifest.player,
    movement: movement ?? 'none',
    controls: manifest.controls ?? 'default',
    winTypes,
    lives: manifest.rules.lives !== undefined,
    timeLimit: manifest.rules.timeLimit !== undefined,
  };
}

/** Readable reasons an edited manifest changes the locked core (empty when it doesn't). */
export function lockedChanges(before: GameManifest, after: GameManifest): string[] {
  const a = lockedCore(before);
  const b = lockedCore(after);
  const out: string[] = [];
  if (a.player !== b.player) out.push(`The player must stay "${a.player}".`);
  if (a.movement !== b.movement) out.push(`The player must keep moving with "${a.movement}".`);
  if (a.controls !== b.controls) out.push(`The controls must stay "${a.controls}".`);
  const newWins = b.winTypes.filter((t) => !a.winTypes.includes(t));
  if (newWins.length > 0)
    out.push(`How you win is locked (${a.winTypes.join(', ')}); don't add ${newWins.join(', ')}.`);
  if (a.lives !== b.lives)
    out.push(a.lives ? 'The game must keep lives (the count can change).' : "Don't add lives.");
  if (a.timeLimit !== b.timeLimit)
    out.push(
      a.timeLimit
        ? 'The game must keep its time limit (the seconds can change).'
        : "Don't add a time limit.",
    );
  return out;
}
