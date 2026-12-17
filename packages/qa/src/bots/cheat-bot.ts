/**
 * The cheats-on bot: plays a game with invincibility and teleports to prove its win condition
 * can trigger at all (QA layer 4, "cheats-on run confirms the win triggers"). It knows every
 * win rule type, so it works on any valid manifest. A "just play" scene can't be won: the bot
 * collects what there is until `maxSeconds`, and the game should still be playing.
 */
import type { EntityState, World, WorldState } from '@sparkplay/sdk/headless';

export interface BotResult {
  state: WorldState;
  /** Game seconds the bot played. */
  seconds: number;
}

const dist = (a: { x: number; y: number }, b: { x: number; y: number }) =>
  Math.hypot(a.x - b.x, a.y - b.y);

function nearest(list: EntityState[], from: { x: number; y: number }): EntityState | undefined {
  return [...list].sort((a, b) => dist(a, from) - dist(b, from))[0];
}

/** Plays `world` with cheats until it ends or `maxSeconds` of game time pass. */
export function winWithCheats(world: World, maxSeconds = 300): BotResult {
  world.setCheat('invincible', true);
  const entities = world.manifest.entities;
  const has = (e: EntityState, type: string) =>
    entities[e.entity]?.behaviors.some((b) => b.type === type) ?? false;
  const playerBlaster = entities[world.manifest.player]?.behaviors.find(
    (b) => b.type === 'blaster',
  );
  const maxSteps = maxSeconds * 60;
  let steps = 0;
  while (world.status === 'playing' && steps < maxSteps) {
    const player = world.player;
    if (player && steps % 4 === 0) {
      const state = world.getState();
      const win = world.winRule;
      let target: { x: number; y: number } | undefined;
      if (win.type === 'collect') {
        target = nearest(
          state.entities.filter((e) => e.entity === win.entity),
          player,
        );
      } else if (win.type === 'score' || win.type === 'just-play') {
        target = nearest(
          state.entities.filter((e) => has(e, 'collectible')),
          player,
        );
      } else if (win.type === 'reach-goal') {
        target = state.entities.find((e) => e.entity === win.entity);
      } else if (win.type === 'defeat') {
        const enemy = nearest(
          state.entities.filter((e) => e.entity === win.entity),
          player,
        );
        if (enemy) {
          const by = entities[enemy.entity]?.behaviors.find((b) => b.type === 'defeatable');
          const canShoot =
            playerBlaster &&
            by?.type === 'defeatable' &&
            (by.by ?? ['stomp', 'shot']).includes('shot');
          // Shooters line up below their target (most blasters aim up); stompers drop onto it.
          target = canShoot
            ? { x: enemy.x, y: Math.min(world.sceneSize.height - player.height / 2, enemy.y + 220) }
            : { x: enemy.x, y: enemy.y - enemy.height / 2 - player.height };
        }
      }
      if (target) world.teleportPlayer(target.x, target.y);
    }
    world.step();
    steps++;
  }
  return { state: world.getState(), seconds: steps / 60 };
}
