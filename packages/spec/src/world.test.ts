import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { validateWorld, worldThings, type World } from './world.js';

const dir = join(import.meta.dirname, '../../../benchmark/worlds');
const worlds = readdirSync(dir)
  .filter((f) => f.endsWith('.json') && f !== 'ideas.json')
  .map((f) => ({ file: f, json: JSON.parse(readFileSync(join(dir, f), 'utf8')) as World }));
const hometown = worlds.find((w) => w.file === 'hometown.json')!.json;
const errorsOf = (change: (w: World) => void) => {
  const copy = structuredClone(hometown);
  change(copy);
  const result = validateWorld(copy);
  return result.ok ? [] : result.errors;
};

describe('world descriptions', () => {
  it("fit Tyler's world and every kid's world in the benchmark", () => {
    expect(worlds.length).toBeGreaterThanOrEqual(6);
    for (const { file, json } of worlds) {
      const result = validateWorld(json);
      expect(result.ok ? [] : result.errors, file).toEqual([]);
    }
  });

  it('catch portals and pets that point to lands that do not exist', () => {
    expect(errorsOf((w) => (w.portals[0]!.to = 'gladee'))).toEqual(
      expect.arrayContaining([expect.stringContaining('Did you mean "glade"?')]),
    );
    expect(errorsOf((w) => (w.pets.species[3]!.land = 'moon'))).toEqual(
      expect.arrayContaining([expect.stringContaining('Unknown land "moon"')]),
    );
  });

  it('need every land reachable through portals and opened by a level', () => {
    expect(errorsOf((w) => (w.portals = w.portals.slice(0, 1)))).toEqual(
      expect.arrayContaining([expect.stringContaining('No portal leads to "sky-garden"')]),
    );
    expect(errorsOf((w) => (w.levels = w.levels.filter((u) => u.opens !== 'land:glade')))).toEqual(
      expect.arrayContaining([expect.stringContaining('Nothing opens "glade"')]),
    );
    expect(errorsOf((w) => (w.levels[0]!.level = 3))).toEqual(
      expect.arrayContaining([expect.stringContaining('opens at level 2 in lands, not 3')]),
    );
  });

  it('keep the starter home free and the first land open from the start', () => {
    expect(errorsOf((w) => (w.homes.kinds[0]!.price = 100))).toEqual([
      'homes.starter: The starter home is free from level 1.',
    ]);
    expect(errorsOf((w) => (w.lands[0]!.opensAtLevel = 2))).toEqual(
      expect.arrayContaining([expect.stringContaining('The first land is where everyone starts')]),
    );
  });

  it('give timed games a length and rare pets no price', () => {
    expect(errorsOf((w) => delete w.activities[1]!.seconds)).toEqual([
      'activities.1.seconds: A catch round needs a length.',
    ]);
    expect(errorsOf((w) => (w.pets.species[10]!.price = 99))).toEqual([
      'pets.species.10: Rare pets are only found; leave out the price.',
    ]);
  });

  it('only allow activities from the templates and things in plain words', () => {
    expect(
      errorsOf((w) => ((w.activities[0] as { template: string }).template = 'cooking')),
    ).not.toEqual([]);
    expect(errorsOf((w) => (w.lands[0]!.scenery[0] = 'Tree<script>'))).not.toEqual([]);
  });

  it('list every thing a world names, with where it is', () => {
    const result = validateWorld(hometown);
    if (!result.ok) throw new Error(result.errors.join('; '));
    const things = worldThings(result.value);
    expect(things).toEqual(
      expect.arrayContaining([
        { thing: 'fountain', where: 'town/plaza' },
        { thing: 'sofa', where: 'furniture seats' },
        { thing: 'pegasus', where: 'pets' },
      ]),
    );
  });
});
