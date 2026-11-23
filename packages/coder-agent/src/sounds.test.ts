import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { GameManifestSchema, type GameManifest } from '@sparkplay/spec';
import { repoRoot } from './manual.js';
import { attachSounds, loadSoundCatalog, pickSounds, SOUNDS_DIR } from './sounds.js';
import { writeGame } from './writer.js';

const reference = (game: string): GameManifest =>
  GameManifestSchema.parse(
    JSON.parse(readFileSync(join(repoRoot, 'games/reference', game, 'src/manifest.json'), 'utf8')),
  );
const catalog = loadSoundCatalog();
const temps: string[] = [];
afterAll(() => {
  for (const dir of temps) rmSync(dir, { recursive: true, force: true });
});

/** Fox Forest with its audio slots replaced: `sfx` slots played by the given behaviors. */
function withAudio(
  sfx: Record<string, 'collectible' | 'hazard' | 'none'>,
  music?: string,
  title?: string,
): GameManifest {
  const manifest = reference('fox-forest');
  for (const [slot, def] of Object.entries(manifest.assets))
    if (def.kind === 'sfx' || def.kind === 'music') delete manifest.assets[slot];
  for (const entity of Object.values(manifest.entities))
    for (const b of entity.behaviors) if ('sfx' in b) delete b.sfx;
  for (const scene of manifest.scenes) delete scene.music;
  for (const [slot, by] of Object.entries(sfx)) {
    manifest.assets[slot] = { kind: 'sfx' };
    if (by === 'none') continue;
    const entity = Object.values(manifest.entities).find((e) =>
      e.behaviors.some((b) => b.type === by && !('sfx' in b && b.sfx)),
    )!;
    const behavior = entity.behaviors.find((b) => b.type === by)!;
    (behavior as { sfx?: string }).sfx = slot;
  }
  if (music) {
    manifest.assets[music] = { kind: 'music' };
    manifest.scenes[0]!.music = music;
  }
  if (title) manifest.title = title;
  return manifest;
}

describe('sound picks', () => {
  it('matches sounds by what plays them and their names', () => {
    expect(pickSounds(reference('fox-forest'), catalog)).toEqual({
      ding: 'sfx/chime.m4a',
      boing: 'sfx/stomp.m4a',
      ouch: 'sfx/ouch.m4a',
      'forest-tune': 'music/adventure.m4a',
    });
    expect(pickSounds(reference('cat-vs-broccoli'), catalog)).toMatchObject({
      munch: 'sfx/nom.m4a',
    });
  });

  it('only gives a behavior a sound made for its job', () => {
    // A collectible's "laser" is still a pickup sound, not a shot.
    const picks = pickSounds(withAudio({ laser: 'collectible', bark: 'hazard' }), catalog);
    const roles = (ref: string) => catalog.sounds.find((s) => `sfx/${s.id}.m4a` === ref)!.roles;
    expect(roles(picks.laser!)).toContain('collect');
    expect(picks.bark).toBe('sfx/ouch.m4a');
  });

  it('uses the name alone for sounds scripts play', () => {
    expect(
      pickSounds(withAudio({ jump: 'none', 'level-win': 'none', explosion: 'none' }), catalog),
    ).toEqual({ jump: 'sfx/jump.m4a', 'level-win': 'sfx/win.m4a', explosion: 'sfx/boom.m4a' });
  });

  it('falls back to a pop rather than a beep', () => {
    expect(pickSounds(withAudio({ wibble: 'none' }), catalog)).toEqual({ wibble: 'sfx/pop.m4a' });
  });

  it('gives different slots different sounds when it can', () => {
    // Two sounds fit "pickup" and "collect" equally well: each slot gets one.
    const picks = pickSounds(withAudio({ pickup: 'none', collect: 'none' }), catalog);
    expect(picks.pickup).not.toBe(picks.collect);
  });

  it('picks music that fits the game', () => {
    const music = (slot: string, title: string) =>
      pickSounds(withAudio({}, slot, title), catalog)[slot];
    expect(music('spooky-tune', 'Fox Forest')).toBe('music/spooky.m4a');
    expect(music('tune', 'Rocket to the Moon')).toBe('music/space.m4a');
    expect(music('tune', 'Penguin Ocean Swim')).toBe('music/calm.m4a');
    expect(music('tune', 'Turbo Race')).toBe('music/fast.m4a');
    expect(music('tune', 'Blip')).toBe('music/happy.m4a');
  });

  it("music follows the game's mood unless the music slot names one", () => {
    const spooky = withAudio({}, 'tune', 'Fox Run');
    spooky.display = { ...spooky.display, mood: 'spooky' };
    expect(pickSounds(spooky, catalog).tune).toBe('music/spooky.m4a');
    const named = withAudio({}, 'space-tune', 'Fox Run');
    named.display = { ...named.display, mood: 'cozy' };
    expect(pickSounds(named, catalog)['space-tune']).toBe('music/space.m4a');
  });

  it('every catalog sound, music loop and license exists', () => {
    for (const s of catalog.sounds) {
      expect(existsSync(join(SOUNDS_DIR, 'sfx', `${s.id}.m4a`)), s.id).toBe(true);
      expect(existsSync(join(SOUNDS_DIR, 'licenses', `${s.pack}.txt`)), s.pack).toBe(true);
    }
    for (const m of catalog.music)
      expect(existsSync(join(SOUNDS_DIR, 'music', `${m.id}.m4a`)), m.id).toBe(true);
    expect(existsSync(join(SOUNDS_DIR, 'licenses', 'sparkplay-music.txt'))).toBe(true);
  });

  it('copies the picked sounds and their licenses into the game', () => {
    const dir = mkdtempSync(join(tmpdir(), 'sounds-'));
    temps.push(dir);
    const pack = attachSounds(reference('fox-forest'), dir);
    expect(pack).toEqual({
      ding: 'sounds/sfx/chime.m4a',
      boing: 'sounds/sfx/stomp.m4a',
      ouch: 'sounds/sfx/ouch.m4a',
      'forest-tune': 'sounds/music/adventure.m4a',
    });
    for (const file of [
      'sfx/chime.m4a',
      'music/adventure.m4a',
      'licenses/kenney-interface-sounds.txt',
      'licenses/kenney-impact-sounds.txt',
      'licenses/sparkplay-music.txt',
    ])
      expect(existsSync(join(dir, 'public/sounds', file)), file).toBe(true);
  });

  it('launches get sounds; sneak peeks keep their beeps', () => {
    const root = mkdtempSync(join(tmpdir(), 'sounds-write-'));
    temps.push(root);
    const assetsOf = (dir: string) =>
      JSON.parse(readFileSync(join(dir, 'src/asset-pack.json'), 'utf8')) as Record<string, string>;
    const launch = writeGame(reference('fox-forest'), undefined, { id: 'launch', root });
    expect(assetsOf(launch.dir).ding).toBe('sounds/sfx/chime.m4a');
    const peek = writeGame(reference('fox-forest'), undefined, {
      id: 'peek',
      root,
      sneakPeek: true,
    });
    expect(assetsOf(peek.dir).ding).toBeUndefined();
  });
});
