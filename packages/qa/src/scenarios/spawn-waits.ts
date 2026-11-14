/**
 * Waiting for spawned things. A scenario that waits for a new copy of something a spawner makes
 * (`waitUntil count.star >= 1`) must wait at least as long as the spawner takes; otherwise QA
 * rejects a game that works. (A real failure: the writer waited 2.4 s for stars that came every
 * 3 s, and a winnable game failed three times.) The writer is told the spawn timings, and at run
 * time short waits are stretched to the slowest gap plus a second.
 */
import type { GameManifest } from '@sparkplay/spec';
import type { Scenario } from './schema.js';

/** For each entity some spawner or wave makes: the longest gap between new copies (seconds). */
export function spawnGaps(manifest: GameManifest | undefined): Map<string, number> {
  const gaps = new Map<string, number>();
  const note = (entity: string, gap: number) =>
    gaps.set(entity, Math.max(gaps.get(entity) ?? 0, gap));
  for (const template of Object.values(manifest?.entities ?? {})) {
    for (const b of template.behaviors) {
      if (b.type === 'spawner') note(b.entity, b.every);
      if (b.type === 'waves') {
        const within = Math.max(0, ...b.waves.map((w) => w.every ?? 0));
        note(b.entity, Math.max(within, b.pause ?? 0));
      }
    }
  }
  return gaps;
}

/** One line per spawner or wave, for the scenario writer's game facts. */
export function spawnFacts(manifest: GameManifest): string[] {
  const lines: string[] = [];
  for (const [id, template] of Object.entries(manifest.entities)) {
    for (const b of template.behaviors) {
      if (b.type === 'spawner')
        lines.push(
          `- ${id} makes a new ${b.entity} every ${b.every} s${b.max ? ` (at most ${b.max} at once)` : ''}`,
        );
      if (b.type === 'waves')
        lines.push(
          `- ${id} sends ${b.entity} in ${b.waves.length} waves${b.pause ? `, ${b.pause} s apart` : ''}${b.repeat ? ', repeating' : ''}`,
        );
    }
  }
  return lines;
}

/** The scenario with waits for new spawned copies stretched to the spawner's gap + 1 s. */
export function withSpawnWaits(scenario: Scenario, manifest: GameManifest | undefined): Scenario {
  const gaps = spawnGaps(manifest);
  if (gaps.size === 0) return scenario;
  let changed = false;
  const steps = scenario.steps.map((step) => {
    if (!('do' in step) || step.do !== 'waitUntil') return step;
    if (step.op !== '>=' && step.op !== '>') return step;
    const [kind, entity] = step.expect.split('.');
    const gap = kind === 'count' && entity ? gaps.get(entity) : undefined;
    if (gap === undefined || step.seconds >= gap + 1) return step;
    changed = true;
    return { ...step, seconds: Math.min(600, gap + 1) };
  });
  return changed ? { ...scenario, steps } : scenario;
}
