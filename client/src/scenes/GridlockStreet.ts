import * as THREE from 'three';
import { mulberry32 } from '@laststop/shared';
import { Npc, type NpcConfig } from '../world/Npc';
import {
  addBarrel,
  addBench,
  addBox,
  addBuilding,
  addCable,
  addCrates,
  addDumpster,
  addFence,
  addLamp,
  addNoodleCart,
  addPlane,
  addPoster,
  addSign,
  createCtx,
  createVehicle,
  emissive,
  hitbox,
  m,
  type BuildCtx,
  type Collider,
} from '../world/props';
import { noiseTexture, paperTexture, PublicScreen, softDot } from '../world/textures';

/**
 * Gridlock street at dusk: the intro level.
 * Layout (z negative = away from the start point):
 *   street  x in [-13, 13], z in [-40, 34]
 *   plaza with gantry screen at z = -6
 *   Block 14 (player's home) closes the street at z = -40
 *   east courtyard (hiding spot) x in [13.5, 22], z in [-34, -24], entered from the street at z in [-28, -24]
 */
export const STREET = {
  start: { x: 0, z: 30, yaw: 0 },
  bounds: { minX: -12.9, maxX: 22.4, minZ: -39.5, maxZ: 33.4 },
  door: new THREE.Vector3(0, 0, -39.5),
  hideZone: { minX: 14.2, maxX: 21.5, minZ: -33.2, maxZ: -26.2 },
  forecourtTrigger: { minX: -12, maxX: 12.5, maxZ: -24 },
  vanPos: new THREE.Vector3(5.5, 0, -33),
  gantryPos: new THREE.Vector3(0, 9.5, -6),
};

export interface StreetScene {
  root: THREE.Group;
  colliders: Collider[];
  /** Solid meshes used to block the interaction ray. */
  occluders: THREE.Object3D[];
  screens: { screen: PublicScreen; kind: 'gantry' | 'shelter' | 'cart' }[];
  npcs: Map<string, Npc>;
  ambient: Npc[];
  tomas: Npc;
  kip: Npc;
  newsstand: THREE.Object3D;
  van: THREE.Group;
  vanLights: THREE.Mesh[];
  blockDoor: THREE.Mesh;
  doorGlow: THREE.PointLight;
  lampHeads: THREE.Vector3[];
  lampLights: THREE.PointLight[];
  cars: { group: THREE.Group; lane: number; speed: number; dir: 1 | -1 }[];
  neon: BuildCtx['neon'];
  steam: THREE.Points;
  update(dt: number, t: number, player: THREE.Vector3): string[];
  spawnNpc(cfg: NpcConfig): Npc;
}

const SKINS = ['#f1c9a5', '#d9a37e', '#b97a56', '#8d5a3c', '#f4d6bd'];
const TOPS = ['#ff6b8a', '#4fc3c8', '#ffc552', '#8d7be0', '#ff8a4d', '#6fb7ff', '#e5e0d0'];
const BOTTOMS = ['#3b4a7a', '#5b3b6e', '#2f6b73', '#7a4a3b', '#3a3a52'];
const HAIRS = ['#2a1a2a', '#5a3524', '#caa05a', '#1d1d28', '#8a4a3a'];

export function buildGridlockStreet(seed = 14): StreetScene {
  const ctx = createCtx(seed);
  const r = ctx.rand;
  const { root, colliders } = ctx;
  const occluders: THREE.Object3D[] = [];

  /* ------------------------------ ground ------------------------------ */
  const dust = new THREE.MeshStandardMaterial({ map: noiseTexture('#d8946e', 0.2, 3, 256, 40), roughness: 1 });
  addPlane(ctx, 0, -0.06, 0, 600, 600, dust);
  const asphaltMap = noiseTexture('#6b5a86', 0.18, 7, 256, 1);
  asphaltMap.repeat.set(4, 20);
  const asphalt = new THREE.MeshStandardMaterial({ map: asphaltMap, roughness: 0.42, metalness: 0.08 });
  addPlane(ctx, 0, 0, -3, 26, 84, asphalt);
  const walk = new THREE.MeshStandardMaterial({ color: '#f0c3a6', roughness: 0.85 });
  for (const sx of [-1, 1]) {
    addBox(ctx, sx * 14.7, -0.2, -3, 3.6, 0.4, 84, walk, { shadow: false }); // sidewalk slab
    addBox(ctx, sx * 12.97, -0.2, -3, 0.3, 0.52, 84, m('#c9a08c'), { shadow: false }); // curb (protrudes: no coplanar faces)
  }
  // lane markings: yellow dashes + side lines
  const yellow = new THREE.MeshBasicMaterial({ color: '#ffd25a' });
  for (let z = 32; z > -40; z -= 4) {
    const d = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 2), yellow);
    d.rotation.x = -Math.PI / 2;
    d.position.set(0, 0.012, z);
    root.add(d);
  }
  // crosswalk at the plaza
  const white = new THREE.MeshBasicMaterial({ color: '#f6efe6' });
  for (let i = -5; i <= 5; i++) {
    const s = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 3), white);
    s.rotation.x = -Math.PI / 2;
    s.position.set(i * 1.9, 0.012, 3);
    root.add(s);
  }
  // wet puddles: mirror-like patches that catch the sky
  const puddleMat = new THREE.MeshStandardMaterial({ color: '#8a6fb0', roughness: 0.05, metalness: 0.85 });
  for (let i = 0; i < 9; i++) {
    const p = new THREE.Mesh(new THREE.CircleGeometry(0.8 + r() * 1.6, 20), puddleMat);
    p.rotation.x = -Math.PI / 2;
    p.scale.y = 0.55 + r() * 0.4;
    p.position.set((r() - 0.5) * 20, 0.02, 30 - r() * 66);
    root.add(p);
  }

  /* ---------------------------- buildings ----------------------------- */
  const west = [
    { z: 26, d: 16, h: 15, shop: undefined },
    { z: 11, d: 14, h: 19, shop: { label: 'LAUNDRY 24', bg: '#2fa9a0', fg: '#fff6e0' } },
    { z: -3, d: 14, h: 13, shop: { label: 'TRAM CAFE', bg: '#f2b441', fg: '#3a2250' } },
    { z: -17, d: 14, h: 17, shop: undefined },
    { z: -31, d: 14, h: 14, shop: { label: 'HARDWARE', bg: '#d94f6a', fg: '#fff6e0' } },
    { z: -45, d: 14, h: 12, shop: undefined },
  ];
  const east = [
    { z: 26, d: 16, h: 16, shop: undefined },
    { z: 11, d: 14, h: 14, shop: { label: 'PHARMACY', bg: '#6b5bd2', fg: '#ffffff' } },
    { z: -3, d: 14, h: 18, shop: { label: 'NOODLE BAR', bg: '#ff8a4d', fg: '#3a2250' } },
    { z: -17, d: 14, h: 15, shop: undefined },
  ];
  west.forEach((b, i) =>
    occluders.push(addBuilding(ctx, { x: -19.5, z: b.z, w: 13, d: b.d, h: b.h, face: 'px', seed: 100 + i, shop: b.shop, lit: 0.4 })),
  );
  east.forEach((b, i) =>
    occluders.push(addBuilding(ctx, { x: 19.5, z: b.z, w: 13, d: b.d, h: b.h, face: 'nx', seed: 200 + i, shop: b.shop, lit: 0.4 })),
  );

  // courtyard enclosure (hiding spot) + building south of it
  occluders.push(addBuilding(ctx, { x: 25, z: -29, w: 6, d: 10, h: 13, face: 'nx', seed: 301, lit: 0.2, clutter: false }));
  occluders.push(addBuilding(ctx, { x: 20.5, z: -42, w: 15, d: 16, h: 13, face: 'nx', seed: 302, lit: 0.3 }));
  // rear fence of the courtyard blocks the view into Block 14 from behind
  addFence(ctx, 13.3, -34, 13.3, -28, 2.2); // fence the player can look through but not walk through
  // glass shards by the fence (Kip's warning)
  const glassMat = new THREE.MeshStandardMaterial({ color: '#c7f1ff', roughness: 0.1, metalness: 0.4, transparent: true, opacity: 0.8 });
  for (let i = 0; i < 12; i++) {
    const s = new THREE.Mesh(new THREE.ConeGeometry(0.05 + r() * 0.07, 0.12, 3), glassMat);
    s.position.set(14.1 + r() * 1.6, 0.06, -30.5 - r() * 2.6);
    s.rotation.set(r() * 3, r() * 3, r() * 3);
    root.add(s);
  }
  addDumpster(ctx, 17.5, -32.8, 0);
  addDumpster(ctx, 20.2, -32.8, 0, '#d94f6a');
  addCrates(ctx, 21, -26.8, 3);
  addBarrel(ctx, 15.5, -25.2, '#e9b44c');
  addSign(ctx, ['SERVICE', 'ENTRY'], 14.0, 2.3, -24.15, 0, 1.5, 0.75, '#d94f6a', '#fff6e0');
  // laundry lines over the alley
  for (let i = 0; i < 3; i++) {
    const a = new THREE.Vector3(13.4, 4.5 + i * 0.4, -24.1 - i * 3.2);
    const b = new THREE.Vector3(22, 4.7 + i * 0.4, -24.1 - i * 3.2);
    addCable(ctx, a, b, 0.5);
    const cols = ['#ff6b8a', '#4fc3c8', '#ffc552', '#f4efe6'];
    for (let k = 0; k < 4; k++) {
      const cloth = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.9), new THREE.MeshStandardMaterial({ color: cols[(i + k) % 4]!, side: THREE.DoubleSide, roughness: 0.9 }));
      cloth.position.set(14.8 + k * 1.8, 3.9 + i * 0.4, -24.1 - i * 3.2);
      root.add(cloth);
    }
  }

  /* --------------------- Block 14 (the protagonist's home) -------------------- */
  const block = addBuilding(ctx, { x: 0, z: -46, w: 26, d: 12, h: 17, face: 'pz', seed: 14, lit: 0.45, base: '#e9b44c', clutter: true });
  occluders.push(block);
  addBox(ctx, 0, 0, -39.7, 5.2, 0.3, 1.4, m('#6b5bd2'), { shadow: false });
  const recess = new THREE.Mesh(new THREE.BoxGeometry(2.0, 3.0, 0.1), new THREE.MeshBasicMaterial({ color: '#1a0f2e' }));
  recess.position.set(0, 1.5, -39.97);
  root.add(recess);
  const blockDoor = new THREE.Mesh(new THREE.BoxGeometry(2.0, 3.0, 0.15), m('#ff4f8b', 0.5));
  blockDoor.position.set(0, 1.5, -39.92);
  root.add(blockDoor);
  const doorGlow = new THREE.PointLight('#ffc27a', 0, 14, 1.6);
  doorGlow.position.set(0, 3, -38.5);
  root.add(doorGlow);
  addSign(ctx, ['BLOCK', '14'], 0, 4.1, -39.85, 0, 2.4, 1.2, '#3a2250', '#ffd25a');
  const awning = addBox(ctx, 0, 3.45, -39.0, 3.4, 0.12, 2.2, m('#ff8a4d'), { shadow: true });
  awning.rotation.x = -0.12;

  /* ------------------------------ lamps ------------------------------ */
  const lampHeads: THREE.Vector3[] = [];
  for (const z of [30, 14, -2, -18, -34]) {
    lampHeads.push(addLamp(ctx, -12.2, z, 1, '#ffb066'));
    lampHeads.push(addLamp(ctx, 12.2, z - 8, -1, '#ffb066'));
  }
  const lampLights: THREE.PointLight[] = [];
  for (let i = 0; i < 6; i++) {
    const pl = new THREE.PointLight('#ffb066', 22, 20, 1.6);
    pl.castShadow = false;
    root.add(pl);
    lampLights.push(pl);
  }
  // overhead cables
  for (let z = 26; z > -34; z -= 10) {
    addCable(ctx, new THREE.Vector3(-12.2, 5.4, z), new THREE.Vector3(12.2, 5.4, z - 8), 0.9);
  }

  /* ------------------------------- trees ------------------------------- */
  const foliage = ['#ff6f91', '#4fc3c8', '#ffc552', '#8d7be0'];
  const trunk = m('#6a4a3a', 0.9);
  for (const [x, z] of [[-11.6, 22], [11.7, 24], [-11.6, -8], [11.7, 6], [-11.6, -26], [11.7, -14]] as const) {
    addBox(ctx, x, 0, z, 0.35, 2.4, 0.35, trunk, { collide: true });
    const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(1.5, 1), new THREE.MeshStandardMaterial({ color: foliage[Math.floor(r() * foliage.length)]!, roughness: 0.8 }));
    crown.position.set(x, 3.6, z);
    crown.scale.y = 0.9;
    crown.castShadow = true;
    root.add(crown);
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.4, 0.5, 10), m('#a14a3a'));
    pot.position.set(x, 0.25, z);
    root.add(pot);
  }

  /* ------------------------------ posters ------------------------------ */
  addPoster(ctx, 'obey', -12.96, 1.9, 14, Math.PI / 2);
  addPoster(ctx, 'zones', -12.96, 2.0, -10, Math.PI / 2, 1.3);
  addPoster(ctx, 'report', 12.96, 1.9, 6, -Math.PI / 2);
  addPoster(ctx, 'ration', 12.96, 1.9, -13, -Math.PI / 2);
  addPoster(ctx, 'lost', -12.96, 1.7, -22, Math.PI / 2, 0.9);
  addPoster(ctx, 'report', -12.96, 1.9, 24, Math.PI / 2);

  /* ----------------------------- street furniture ----------------------------- */
  addBench(ctx, 12.0, -6.5, -Math.PI / 2);
  addBench(ctx, -12.0, 17, Math.PI / 2);
  // tram shelter with a screen
  const shelter = new THREE.Group();
  addBox({ ...ctx, root: shelter } as BuildCtx, 0, 0, 0, 0.12, 2.6, 3.6, m('#3a2d4a'), { shadow: false });
  const roofS = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.12, 3.8), m('#ff4f8b'));
  roofS.position.set(0.5, 2.65, 0);
  shelter.add(roofS);
  shelter.position.set(12.2, 0, -1.5);
  root.add(shelter);
  colliders.push({ minX: 12.1, maxX: 12.5, minZ: -3.4, maxZ: 0.4 });
  const shelterScreen = new PublicScreen(2.6, 1.45, 'Gridlock One', 3);
  shelterScreen.mesh.position.set(12.07, 1.6, -1.5);
  shelterScreen.mesh.rotation.y = -Math.PI / 2;
  root.add(shelterScreen.mesh);

  // gantry billboard over the plaza
  const gantry = new THREE.Group();
  for (const sx of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.7, 12.5, 0.7), m('#3a2d4a', 0.5, 0.3));
    post.position.set(sx * 9.8, 6.2, -6);
    post.castShadow = true;
    gantry.add(post);
    colliders.push({ minX: sx * 9.8 - 0.4, maxX: sx * 9.8 + 0.4, minZ: -6.4, maxZ: -5.6 });
  }
  const frame = new THREE.Mesh(new THREE.BoxGeometry(14.0, 8.2, 0.5), m('#201830', 0.4, 0.4));
  frame.position.set(0, 9.5, -6.3);
  gantry.add(frame);
  const gantryScreen = new PublicScreen(13, 7.3, 'Gridlock One', 9);
  gantryScreen.mesh.position.set(0, 9.5, -6.02);
  gantry.add(gantryScreen.mesh);
  // speaker horns
  for (const sx of [-6, 6]) {
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.6, 10), m('#cfd6dc', 0.4, 0.6));
    horn.rotation.x = Math.PI / 2;
    horn.position.set(sx, 5.2, -5.8);
    gantry.add(horn);
  }
  root.add(gantry);

  // newspaper stand
  const news = new THREE.Group();
  const kiosk = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.3, 0.8), m('#2fa9a0'));
  kiosk.position.y = 0.65;
  const roofN = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.1, 1.0), m('#d94f6a'));
  roofN.position.y = 1.9;
  const paper = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.9), new THREE.MeshStandardMaterial({ map: paperTexture('GRIDLOCK COURIER'), roughness: 0.9 }));
  paper.position.set(0, 1.0, 0.42);
  for (const sx of [-0.7, 0.7]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.6, 0.06), m('#333'));
    leg.position.set(sx, 1.6, 0.4);
    news.add(leg);
  }
  news.add(kiosk, roofN, paper);
  news.position.set(-11.5, 0, 22);
  news.rotation.y = Math.PI / 2;
  news.traverse((c) => ((c as THREE.Mesh).castShadow = true));
  root.add(news);
  colliders.push({ minX: -12.4, maxX: -10.7, minZ: 21.2, maxZ: 22.8 });
  hitbox(news, 0, 1.0, 0.3, 1.8, 1.6, 1.2, 'newsHit');

  /* --------------------------- noodle cart + Tomas --------------------------- */
  const cart = addNoodleCart(ctx, -11.2, 6, 0);
  const cartTv = new PublicScreen(0.75, 0.45, 'Gridlock One', 5);
  cartTv.mesh.position.set(-11.2, 1.78, 6.52);
  root.add(cartTv.mesh);
  const steamGeo = new THREE.BufferGeometry();
  const steamN = 30;
  const sp = new Float32Array(steamN * 3);
  steamGeo.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  const steam = new THREE.Points(steamGeo, new THREE.PointsMaterial({ map: softDot(), color: '#fff0e0', size: 0.5, transparent: true, opacity: 0.5, depthWrite: false }));
  steam.frustumCulled = false;
  root.add(steam);

  /* ------------------------------ parked cars ------------------------------ */
  const parked: [number, number, string][] = [
    [-8.2, 19, '#4fc3c8'],
    [8.2, 17, '#ffc552'],
    [-8.2, -14, '#ff6b8a'],
    [8.2, -20, '#8d7be0'],
  ];
  for (const [x, z, c] of parked) {
    const car = createVehicle({ color: c });
    car.position.set(x, 0, z);
    car.rotation.y = r() > 0.5 ? 0 : Math.PI;
    root.add(car);
    colliders.push({ minX: x - 1.05, maxX: x + 1.05, minZ: z - 2.2, maxZ: z + 2.2 });
  }
  // moving traffic (ambient only, no collision: provisional)
  const cars: StreetScene['cars'] = [];
  const mk = (color: string, lane: number, dir: 1 | -1, z: number, speed: number) => {
    const g = createVehicle({ color, lights: true });
    g.position.set(lane, 0, z);
    g.rotation.y = dir === 1 ? 0 : Math.PI;
    root.add(g);
    cars.push({ group: g, lane, speed, dir });
  };
  mk('#ff8a4d', 3.4, -1, 28, 7);
  mk('#e5e0d0', -3.4, 1, -22, 6);

  /* ------------------------ Bureau van (outside Block 14) ------------------------ */
  const van = createVehicle({ color: '#33385a', van: true, lights: false });
  van.position.copy(STREET.vanPos);
  van.rotation.y = Math.PI;
  root.add(van);
  colliders.push({ minX: 4.4, maxX: 6.6, minZ: -35.8, maxZ: -30.2 });
  const vanLights: THREE.Mesh[] = [];
  for (const [sx, col] of [[-0.6, '#ff2a4a'], [0.6, '#3a7bff']] as const) {
    const l = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.16, 0.3), emissive(col, 0));
    l.position.set(sx, 2.35, 0.9);
    van.add(l);
    vanLights.push(l);
  }
  const bureauSign = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.45), new THREE.MeshBasicMaterial({ color: '#e5e0d0' }));
  bureauSign.position.set(0.96, 1.2, 0);
  bureauSign.rotation.y = Math.PI / 2;
  van.add(bureauSign);

  /* ------------------------- far skyline for depth ------------------------- */
  const sky = mulberry32(55);
  const horizon = new THREE.Color('#e58a78');
  for (let i = 0; i < 46; i++) {
    const a = (i / 46) * Math.PI * 2 + sky() * 0.1;
    const dist = 120 + sky() * 80;
    const h = 14 + sky() * 46;
    const w = 12 + sky() * 18;
    const col = new THREE.Color(['#8a6fc4', '#d4577f', '#5b8fd1', '#b9708f'][Math.floor(sky() * 4)]!).lerp(horizon, 0.45);
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), new THREE.MeshStandardMaterial({ color: col, roughness: 1 }));
    b.position.set(Math.cos(a) * dist, h / 2 - 0.4, Math.sin(a) * dist);
    root.add(b);
  }

  /* --------------------------------- NPCs --------------------------------- */
  const npcs = new Map<string, Npc>();
  const ambient: Npc[] = [];
  const spawnNpc = (cfg: NpcConfig): Npc => {
    const n = new Npc(cfg);
    root.add(n.rig.group);
    npcs.set(cfg.id, n);
    return n;
  };

  const tomas = spawnNpc({
    id: 'tomas',
    name: 'Old Tomas',
    look: { skin: '#d9a37e', shirt: '#f4efe6', pants: '#5b3b6e', hair: '#d8d2c8', hairStyle: 'short', height: 0.96, scarf: '#d94f6a' },
    pos: new THREE.Vector3(-11.2, 0, 4.7),
    yaw: 0,
    barks: ['Hot noodles, two credits!', 'Fresh broth, still hot.', 'Eat before the rain comes.'],
    barksAfterAlert: ['...Not now. Not with that on the screen.', 'Keep walking, friend.'],
  });
  const kip = spawnNpc({
    id: 'kip',
    name: 'Kip',
    look: { skin: '#b97a56', shirt: '#ffc552', jacket: '#4fc3c8', pants: '#3a3a52', hair: '#1d1d28', hairStyle: 'short', height: 0.82 },
    pos: new THREE.Vector3(11.4, 0, 0.5),
    yaw: -Math.PI / 2,
    pose: 'arms_crossed',
  });

  // ambient citizens: walkers on sidewalks, watchers near the gantry
  let uid = 0;
  const mkCitizen = (route: { x: number; z: number; wait?: number }[], speed: number, line?: string[]) => {
    const n = spawnNpc({
      id: `citizen_${uid++}`,
      name: 'Citizen',
      look: {
        skin: SKINS[Math.floor(r() * SKINS.length)]!,
        shirt: TOPS[Math.floor(r() * TOPS.length)]!,
        pants: BOTTOMS[Math.floor(r() * BOTTOMS.length)]!,
        hair: HAIRS[Math.floor(r() * HAIRS.length)]!,
        hairStyle: r() > 0.5 ? 'long' : 'short',
        height: 0.92 + r() * 0.16,
      },
      pos: new THREE.Vector3(route[0]!.x, 0, route[0]!.z),
      speed,
      barks: line,
    });
    n.setRoute(route, true);
    ambient.push(n);
  };
  mkCitizen([{ x: 11.4, z: 28 }, { x: 11.4, z: 8, wait: 2 }, { x: 11.4, z: 28 }], 1.3);
  mkCitizen([{ x: -12, z: -20 }, { x: -12, z: 12, wait: 3 }, { x: -12, z: -20 }], 1.1);
  mkCitizen([{ x: 10.8, z: -5 }, { x: 10.8, z: 18, wait: 1 }], 1.4, ['Trams are late again.']);
  mkCitizen([{ x: -10.6, z: 26 }, { x: -10.6, z: -2, wait: 4 }, { x: -10.6, z: 26 }], 1.2);
  mkCitizen([{ x: -8, z: 3 }, { x: 8, z: 3 }], 1.3); // crossing the crosswalk
  // a small crowd at the plaza: stands and will watch the gantry screen
  for (const [x, z] of [[-4, -1.5], [-1.5, 0], [2, -2], [4.5, 0.5], [0.5, 1.5]] as const) {
    const n = spawnNpc({
      id: `crowd_${uid++}`,
      name: 'Citizen',
      look: {
        skin: SKINS[Math.floor(r() * SKINS.length)]!,
        shirt: TOPS[Math.floor(r() * TOPS.length)]!,
        pants: BOTTOMS[Math.floor(r() * BOTTOMS.length)]!,
        hair: HAIRS[Math.floor(r() * HAIRS.length)]!,
        hairStyle: r() > 0.5 ? 'long' : 'short',
        height: 0.92 + r() * 0.16,
      },
      pos: new THREE.Vector3(x, 0, z),
      yaw: r() * 6,
      pose: r() > 0.7 ? 'phone' : 'idle',
      barks: ['Did the bulletin say forty-one?'],
      barksAfterAlert: ['That boy... he lives on Block 14, no?', "I didn't see anything."],
    });
    ambient.push(n);
  }

  /* --------------------------------- update --------------------------------- */
  const screens: StreetScene['screens'] = [
    { screen: gantryScreen, kind: 'gantry' },
    { screen: shelterScreen, kind: 'shelter' },
    { screen: cartTv, kind: 'cart' },
  ];

  const update = (dt: number, t: number, player: THREE.Vector3): string[] => {
    const barks: string[] = [];
    for (const s of screens) s.screen.update(dt);
    for (const n of npcs.values()) {
      const b = n.update(dt, t, player);
      if (b) barks.push(b);
    }
    // traffic
    for (const c of cars) {
      c.group.position.z += c.dir * c.speed * dt;
      if (c.dir === -1 && c.group.position.z < -30) c.group.position.z = 34;
      if (c.dir === 1 && c.group.position.z > 34) c.group.position.z = -30;
    }
    // neon flicker and lamp glow
    for (const n of ctx.neon) {
      const mat = n.mesh.material as THREE.MeshStandardMaterial;
      mat.emissiveIntensity = n.base * (0.9 + Math.sin(t * 3 + n.phase) * 0.04);
    }
    // the 6 real point lights follow the nearest lamps
    const idx = lampHeads.map((h, i) => ({ i, d: (h.x - player.x) ** 2 + (h.z - player.z) ** 2 })).sort((a, b) => a.d - b.d);
    lampLights.forEach((pl, k) => pl.position.copy(lampHeads[idx[k]!.i]!));
    // steam rising from the cart
    const pos = steamGeo.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < steamN; i++) {
      const ph = (t * 0.35 + i / steamN) % 1;
      pos.setXYZ(i, cart.steamAt.x + Math.sin(i * 12.9 + t) * 0.25 * ph, 1.4 + ph * 1.6, cart.steamAt.z + Math.cos(i * 7.3 + t) * 0.2 * ph);
    }
    pos.needsUpdate = true;
    // antennas blink faintly (life in the skyline)
    return barks;
  };

  return {
    root,
    colliders,
    occluders,
    screens,
    npcs,
    ambient,
    tomas,
    kip,
    newsstand: news,
    van,
    vanLights,
    blockDoor,
    doorGlow,
    lampHeads,
    lampLights,
    cars,
    neon: ctx.neon,
    steam,
    update,
    spawnNpc,
  };
}
