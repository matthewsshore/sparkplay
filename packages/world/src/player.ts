/**
 * The world player: runs any world description in the browser. You walk around a land (keys or
 * a joystick), your pet follows, you pick up the world's coins, say hi to wild pets to make
 * friends (they follow you instead), walk through portals to the other lands (once your level
 * opens them) and into your home. Things with a model in the world's art map are drawn with it;
 * the rest get a simple stand-in shape, so every world runs whatever art exists.
 *
 * The world player is Sparkplay's own code (one player for every world), not a kid's game, so it
 * isn't held to the game rules; it still loads only its own files.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { addOutline, makeOutlineMaterial, mixColor, moodLook } from '@sparkplay/sdk/three-look';
import { skyOf, type World, type WorldSky } from '@sparkplay/spec';
import { LAND_RADIUS, layoutWorld, rng, seedOf, type LandLayout, type Spot } from './layout.js';
import { groundColor, levelFor, placeholderColor, thingHeight, type Role } from './rules.js';
import { groundTexture, makeSky, type Sky } from './sky.js';

/** Each thing's model URL (relative to the page), or null for a stand-in shape. */
export type ArtMap = Record<string, string | null>;

export interface WorldOptions {
  /** `window.__world` for tests and screenshots (state, teleport). Off in real builds. */
  testApi?: boolean;
}

interface Model {
  scene: THREE.Object3D;
  clips: THREE.AnimationClip[];
  skinned: boolean;
}

interface Walker {
  object: THREE.Object3D;
  mixer?: THREE.AnimationMixer;
  clips: Map<string, THREE.AnimationClip>;
  playing?: string;
}

const SPEED = 7;
const PET_SPEED = 8.5;
/** Close behind and above you, like Tyler's game (and a little higher indoors). */
const CAMERA = new THREE.Vector3(0, 3.6, 8.2);

export async function startWorld(
  container: HTMLElement,
  world: World,
  art: ArtMap,
  options: WorldOptions = {},
): Promise<{ destroy(): void }> {
  const layouts = layoutWorld(world);
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.appendChild(renderer.domElement);
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 400);
  const hud = makeHud(container);

  // Models load once, then are copied for each use.
  const loader = new GLTFLoader();
  const models = new Map<string, Model | null>();
  const urls = [...new Set(Object.values(art).filter((u): u is string => !!u))];
  await Promise.all(
    urls.map((url) =>
      loader.loadAsync(url).then(
        (gltf) => {
          let skinned = false;
          gltf.scene.traverse((c) => {
            if ((c as THREE.Mesh).isMesh) {
              c.castShadow = true;
              c.receiveShadow = true;
            }
            if ((c as THREE.SkinnedMesh).isSkinnedMesh) skinned = true;
          });
          models.set(url, { scene: gltf.scene, clips: gltf.animations, skinned });
        },
        () => models.set(url, null),
      ),
    ),
  );

  const state = {
    land: 0,
    inside: false,
    coins: 0,
    xp: 0,
    friends: [] as string[],
    pet: world.pets.starters[0]!,
  };

  let scene = new THREE.Scene();
  let outline: THREE.Material | null = null;
  let player!: Walker;
  let pet!: Walker;
  let wild: (Walker & { species: string; home: Spot; target: Spot; befriended: boolean })[] = [];
  let pickups: { object: THREE.Object3D; spot: Spot; respawn: number }[] = [];
  let portals: (Spot & { to: string })[] = [];
  let door: Spot | undefined;
  let exitDoor: Spot | undefined;
  const random = rng(seedOf(world.id));

  /** A copy of a thing's model fitted to a height, or its stand-in shape. */
  const make = (thing: string, role: Role, height = thingHeight(thing, role)): Walker => {
    const url = art[thing];
    const model = url ? models.get(url) : undefined;
    let object: THREE.Object3D;
    let clips = new Map<string, THREE.AnimationClip>();
    let mixer: THREE.AnimationMixer | undefined;
    if (model) {
      const copy = model.skinned ? cloneSkinned(model.scene) : model.scene.clone(true);
      object = fit(copy, height, role !== 'player' && role !== 'pet');
      if (model.clips.length) {
        mixer = new THREE.AnimationMixer(copy);
        clips = new Map(model.clips.map((c) => [c.name, c]));
        // Stand in the idle pose rather than the T-pose a rig is stored in.
        const idle = clips.get('idle');
        if (idle) mixer.clipAction(idle).play();
      }
    } else {
      object = standIn(thing, role, height);
    }
    if (outline && role !== 'ground') addOutline(object, outline);
    return { object, clips, ...(mixer && { mixer }) };
  };

  const place = (w: Walker, s: Spot, turn = 0) => {
    w.object.position.set(s.x, 0, s.z);
    w.object.rotation.y = turn;
    scene.add(w.object);
    return w;
  };

  let sky: Sky | undefined;
  const lights = (mood: World['mood'], skyKind?: WorldSky, seed = '') => {
    const look = moodLook(mood);
    if (skyKind) {
      sky = makeSky(skyKind, seed);
      scene.add(sky.group);
      const fog = mixColor(sky.look.fog, look.tint, look.tintAmount * 0.5);
      scene.background = new THREE.Color(fog);
      scene.fog = new THREE.Fog(fog, sky.look.fogNear, sky.look.fogFar);
    } else {
      sky = undefined;
      const plain = mixColor('#b9dcf0', look.tint, look.tintAmount);
      scene.background = new THREE.Color(plain);
      scene.fog = new THREE.Fog(plain, 30, 80);
    }
    // Snow, night, space and the sea have cool light whatever the mood (a cozy sun turned snow
    // into peach sand).
    const cool = skyKind && ['snow', 'night', 'space', 'underwater'].includes(skyKind) ? 0.7 : 0;
    const coolSky = mixColor(look.sky, sky?.look.horizon ?? '#ffffff', cool);
    const coolSun = mixColor(look.sun, '#f2f7ff', cool);
    scene.add(new THREE.HemisphereLight(coolSky, look.ground, look.skyLight));
    const sun = new THREE.DirectionalLight(coolSun, look.sunLight);
    sun.position.set(-20, 40, 25);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, far: 120 });
    scene.add(sun, sun.target);
    outline = look.outline ? makeOutlineMaterial(look.outline) : null;
  };

  const spawnCharacters = (at: Spot) => {
    player = place(make(world.player, 'player'), at, Math.PI);
    const species = world.pets.species.find((s) => s.id === state.pet)!;
    pet = place(make(species.thing, 'pet'), { x: at.x + 1.5, z: at.z + 1 }, Math.PI);
  };

  /** Builds a land's scene, with you arriving at `at`. */
  const showLand = (index: number, at?: Spot) => {
    scene = new THREE.Scene();
    const layout: LandLayout = layouts[index]!;
    state.land = index;
    state.inside = false;
    lights(
      layout.land.mood ?? world.mood,
      skyOf(layout.land, world),
      `${world.id}/${layout.land.id}`,
    );
    const groundSize = (LAND_RADIUS + 60) * 2;
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(groundSize, groundSize),
      new THREE.MeshStandardMaterial({
        map: groundTexture(layout, groundColor(layout.land.ground), groundSize),
        roughness: 1,
      }),
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);
    for (const a of layout.areas) {
      a.things.forEach((t, i) => place(make(t.thing, i === 0 ? 'landmark' : 'prop'), t, t.turn));
    }
    for (const s of layout.scenery) place(make(s.thing, 'scenery'), s, s.turn);
    for (const e of layout.edge) place(make(e.thing, 'edge'), e, e.turn);
    portals = layout.portals.map((p) => {
      scene.add(portalRing(p, levelFor(world, p.to) > level()));
      return { x: p.x, z: p.z, to: p.to };
    });
    door = undefined;
    if (layout.home) {
      place(make(layout.home.thing, 'home'), layout.home, layout.home.turn);
      door = layout.home.door;
      scene.add(marker(door, '#ffd166'));
    }
    pickups = layout.pickups.map((spot) => {
      const w = make(world.coins.thing, 'pickup');
      w.object.add(glow());
      place(w, spot);
      return { object: w.object, spot, respawn: 0 };
    });
    wild = layout.wildPets
      .filter((w) => !state.friends.includes(w.species))
      .map((w) => {
        const species = world.pets.species.find((s) => s.id === w.species)!;
        const walker = place(make(species.thing, 'pet'), w, random() * 6);
        return { ...walker, species: w.species, home: w, target: w, befriended: false };
      });
    spawnCharacters(at ?? layout.start);
    hud.place(layout.land.name);
  };

  /** Inside your home: one room per room built, furniture from the world's catalog. */
  const showHome = () => {
    scene = new THREE.Scene();
    state.inside = true;
    lights('cozy');
    const starter = world.homes.kinds.find((h) => h.id === world.homes.starter)!;
    const rooms = starter.rooms.filter((r) => r.price === undefined).length;
    const width = 12 * rooms;
    const floor = new THREE.Mesh(
      new THREE.BoxGeometry(width, 0.2, 12),
      new THREE.MeshStandardMaterial({ color: '#d9b38c' }),
    );
    floor.position.y = -0.1;
    floor.receiveShadow = true;
    scene.add(floor);
    const wall = new THREE.MeshStandardMaterial({ color: '#f3e7d3' });
    for (const [w, d, x, z] of [
      [width, 0.3, 0, -6],
      [0.3, 12, -width / 2, 0],
      [0.3, 12, width / 2, 0],
    ] as const) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, 4, d), wall);
      m.position.set(x, 2, z);
      m.receiveShadow = true;
      scene.add(m);
    }
    // A couple of each kind of furniture: along the back wall, then the side walls.
    const pieces = world.homes.furniture.flatMap((f) => f.things.slice(0, 2));
    const back = Math.min(pieces.length, Math.floor((width - 2) / 2.2));
    pieces.forEach((thing, i) => {
      if (i < back) {
        const x = (i / Math.max(1, back - 1) - 0.5) * (width - 3);
        place(make(thing, 'furniture'), { x, z: -4.6 }, 0);
      } else {
        const k = i - back;
        const side = k % 2 ? 1 : -1;
        const z = -2.2 + Math.floor(k / 2) * 2.2;
        place(make(thing, 'furniture'), { x: side * (width / 2 - 1.3), z }, -side * (Math.PI / 2));
      }
    });
    exitDoor = { x: 0, z: 5.5 };
    scene.add(marker(exitDoor, '#ffd166'));
    spawnCharacters({ x: 0, z: 3.5 });
    hud.place(starter.name);
  };

  const level = () => levelFor(world, undefined, state.xp);
  const earn = (coins: number, xp: number) => {
    state.coins += coins;
    state.xp += xp;
    hud.wallet(world.coins.name, state.coins, level(), state.friends.length);
  };

  // Input: keys, and a joystick on touch screens (a finger dragged on the left half).
  const keys = new Set<string>();
  const stick = { x: 0, z: 0, id: -1, ox: 0, oy: 0 };
  let act = false;
  const onKey = (e: KeyboardEvent, down: boolean) => {
    keys[down ? 'add' : 'delete'](e.key.toLowerCase());
    if (down && (e.key === 'e' || e.key === ' ')) act = true;
  };
  const kd = (e: KeyboardEvent) => onKey(e, true);
  const ku = (e: KeyboardEvent) => onKey(e, false);
  window.addEventListener('keydown', kd);
  window.addEventListener('keyup', ku);
  const canvas = renderer.domElement;
  canvas.addEventListener('pointerdown', (e) => {
    if (e.clientX < window.innerWidth / 2 && stick.id < 0)
      Object.assign(stick, { id: e.pointerId, ox: e.clientX, oy: e.clientY });
    else act = true;
  });
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerId !== stick.id) return;
    const dx = (e.clientX - stick.ox) / 60;
    const dy = (e.clientY - stick.oy) / 60;
    const m = Math.max(1, Math.hypot(dx, dy));
    Object.assign(stick, { x: dx / m, z: dy / m });
  });
  const release = (e: PointerEvent) => {
    if (e.pointerId === stick.id) Object.assign(stick, { id: -1, x: 0, z: 0 });
  };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
  hud.onAct(() => (act = true));

  let time = 0;
  /**
   * Characters without animations (generated sea creatures, a mermaid, stand-in shapes) move in
   * code: a gentle bob and sway, quicker while moving. No rig needed, so legless creatures work.
   */
  const wobble = (w: Walker, speed: number) => {
    const inner = w.object.children[0];
    if (!inner) return;
    const moving = speed > 0.5;
    const t = time * (moving ? 9 : 2.5) + w.object.id;
    const base = ((inner.userData as { baseY?: number }).baseY ??= inner.position.y);
    inner.position.y = base + Math.abs(Math.sin(t)) * (moving ? 0.14 : 0.05);
    inner.rotation.z = Math.sin(t) * (moving ? 0.1 : 0.04);
  };
  const animate = (w: Walker, speed: number) => {
    if (!w.mixer) return wobble(w, speed);
    const name =
      speed > 5 && w.clips.has('run')
        ? 'run'
        : speed > 0.5 && w.clips.has('walk')
          ? 'walk'
          : speed > 0.5 && w.clips.has('run')
            ? 'run'
            : 'idle';
    if (name !== w.playing && w.clips.has(name)) {
      const next = w.mixer.clipAction(w.clips.get(name)!);
      const prev = w.playing ? w.mixer.clipAction(w.clips.get(w.playing)!) : undefined;
      next.reset().play();
      if (prev) next.crossFadeFrom(prev, 0.15, false);
      w.playing = name;
    }
  };
  const follow = (w: Walker, target: THREE.Vector3, keep: number, speed: number, dt: number) => {
    const to = target.clone().sub(w.object.position).setY(0);
    const d = to.length();
    let moved = 0;
    if (d > keep) {
      moved = Math.min(speed, (d - keep) * 3);
      w.object.position.addScaledVector(to.normalize(), moved * dt);
      w.object.rotation.y = Math.atan2(to.x, to.z);
    }
    animate(w, moved);
  };

  showLand(0);
  hud.wallet(world.coins.name, 0, 1, 0);

  /** A fixed camera for pictures (test builds only); null follows you. */
  let fixedCamera: { at: THREE.Vector3; target: THREE.Vector3 } | null = null;
  const clock = new THREE.Clock();
  let frame = 0;
  const tick = () => {
    const dt = Math.min(0.05, clock.getDelta());
    time += dt;
    // Move.
    let mx =
      (keys.has('d') || keys.has('arrowright') ? 1 : 0) -
      (keys.has('a') || keys.has('arrowleft') ? 1 : 0);
    let mz =
      (keys.has('s') || keys.has('arrowdown') ? 1 : 0) -
      (keys.has('w') || keys.has('arrowup') ? 1 : 0);
    if (stick.id >= 0) [mx, mz] = [stick.x, stick.z];
    const m = Math.hypot(mx, mz);
    const p = player.object.position;
    if (m > 0.1) {
      p.x += (mx / Math.max(1, m)) * SPEED * dt;
      p.z += (mz / Math.max(1, m)) * SPEED * dt;
      player.object.rotation.y = Math.atan2(mx, mz);
    }
    const limit = state.inside ? 5 : LAND_RADIUS;
    const r = Math.hypot(p.x, p.z);
    if (!state.inside && r > limit) p.multiplyScalar(limit / r);
    if (state.inside) {
      p.x = THREE.MathUtils.clamp(p.x, -5.5 * 3, 5.5 * 3);
      p.z = THREE.MathUtils.clamp(p.z, -5, 5.8);
    }
    animate(player, m > 0.1 ? SPEED * Math.min(1, m) : 0);
    // Your pet keeps close.
    follow(pet, p, 1.8, PET_SPEED, dt);

    let prompt = '';
    if (!state.inside) {
      // Pick-ups bob and spin; walk into one to collect it; it grows back elsewhere.
      for (const k of pickups) {
        if (k.respawn > 0) {
          k.respawn -= dt;
          if (k.respawn <= 0) k.object.visible = true;
          continue;
        }
        k.object.position.y = 0.4 + Math.sin(time * 2 + k.spot.x) * 0.15;
        k.object.rotation.y += dt * 1.5;
        if (Math.hypot(p.x - k.spot.x, p.z - k.spot.z) < 1.1) {
          k.object.visible = false;
          k.respawn = 15 + random() * 15;
          earn(5, 3);
          hud.pop(`+5 ${world.coins.name}`);
        }
      }
      // Wild pets wander near their spot, and come over when you're close.
      for (const w of wild) {
        const near = Math.hypot(p.x - w.object.position.x, p.z - w.object.position.z) < 2.6;
        if (near) {
          follow(w, p, 1.6, 2, dt);
          const species = world.pets.species.find((s) => s.id === w.species)!;
          prompt = `Say hi to the ${species.name}!`;
          if (act) {
            act = false;
            state.friends.push(w.species);
            state.pet = w.species;
            earn(0, 40);
            hud.pop(`You made friends with a ${species.name}!`);
            const at = { x: p.x, z: p.z };
            scene.remove(w.object, pet.object);
            wild = wild.filter((x) => x !== w);
            pet = place(make(species.thing, 'pet'), { x: at.x + 1.2, z: at.z + 1 });
            break;
          }
        } else {
          if (Math.hypot(w.target.x - w.object.position.x, w.target.z - w.object.position.z) < 0.4)
            w.target = { x: w.home.x + (random() - 0.5) * 6, z: w.home.z + (random() - 0.5) * 6 };
          follow(w, new THREE.Vector3(w.target.x, 0, w.target.z), 0.3, 1.5, dt);
        }
      }
      // Portals.
      for (const g of portals) {
        if (Math.hypot(p.x - g.x, p.z - g.z) < 1.8) {
          const to = world.lands.findIndex((l) => l.id === g.to);
          const needs = levelFor(world, g.to);
          if (needs > level()) {
            prompt = `Opens at level ${needs}`;
          } else {
            const from = layouts[state.land]!.land.id;
            showLand(to, layouts[to]!.arrivals[from]);
            earn(0, 0);
            return void (frame = requestAnimationFrame(tick));
          }
        }
      }
      if (door && Math.hypot(p.x - door.x, p.z - door.z) < 1.6) {
        showHome();
        return void (frame = requestAnimationFrame(tick));
      }
    } else if (exitDoor && Math.hypot(p.x - exitDoor.x, p.z - exitDoor.z) < 1.2) {
      const layout = layouts[0]!;
      showLand(
        0,
        layout.home ? { x: layout.home.door.x * 1.08, z: layout.home.door.z * 1.08 } : undefined,
      );
      return void (frame = requestAnimationFrame(tick));
    }
    act = false;
    hud.prompt(prompt);

    for (const w of [player, pet, ...wild]) w.mixer?.update(dt);
    sky?.update(dt, time, p);
    if (fixedCamera) {
      camera.position.copy(fixedCamera.at);
      camera.lookAt(fixedCamera.target);
    } else {
      camera.position.copy(p).add(state.inside ? new THREE.Vector3(0, 7, 9) : CAMERA);
      camera.lookAt(p.x, p.y + (state.inside ? 1.2 : 2.2), p.z - (state.inside ? 1.5 : 6));
    }
    const { clientWidth: cw, clientHeight: ch } = container;
    if (canvas.width !== Math.floor(cw * renderer.getPixelRatio())) {
      renderer.setSize(cw, ch, false);
      canvas.style.width = '100%';
      canvas.style.height = '100%';
      camera.aspect = cw / ch;
      camera.updateProjectionMatrix();
    }
    renderer.render(scene, camera);
    frame = requestAnimationFrame(tick);
  };
  frame = requestAnimationFrame(tick);

  if (options.testApi)
    (window as unknown as { __world: unknown }).__world = {
      state: () => ({
        ...state,
        land: world.lands[state.land]!.id,
        level: level(),
        x: player.object.position.x,
        z: player.object.position.z,
      }),
      teleport: (x: number, z: number) => player.object.position.set(x, 0, z),
      layout: () => layouts,
      grant: (xp: number) => earn(0, xp),
      /** Holds the camera at a spot looking at another, for pictures; no arguments follows you. */
      camera: (...a: number[]) => {
        fixedCamera =
          a.length >= 6
            ? {
                at: new THREE.Vector3(a[0], a[1], a[2]),
                target: new THREE.Vector3(a[3], a[4], a[5]),
              }
            : null;
      },
      /** Hides the heads-up display (for pictures). */
      hud: (show: number) => {
        const el = container.querySelector<HTMLElement>('[data-w]')?.parentElement;
        if (el) el.style.display = show ? '' : 'none';
      },
      /** Where the wild pets are now (they wander). */
      wild: () =>
        wild.map((w) => ({ species: w.species, x: w.object.position.x, z: w.object.position.z })),
    };

  return {
    destroy() {
      cancelAnimationFrame(frame);
      window.removeEventListener('keydown', kd);
      window.removeEventListener('keyup', ku);
      renderer.dispose();
      container.replaceChildren();
    },
  };
}

/** Scales a model to a height, feet on the ground, centred. */
function fit(model: THREE.Object3D, height: number, byLargest: boolean): THREE.Object3D {
  model.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model);
  const size = box.getSize(new THREE.Vector3());
  const s = height / Math.max(byLargest ? Math.max(size.x, size.y, size.z) : size.y, 1e-6);
  const center = box.getCenter(new THREE.Vector3());
  model.scale.multiplyScalar(s);
  model.position.set(-center.x * s, -box.min.y * s, -center.z * s);
  const group = new THREE.Group();
  group.add(model);
  return group;
}

/** A simple shape for a thing with no model: trees are cones, pick-ups gems, the rest boxes. */
function standIn(thing: string, role: Role, height: number): THREE.Object3D {
  const color = placeholderColor(thing);
  const material = new THREE.MeshStandardMaterial({ color, roughness: 0.7 });
  const group = new THREE.Group();
  let mesh: THREE.Mesh;
  if (role === 'pickup') mesh = new THREE.Mesh(new THREE.OctahedronGeometry(height / 2), material);
  else if (role === 'player' || role === 'pet')
    mesh = new THREE.Mesh(new THREE.CapsuleGeometry(height * 0.28, height * 0.4, 6, 12), material);
  else if (/tree|plant|kelp|fern|bush|flower|coral|seaweed|lollipop|cane|grass/.test(thing))
    mesh = new THREE.Mesh(new THREE.ConeGeometry(height * 0.32, height, 10), material);
  else if (role === 'home') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(6, 3.6, 6), material);
    body.position.y = 1.8;
    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(4.8, 2.6, 4),
      new THREE.MeshStandardMaterial({ color: new THREE.Color(color).offsetHSL(0, 0, -0.2) }),
    );
    roof.position.y = 4.9;
    roof.rotation.y = Math.PI / 4;
    for (const m of [body, roof]) {
      m.castShadow = true;
      group.add(m);
    }
    return group;
  } else {
    const w = role === 'edge' ? height * 0.8 : height * 0.6;
    mesh = new THREE.Mesh(new THREE.BoxGeometry(w, height, w * 0.8), material);
  }
  mesh.position.y = role === 'pickup' ? 0 : height / 2;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
  return group;
}

function portalRing(at: Spot, locked: boolean): THREE.Object3D {
  const group = new THREE.Group();
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(1.6, 0.25, 12, 40),
    new THREE.MeshStandardMaterial({
      color: locked ? '#9aa0b5' : '#b48cff',
      emissive: locked ? '#000000' : '#7c4dff',
      emissiveIntensity: 0.8,
    }),
  );
  ring.position.y = 1.9;
  ring.castShadow = true;
  const fill = new THREE.Mesh(
    new THREE.CircleGeometry(1.45, 32),
    new THREE.MeshBasicMaterial({
      color: locked ? '#c7cbd8' : '#d9c8ff',
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
    }),
  );
  fill.position.y = 1.9;
  group.add(ring, fill);
  group.position.set(at.x, 0, at.z);
  group.rotation.y = Math.atan2(-at.x, -at.z);
  return group;
}

function marker(at: Spot, color: string): THREE.Object3D {
  const m = new THREE.Mesh(
    new THREE.RingGeometry(0.7, 1, 32),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.8 }),
  );
  m.rotation.x = -Math.PI / 2;
  m.position.set(at.x, 0.05, at.z);
  return m;
}

function glow(): THREE.Object3D {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,240,180,0.9)');
    g.addColorStop(1, 'rgba(255,240,180,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
  }
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: new THREE.CanvasTexture(canvas),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  sprite.scale.setScalar(1.6);
  sprite.position.y = 0.2;
  return sprite;
}

/** The heads-up display: wallet, level, friends, the place's name and what you can do here. */
function makeHud(container: HTMLElement) {
  const el = document.createElement('div');
  el.style.cssText =
    'position:absolute;inset:0;pointer-events:none;font:600 16px system-ui,sans-serif;color:#2b2a4a';
  el.innerHTML = `
    <div data-w style="position:absolute;top:12px;left:12px;background:#fffdf7;border-radius:16px;padding:10px 14px;box-shadow:0 2px 8px #0002"></div>
    <div data-p style="position:absolute;top:12px;right:12px;background:#fffdf7;border-radius:16px;padding:10px 14px;box-shadow:0 2px 8px #0002"></div>
    <button data-a style="position:absolute;bottom:28px;left:50%;transform:translateX(-50%);display:none;pointer-events:auto;border:0;border-radius:18px;padding:14px 22px;background:#ff8a3d;color:#fff;font:700 18px system-ui;box-shadow:0 3px 0 #c45f1d"></button>
    <div data-pop style="position:absolute;top:30%;left:50%;transform:translateX(-50%);font:800 22px system-ui;color:#fff;text-shadow:0 2px 4px #0006;opacity:0;transition:opacity .4s"></div>`;
  container.style.position = 'relative';
  container.appendChild(el);
  const q = (k: string) => el.querySelector<HTMLElement>(`[data-${k}]`)!;
  let popTimer = 0;
  return {
    wallet(name: string, coins: number, level: number, friends: number) {
      q('w').textContent = `⭐ Level ${level}   ·   ${coins} ${name}   ·   🐾 ${friends}`;
    },
    place(name: string) {
      q('p').textContent = name;
    },
    prompt(text: string) {
      const b = q('a');
      b.style.display = text ? 'block' : 'none';
      if (b.textContent !== text) b.textContent = text;
    },
    pop(text: string) {
      const p = q('pop');
      p.textContent = text;
      p.style.opacity = '1';
      clearTimeout(popTimer);
      popTimer = window.setTimeout(() => (p.style.opacity = '0'), 1200);
    },
    onAct(fn: () => void) {
      q('a').addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        fn();
      });
    },
  };
}
