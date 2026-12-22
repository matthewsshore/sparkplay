/** What each manifest entity is for, so bots know what to chase and what to avoid. */
import type { GameManifest, MovementStyle } from '@sparkplay/spec';
import { jumpProfile } from '@sparkplay/sdk/headless';
import { MOVEMENT_BEHAVIORS } from '@sparkplay/spec';

export interface GameRoles {
  movement: MovementStyle | undefined;
  collectibles: string[];
  hazards: string[];
  defeatable: string[];
  solids: string[];
  /** Seconds the hero's jump lasts (jumping and running games), so bots can time their jumps. */
  airtime?: number;
}

export function gameRoles(manifest: GameManifest): GameRoles {
  const withBehavior = (type: string) =>
    Object.entries(manifest.entities)
      .filter(([, e]) => e.behaviors.some((b) => b.type === type))
      .map(([id]) => id);
  const movement = manifest.entities[manifest.player]?.behaviors.find((b) =>
    (MOVEMENT_BEHAVIORS as readonly string[]).includes(b.type),
  )?.type as MovementStyle | undefined;
  // Goals of reach-goal rules count as things to go to.
  const goals = [manifest.rules.win, ...manifest.scenes.map((s) => s.win)]
    .filter((w) => w?.type === 'reach-goal')
    .map((w) => (w as { entity: string }).entity);
  return {
    movement,
    collectibles: [
      ...new Set([...withBehavior('collectible'), ...withBehavior('power-up'), ...goals]),
    ],
    hazards: withBehavior('hazard'),
    defeatable: withBehavior('defeatable'),
    solids: withBehavior('solid'),
    ...((movement === 'platformer' || movement === 'auto-runner') && {
      airtime: jumpProfile(manifest).airtime,
    }),
  };
}
