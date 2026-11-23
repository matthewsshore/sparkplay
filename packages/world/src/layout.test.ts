import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { validateWorld, type World } from '@sparkplay/spec';
import { AREA_RADIUS, LAND_RADIUS, layoutWorld, rng } from './layout.js';

const dir = join(import.meta.dirname, '../../../benchmark/worlds');
const worlds: World[] = readdirSync(dir)
  .filter((f) => f.endsWith('.json') && f !== 'ideas.json')
  .map((f) => {
    const r = validateWorld(JSON.parse(readFileSync(join(dir, f), 'utf8')));
    if (!r.ok) throw new Error(`${f}: ${r.errors.join('; ')}`);
    return r.value;
  });
const d = (a: { x: number; z: number }, b: { x: number; z: number }) =>
  Math.hypot(a.x - b.x, a.z - b.z);

describe('world layout', () => {
  it('is the same every time for the same world', () => {
    expect(layoutWorld(worlds[0]!)).toEqual(layoutWorld(worlds[0]!));
    expect(rng(7)()).toBe(rng(7)());
  });

  it('lays out every land of every benchmark world inside the land', () => {
    for (const world of worlds)
      for (const land of layoutWorld(world)) {
        expect(land.areas).toHaveLength(land.land.areas.length);
        const spots = [...land.scenery, ...land.pickups, ...land.wildPets, ...land.portals];
        for (const s of spots) expect(d(s, { x: 0, z: 0 })).toBeLessThan(LAND_RADIUS);
      }
  });

  it('keeps scenery and pick-ups out of the areas, and puts the pick-ups the land asks for', () => {
    for (const world of worlds)
      for (const land of layoutWorld(world)) {
        for (const s of [...land.scenery, ...land.pickups])
          for (const a of land.areas) expect(d(s, a.center)).toBeGreaterThan(AREA_RADIUS);
        expect(land.pickups.length).toBe(land.land.pickups);
      }
  });

  it('gives each portal a spot in both lands, and an arrival spot beside it', () => {
    for (const world of worlds) {
      const lands = layoutWorld(world);
      for (const p of world.portals) {
        const from = lands.find((l) => l.land.id === p.from)!;
        const to = lands.find((l) => l.land.id === p.to)!;
        expect(from.portals.some((x) => x.to === p.to)).toBe(true);
        expect(to.portals.some((x) => x.to === p.from)).toBe(true);
        const gate = to.portals.find((x) => x.to === p.from)!;
        expect(d(to.arrivals[p.from]!, gate)).toBeGreaterThan(2);
        expect(d(to.arrivals[p.from]!, gate)).toBeLessThan(5);
      }
    }
  });

  it('puts the starter home in the first land, with its door in front, and every wild pet in its land', () => {
    for (const world of worlds) {
      const lands = layoutWorld(world);
      expect(lands[0]!.home).toBeDefined();
      expect(lands.slice(1).every((l) => !l.home)).toBe(true);
      const home = lands[0]!.home!;
      expect(d(home.door, { x: 0, z: 0 })).toBeLessThan(d(home, { x: 0, z: 0 }));
      const wild = world.pets.species.filter((s) => s.land);
      expect(lands.flatMap((l) => l.wildPets).length).toBe(wild.length);
    }
  });
});
