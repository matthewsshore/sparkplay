/**
 * Where everything in a world goes: a pure function of the world description and a seed, so the
 * same world always looks the same (and tests can check it). Each land is a round island about
 * 80 m across: its first area in the middle, the others in a ring, the portals and the home
 * between them, scenery scattered in the open, pick-ups and wild pets where there's room, and
 * the land's far-away things around the edge.
 */
import type { World, WorldLand } from '@sparkplay/spec';

/** Half the walkable size of a land (m); invisible edges stop you there. */
export const LAND_RADIUS = 36;
/** How far each area's spot reaches (m). */
export const AREA_RADIUS = 6;
const RING = 20;
const PORTAL_RING = 29;
const SCENERY = 110;

export interface Spot {
  x: number;
  z: number;
}
export interface Placed extends Spot {
  thing: string;
  /** Facing, in radians. */
  turn: number;
}
export interface LandLayout {
  land: WorldLand;
  areas: { id: string; name: string; center: Spot; things: Placed[] }[];
  scenery: Placed[];
  edge: Placed[];
  portals: (Spot & { to: string; looks: string })[];
  /** The starter home, in the first land only. */
  home?: Placed & { door: Spot };
  pickups: Spot[];
  wildPets: (Spot & { species: string })[];
  /** Where you appear: from the start, or arriving through the portal from another land. */
  start: Spot;
  arrivals: Record<string, Spot>;
}

/** A small seeded random number generator (mulberry32). */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function seedOf(text: string): number {
  let h = 2166136261;
  for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h >>> 0;
}

const dist = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);
const at = (angle: number, r: number): Spot => ({ x: Math.cos(angle) * r, z: Math.sin(angle) * r });

/** The ids of areas that sound like where people live (the home goes beside one). */
const HOMEY = /home|house|cottage|cabin|hut|igloo|plot|lane|row|village/;

export function layoutLand(world: World, index: number): LandLayout {
  const land = world.lands[index]!;
  const random = rng(seedOf(`${world.id}/${land.id}`));
  const spin = random() * Math.PI * 2;
  const others = land.areas.length - 1;
  // Area 0 in the middle; the rest evenly round the ring, starting from the seeded spin.
  const areaCenters = land.areas.map((_, i) =>
    i === 0 ? { x: 0, z: 0 } : at(spin + ((i - 1) / Math.max(1, others)) * Math.PI * 2, RING),
  );
  const areas = land.areas.map((a, i) => {
    const center = areaCenters[i]!;
    const things = a.things.map((thing, j): Placed => {
      if (j === 0) return { thing, ...center, turn: Math.atan2(-center.x, -center.z) };
      const angle = (j / a.things.length) * Math.PI * 2 + i;
      return {
        thing,
        x: center.x + Math.cos(angle) * 3.6,
        z: center.z + Math.sin(angle) * 3.6,
        turn: angle,
      };
    });
    return { id: a.id, name: a.name, center, things };
  });

  // Gaps between ring areas, for portals and the home: halfway between neighbours.
  const gap = (k: number) => spin + ((k + 0.5) / Math.max(1, others)) * Math.PI * 2;
  const portalLinks = world.portals
    .filter((p) => p.from === land.id || p.to === land.id)
    .map((p) => ({ to: p.from === land.id ? p.to : p.from, looks: p.looks }));
  const portals = portalLinks.map((p, k) => ({ ...at(gap(k), PORTAL_RING), ...p }));

  let home: LandLayout['home'];
  if (index === 0) {
    const starter = world.homes.kinds.find((h) => h.id === world.homes.starter)!;
    const near = areas.findIndex((a, i) => i > 0 && HOMEY.test(a.id));
    const angle =
      near > 0 ? spin + ((near - 1) / Math.max(1, others)) * Math.PI * 2 : gap(portals.length);
    const spot = at(angle + 0.32, RING + 7);
    const turn = Math.atan2(-spot.x, -spot.z);
    home = {
      thing: starter.looks[0]!,
      ...spot,
      turn,
      door: { x: spot.x - Math.sin(turn) * -4.2, z: spot.z - Math.cos(turn) * -4.2 },
    };
  }

  const taken: { spot: Spot; r: number }[] = [
    ...areas.map((a) => ({ spot: a.center, r: AREA_RADIUS + 1 })),
    ...portals.map((p) => ({ spot: p, r: 4 })),
    ...(home ? [{ spot: home as Spot, r: 7 }] : []),
    { spot: { x: 0, z: 10 }, r: 3 },
  ];
  const free = (s: Spot, r: number) =>
    dist(s, { x: 0, z: 0 }) < LAND_RADIUS - 2 && taken.every((t) => dist(s, t.spot) > t.r + r);
  const open = (r: number, tries = 40): Spot | undefined => {
    for (let i = 0; i < tries; i++) {
      const s = at(random() * Math.PI * 2, Math.sqrt(random()) * (LAND_RADIUS - 2));
      if (free(s, r)) return s;
    }
    return undefined;
  };

  // Scenery grows in little clusters (two or three of a kind), as coral and bushes do.
  const scenery: Placed[] = [];
  for (let i = 0; scenery.length < SCENERY && i < SCENERY; i++) {
    const s = open(1.2);
    if (!s) continue;
    const thing = land.scenery[i % land.scenery.length]!;
    const cluster = [s];
    for (let k = 0; k < 1 + Math.floor(random() * 2); k++) {
      const angle = random() * Math.PI * 2;
      const near = { x: s.x + Math.cos(angle) * 2.4, z: s.z + Math.sin(angle) * 2.4 };
      if (free(near, 1)) cluster.push(near);
    }
    for (const c of cluster) {
      taken.push({ spot: c, r: 1.1 });
      scenery.push({ thing, ...c, turn: random() * Math.PI * 2 });
    }
  }
  const edge = land.edge.length
    ? Array.from({ length: 14 }, (_, i): Placed => {
        const angle = (i / 14) * Math.PI * 2 + random() * 0.2;
        return {
          thing: land.edge[i % land.edge.length]!,
          ...at(angle, LAND_RADIUS + 22 + random() * 10),
          turn: angle,
        };
      })
    : [];

  const pickups: Spot[] = [];
  for (let i = 0; i < land.pickups; i++) {
    const s = open(0.8);
    if (s) {
      taken.push({ spot: s, r: 0.8 });
      pickups.push(s);
    }
  }
  const wildPets = world.pets.species
    .filter((s) => s.land === land.id)
    .flatMap((s) => {
      const spot = open(1.5);
      if (!spot) return [];
      taken.push({ spot, r: 1.5 });
      return [{ species: s.id, ...spot }];
    });

  const toward = (p: Spot, by: number): Spot => {
    const d = Math.hypot(p.x, p.z) || 1;
    return { x: p.x - (p.x / d) * by, z: p.z - (p.z / d) * by };
  };
  return {
    land,
    areas,
    scenery,
    edge,
    portals,
    ...(home && { home }),
    pickups,
    wildPets,
    start: { x: 0, z: 10 },
    arrivals: Object.fromEntries(portals.map((p) => [p.to, toward(p, 3.5)])),
  };
}

export function layoutWorld(world: World): LandLayout[] {
  return world.lands.map((_, i) => layoutLand(world, i));
}
