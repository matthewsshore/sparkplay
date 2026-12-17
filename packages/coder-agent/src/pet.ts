/**
 * The kid's pet in the built game (2026-12-17): the plan names it in a note ("Pet that follows the
 * hero: a little fox", `petOf`), and the game has it as an entity with the SDK's `follow` block,
 * so it goes along behind the hero. The coder is asked for this in the manual; this makes sure of
 * it in plain code, whatever the coder wrote (and for the rescue's reference game):
 *
 * 1. a follower named for the pet: kept as it is;
 * 2. the pet drawn but standing still (no behaviors): it gets `follow`;
 * 3. another follower (a reference game's pup): it becomes the kid's pet (its picture slot is
 *    named for the pet, so the pet's model is found for it);
 * 4. no pet at all: one is added, named for the pet, beside the hero in every scene.
 */
import {
  MOVEMENT_BEHAVIORS,
  petOf,
  type Behavior,
  type Entity,
  type GameManifest,
  type GameSpec,
  type Spawn,
} from '@sparkplay/spec';

/** Words in a pet's name that don't say what it is. */
const FILLER = new Set([
  'a',
  'an',
  'the',
  'my',
  'little',
  'tiny',
  'small',
  'big',
  'cute',
  'baby',
  'pet',
  'friendly',
  'fluffy',
  'and',
  'of',
  'with',
]);

/** How far beside the hero a new pet starts (world pixels). */
const BESIDE = 70;
/** A new pet's size next to the hero's. */
const PET_SCALE = 0.65;

/** What the pet is, in a few plain words ("a little fox" -> ["fox"]). */
export function petWords(pet: string): string[] {
  return pet
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter((w) => w.length > 1 && !FILLER.has(w))
    .slice(0, 3);
}

const idWords = (id: string) => id.toLowerCase().split(/[^a-z]+/);
const follows = (entity: Entity) => entity.behaviors.some((b) => b.type === 'follow');

/** The kid's pet as an entity that follows the hero (see the file comment). */
export function withPet(manifest: GameManifest, spec: Pick<GameSpec, 'notes'>): GameManifest {
  const pet = petOf(spec.notes);
  const words = pet ? petWords(pet) : [];
  if (words.length === 0) return manifest;
  const named = (id: string, entity: Entity) =>
    [...idWords(id), ...(entity.asset ? idWords(entity.asset) : [])].some((w) => words.includes(w));
  const others = Object.entries(manifest.entities).filter(([id]) => id !== manifest.player);
  const kindOf = (entity: Entity) =>
    entity.asset === undefined ? undefined : manifest.assets[entity.asset]?.kind;

  if (others.some(([id, e]) => follows(e) && named(id, e))) return manifest;

  const still = others.find(
    ([id, e]) =>
      e.behaviors.length === 0 &&
      named(id, e) &&
      (kindOf(e) === 'hero' || kindOf(e) === 'enemy' || kindOf(e) === 'collectible'),
  );
  if (still) {
    const [id, entity] = still;
    return {
      ...manifest,
      entities: { ...manifest.entities, [id]: { ...entity, behaviors: [{ type: 'follow' }] } },
    };
  }

  const slot = freeId(words.join('-'), manifest);
  const assets = {
    ...manifest.assets,
    [slot]: { kind: 'hero' as const, placeholder: { shape: 'circle' as const, color: '#f4a261' } },
  };
  const follower = others.find(([, e]) => follows(e));
  if (follower) {
    const [id, entity] = follower;
    return {
      ...manifest,
      assets,
      entities: { ...manifest.entities, [id]: { ...entity, asset: slot } },
    };
  }

  const player = manifest.entities[manifest.player];
  const size = player?.size && {
    width: Math.round(player.size.width * PET_SCALE),
    height: Math.round(player.size.height * PET_SCALE),
  };
  const move = player?.behaviors.find((b) =>
    (MOVEMENT_BEHAVIORS as readonly string[]).includes(b.type),
  )?.type;
  const walk = move === 'top-down' || move === 'tap-to-move';
  const follow: Behavior = { type: 'follow' };
  return {
    ...manifest,
    assets,
    entities: {
      ...manifest.entities,
      [slot]: { asset: slot, ...(size && { size }), behaviors: [follow] },
    },
    scenes: manifest.scenes.map((scene) => {
      const at = scene.spawns.findIndex((s) => s.entity === manifest.player && s.place === 'at');
      const hero = scene.spawns[at];
      if (!hero || hero.place !== 'at' || scene.spawns.length >= 200) return scene;
      // Behind the hero: below it walking around (it faces up), to its left side-on, its feet on
      // the same floor.
      const lift = size && player?.size ? (player.size.height - size.height) / 2 : 0;
      const spawn: Spawn = {
        place: 'at',
        entity: slot,
        x: Math.max(0, walk ? hero.x : hero.x - BESIDE),
        y: Math.max(0, walk ? hero.y + BESIDE : hero.y + lift),
      };
      const spawns = [...scene.spawns];
      spawns.splice(at + 1, 0, spawn);
      return { ...scene, spawns };
    }),
  };
}

/** `id`, or `pet-<id>` (then numbered) if an entity or slot already has it. */
function freeId(id: string, manifest: GameManifest): string {
  const taken = (x: string) => x in manifest.entities || x in manifest.assets;
  if (!taken(id)) return id;
  for (let i = 1; ; i++) {
    const next = i === 1 ? `pet-${id}` : `pet-${id}-${i}`;
    if (!taken(next)) return next;
  }
}
