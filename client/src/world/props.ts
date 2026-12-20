import * as THREE from 'three';
import { mulberry32 } from '@laststop/shared';
import { facadeTexture, noiseTexture, posterTexture, shopTexture, signTexture, type PosterKind } from './textures';

/** XZ axis-aligned obstacle for the player controller. */
export interface Collider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface BuildCtx {
  root: THREE.Group;
  colliders: Collider[];
  rand: () => number;
  /** Meshes that should flicker / glow at night (updated by the scene). */
  neon: { mesh: THREE.Mesh; base: number; phase: number }[];
}

export function createCtx(seed: number): BuildCtx {
  return { root: new THREE.Group(), colliders: [], rand: mulberry32(seed), neon: [] };
}

const std = new Map<string, THREE.MeshStandardMaterial>();
export function m(color: string, rough = 0.85, metal = 0.05): THREE.MeshStandardMaterial {
  const k = `${color}|${rough}|${metal}`;
  let v = std.get(k);
  if (!v) {
    v = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, flatShading: false });
    std.set(k, v);
  }
  return v;
}

export function emissive(color: string, intensity = 1.4): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color: '#111', emissive: color, emissiveIntensity: intensity, roughness: 0.5 });
}

export function addBox(
  ctx: BuildCtx,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  material: THREE.Material | THREE.Material[],
  opts: { collide?: boolean; shadow?: boolean; parent?: THREE.Object3D } = {},
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  mesh.position.set(x, y + h / 2, z);
  mesh.castShadow = opts.shadow ?? true;
  mesh.receiveShadow = true;
  (opts.parent ?? ctx.root).add(mesh);
  if (opts.collide) ctx.colliders.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2 });
  return mesh;
}

export function addPlane(
  ctx: BuildCtx,
  x: number,
  y: number,
  z: number,
  w: number,
  d: number,
  material: THREE.Material,
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d), material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(x, y, z);
  mesh.receiveShadow = true;
  ctx.root.add(mesh);
  return mesh;
}

// Saturated, harmonious colour-blocked walls (Road-96-style palette, see docs/ART_STYLE.md)
export const BUILDING_BASES = ['#e07a6b', '#4fa8b0', '#e9b44c', '#8a6fc4', '#f0d9b5', '#d4577f', '#5b8fd1'];

export interface BuildingOpts {
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  /** Which side is the street-facing facade: +x, -x, +z, -z. */
  face: 'px' | 'nx' | 'pz' | 'nz';
  seed: number;
  lit?: number;
  clutter?: boolean;
  shop?: { label: string; bg: string; fg: string };
  base?: string;
}

/** Block building with a textured street facade, plain side walls, roof clutter. */
export function addBuilding(ctx: BuildCtx, o: BuildingOpts): THREE.Mesh {
  const r = mulberry32(o.seed);
  const base = o.base ?? BUILDING_BASES[Math.floor(r() * BUILDING_BASES.length)]!;
  const floors = Math.max(3, Math.round(o.h / 3.2));
  const alongZ = o.face === 'px' || o.face === 'nx';
  const faceWidth = alongZ ? o.d : o.w;
  const cols = Math.max(3, Math.round(faceWidth / 2.6));
  const facade = facadeTexture({
    base,
    trim: '#3a2d4a',
    cols,
    rows: floors,
    lit: o.lit ?? 0.35,
    seed: o.seed * 7 + 1,
    clutter: o.clutter ?? true,
  });
  const side = new THREE.MeshStandardMaterial({ map: noiseTexture(base, 0.25, o.seed, 128, 2), roughness: 0.95, flatShading: false });
  const front = new THREE.MeshStandardMaterial({ map: facade, roughness: 0.9, flatShading: false });
  // BoxGeometry material order: +x, -x, +y, -y, +z, -z
  const roof = m('#4a3d5c', 0.9);
  const mats: THREE.Material[] = [side, side, roof, side, side, side];
  const idx = { px: 0, nx: 1, pz: 4, nz: 5 }[o.face];
  mats[idx] = front;
  const mesh = addBox(ctx, o.x, 0, o.z, o.w, o.h, o.d, mats, { collide: true });

  // roof clutter: water tank, vents, antennas
  const rx = o.x + (r() - 0.5) * o.w * 0.5;
  const rz = o.z + (r() - 0.5) * o.d * 0.5;
  if (r() < 0.6) {
    addBox(ctx, rx, o.h, rz, 2.2, 1.8, 2.2, m('#6b4a35', 0.9), { shadow: false, parent: ctx.root });
    addBox(ctx, rx, o.h + 1.8, rz, 2.4, 0.3, 2.4, m('#3a2a20'), { shadow: false });
  }
  for (let i = 0; i < 2 + Math.floor(r() * 3); i++) {
    addBox(ctx, o.x + (r() - 0.5) * o.w * 0.8, o.h, o.z + (r() - 0.5) * o.d * 0.8, 0.8, 0.6 + r() * 0.8, 0.8, m('#555b62'), { shadow: false });
  }
  const ant = addBox(ctx, o.x + (r() - 0.5) * o.w * 0.6, o.h, o.z + (r() - 0.5) * o.d * 0.6, 0.08, 3 + r() * 3, 0.08, m('#202428'), { shadow: false });
  ant.name = 'antenna';
  // parapet
  addBox(ctx, o.x, o.h, o.z, o.w + 0.3, 0.5, o.d + 0.3, m('#4a3d5c'), { shadow: false });

  if (o.shop) {
    const tex = shopTexture(o.shop.label, o.shop.bg, o.shop.fg, o.seed + 3);
    const sw = Math.min(faceWidth - 1, 9);
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(sw, sw / 4), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
    const off = 0.03;
    const y = 2.6;
    if (o.face === 'nx') {
      strip.position.set(o.x - o.w / 2 - off, y, o.z);
      strip.rotation.y = -Math.PI / 2;
    } else if (o.face === 'px') {
      strip.position.set(o.x + o.w / 2 + off, y, o.z);
      strip.rotation.y = Math.PI / 2;
    } else if (o.face === 'pz') {
      strip.position.set(o.x, y, o.z + o.d / 2 + off);
    } else {
      strip.position.set(o.x, y, o.z - o.d / 2 - off);
      strip.rotation.y = Math.PI;
    }
    ctx.root.add(strip);
  }
  return mesh;
}

export function addPoster(ctx: BuildCtx, kind: PosterKind, x: number, y: number, z: number, rotY: number, w = 1.1): THREE.Mesh {
  const h = w * 1.4;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: posterTexture(kind), roughness: 0.9 }));
  mesh.position.set(x, y, z);
  mesh.rotation.y = rotY;
  mesh.userData.poster = kind;
  ctx.root.add(mesh);
  return mesh;
}

export interface LampSpec {
  x: number;
  z: number;
  /** Rotation of the arm: lamp head offset direction. */
  armDir: 1 | -1;
}

/** Street lamp post. Returns the lamp head world position for placing a real light. */
export function addLamp(ctx: BuildCtx, x: number, z: number, armDir: 1 | -1, color = '#ffb066'): THREE.Vector3 {
  const pole = m('#2a2e33', 0.6, 0.4);
  addBox(ctx, x, 0, z, 0.14, 5.6, 0.14, pole, { collide: true });
  addBox(ctx, x + armDir * 0.5, 5.5, z, 1.1, 0.1, 0.1, pole, { shadow: false });
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.14, 0.3), emissive(color, 2.2));
  head.position.set(x + armDir * 1.0, 5.45, z);
  ctx.root.add(head);
  ctx.neon.push({ mesh: head, base: 2.2, phase: ctx.rand() * 10 });
  return new THREE.Vector3(x + armDir * 1.0, 5.3, z);
}

export function addDumpster(ctx: BuildCtx, x: number, z: number, rotY = 0, color = '#2f5d3a'): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.2, 1.0), m(color, 0.7, 0.2));
  body.position.y = 0.7;
  body.castShadow = true;
  g.add(body);
  const lid = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.08, 1.1), m('#1d1f22'));
  lid.position.y = 1.34;
  g.add(lid);
  g.position.set(x, 0, z);
  g.rotation.y = rotY;
  ctx.root.add(g);
  const c = Math.abs(Math.cos(rotY));
  const hw = c > 0.5 ? 1.0 : 0.5;
  const hd = c > 0.5 ? 0.5 : 1.0;
  ctx.colliders.push({ minX: x - hw, maxX: x + hw, minZ: z - hd, maxZ: z + hd });
  return g;
}

export function addCrates(ctx: BuildCtx, x: number, z: number, n = 3): void {
  for (let i = 0; i < n; i++) {
    const s = 0.6 + ctx.rand() * 0.3;
    addBox(ctx, x + (ctx.rand() - 0.5) * 1.4, i > 1 ? s : 0, z + (ctx.rand() - 0.5) * 1.2, s, s, s, m(['#7a5a3a', '#6b5035', '#8a6a44'][i % 3]!, 0.95), {
      collide: i < 2,
    });
  }
}

export function addBarrel(ctx: BuildCtx, x: number, z: number, color = '#3a4a5a'): void {
  const b = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.9, 10), m(color, 0.6, 0.4));
  b.position.set(x, 0.45, z);
  b.castShadow = true;
  ctx.root.add(b);
  ctx.colliders.push({ minX: x - 0.3, maxX: x + 0.3, minZ: z - 0.3, maxZ: z + 0.3 });
}

export function addBench(ctx: BuildCtx, x: number, z: number, rotY: number): void {
  const g = new THREE.Group();
  const seat = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.08, 0.5), m('#5a4632'));
  seat.position.y = 0.48;
  const back = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.5, 0.06), m('#5a4632'));
  back.position.set(0, 0.8, -0.22);
  g.add(seat, back);
  for (const sx of [-0.8, 0.8]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.48, 0.45), m('#222'));
    leg.position.set(sx, 0.24, 0);
    g.add(leg);
  }
  g.position.set(x, 0, z);
  g.rotation.y = rotY;
  g.traverse((c) => ((c as THREE.Mesh).castShadow = true));
  ctx.root.add(g);
  ctx.colliders.push({ minX: x - 0.95, maxX: x + 0.95, minZ: z - 0.3, maxZ: z + 0.3 });
}

/** Noodle cart with awning and steam. Returns the group and the steam sprite anchor. */
export function addNoodleCart(ctx: BuildCtx, x: number, z: number, rotY: number): { group: THREE.Group; steamAt: THREE.Vector3 } {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.95, 1.0), m('#a33a2a', 0.7));
  body.position.y = 0.75;
  const top = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.08, 1.1), m('#b9b2c4', 0.7, 0.05));
  top.position.y = 1.26;
  g.add(body, top);
  for (const sx of [-0.9, 0.9]) {
    const pole = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.2, 0.06), m('#333'));
    pole.position.set(sx, 1.95, -0.4);
    g.add(pole);
  }
  const awn = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.06, 1.5), m('#e0b04a', 0.9));
  awn.position.set(0, 2.5, -0.1);
  awn.rotation.x = 0.12;
  g.add(awn);
  for (const sx of [-0.8, 0.8]) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.1, 12), m('#1d1d1d'));
    w.rotation.z = Math.PI / 2;
    w.position.set(sx, 0.28, 0.3);
    g.add(w);
  }
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), emissive('#ffcf80', 2.5));
  lamp.position.set(0, 2.3, 0.2);
  g.add(lamp);
  g.position.set(x, 0, z);
  g.rotation.y = rotY;
  g.traverse((c) => ((c as THREE.Mesh).castShadow = true));
  ctx.root.add(g);
  ctx.colliders.push({ minX: x - 1.1, maxX: x + 1.1, minZ: z - 0.65, maxZ: z + 0.65 });
  return { group: g, steamAt: new THREE.Vector3(x, 1.4, z) };
}

export interface VehicleOpts {
  color: string;
  len?: number;
  van?: boolean;
  lights?: boolean;
}

/** Boxy stylised car / van. Faces +z locally; headlights on the front. */
export function createVehicle(o: VehicleOpts): THREE.Group {
  const g = new THREE.Group();
  const len = o.len ?? (o.van ? 5.2 : 4.2);
  const h = o.van ? 2.1 : 1.35;
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.9, h * 0.62, len), m(o.color, 0.45, 0.35));
  body.position.y = 0.45 + h * 0.31;
  g.add(body);
  const cab = new THREE.Mesh(
    new THREE.BoxGeometry(1.8, h * 0.45, o.van ? len * 0.35 : len * 0.5),
    [m(o.color, 0.45, 0.35), m(o.color, 0.45, 0.35), m(o.color, 0.45, 0.35), m(o.color), m('#0d1a24', 0.1, 0.6), m('#0d1a24', 0.1, 0.6)],
  );
  cab.position.set(0, 0.45 + h * 0.62 + h * 0.22, o.van ? len * 0.28 : -len * 0.05);
  g.add(cab);
  if (o.van) {
    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.5, len * 0.62), m(o.color, 0.45, 0.35));
    roof.position.set(0, 0.45 + h * 0.62 + 0.25, -len * 0.19);
    g.add(roof);
  }
  for (const sx of [-0.95, 0.95]) {
    for (const sz of [-len * 0.33, len * 0.33]) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.28, 12), m('#101010', 0.9));
      w.rotation.z = Math.PI / 2;
      w.position.set(sx, 0.38, sz);
      g.add(w);
    }
  }
  const head = emissive('#fff3c4', o.lights ? 3 : 0.4);
  const tail = emissive('#ff2a2a', o.lights ? 2.5 : 0.8);
  for (const sx of [-0.65, 0.65]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.18, 0.06), head);
    hl.position.set(sx, 0.75, len / 2 + 0.01);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.16, 0.06), tail);
    tl.position.set(sx, 0.8, -len / 2 - 0.01);
    g.add(hl, tl);
  }
  g.traverse((c) => {
    if ((c as THREE.Mesh).isMesh) (c as THREE.Mesh).castShadow = true;
  });
  return g;
}

export function addFence(ctx: BuildCtx, x1: number, z1: number, x2: number, z2: number, h = 2.0): void {
  const len = Math.hypot(x2 - x1, z2 - z1);
  const cx = (x1 + x2) / 2;
  const cz = (z1 + z2) / 2;
  const ang = Math.atan2(x2 - x1, z2 - z1);
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.05, h, len),
    new THREE.MeshStandardMaterial({ color: '#7a8086', transparent: true, opacity: 0.35, wireframe: false, roughness: 0.6, metalness: 0.5 }),
  );
  mesh.position.set(cx, h / 2, cz);
  mesh.rotation.y = ang;
  ctx.root.add(mesh);
  const steps = Math.floor(len / 2);
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    addBox(ctx, x1 + (x2 - x1) * t, 0, z1 + (z2 - z1) * t, 0.1, h + 0.1, 0.1, m('#31363b', 0.6, 0.5), { shadow: false });
  }
  addBox(ctx, cx, h, cz, Math.abs(Math.sin(ang)) * len + 0.1, 0.06, Math.abs(Math.cos(ang)) * len + 0.1, m('#31363b'), { shadow: false });
  ctx.colliders.push({
    minX: Math.min(x1, x2) - 0.06,
    maxX: Math.max(x1, x2) + 0.06,
    minZ: Math.min(z1, z2) - 0.06,
    maxZ: Math.max(z1, z2) + 0.06,
  });
}

export function addSign(ctx: BuildCtx, lines: string[], x: number, y: number, z: number, rotY: number, w = 1.6, h = 0.8, bg = '#1c3d5a', fg = '#f0f0e0'): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: signTexture(lines, bg, fg), toneMapped: false }));
  mesh.position.set(x, y, z);
  mesh.rotation.y = rotY;
  ctx.root.add(mesh);
  return mesh;
}

/** Sagging cables between two points; cheap atmosphere that sells the dense city. */
export function addCable(ctx: BuildCtx, a: THREE.Vector3, b: THREE.Vector3, sag = 0.6): void {
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= 12; i++) {
    const t = i / 12;
    const p = a.clone().lerp(b, t);
    p.y -= Math.sin(t * Math.PI) * sag;
    pts.push(p);
  }
  const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: '#0e1114' }));
  ctx.root.add(line);
}

export function hitbox(parent: THREE.Object3D, x: number, y: number, z: number, w: number, h: number, d: number, name: string): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ visible: false }));
  mesh.position.set(x, y, z);
  mesh.name = name;
  parent.add(mesh);
  return mesh;
}
