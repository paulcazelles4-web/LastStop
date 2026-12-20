import * as THREE from 'three';

/**
 * Road-96-style characters: stylised, rounded limbs (capsules), slightly big
 * head, minimal face (dot eyes + small nose), saturated clothing.
 * Original design, see docs/ART_STYLE.md.
 */
export interface HumanoidOpts {
  skin: string;
  shirt: string;
  pants: string;
  hair: string;
  hat?: 'cap' | 'bureau' | 'none';
  jacket?: string;
  scarf?: string;
  height?: number; // scale, 1 = 1.75 m
  hairStyle?: 'short' | 'long' | 'none';
}

export interface HumanoidRig {
  group: THREE.Group;
  legL: THREE.Group;
  legR: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  head: THREE.Group;
  torso: THREE.Mesh;
  cuffs: THREE.Mesh;
}

const matCache = new Map<string, THREE.MeshStandardMaterial>();
function mat(color: string, rough = 0.72): THREE.MeshStandardMaterial {
  const key = `${color}|${rough}`;
  let m = matCache.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0.0, flatShading: false });
    matCache.set(key, m);
  }
  return m;
}

function capsule(r: number, len: number, color: string, x = 0, y = 0, z = 0): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 4, 10), mat(color));
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
}

function ball(r: number, color: string, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), mat(color));
  m.position.set(x, y, z);
  m.scale.set(sx, sy, sz);
  m.castShadow = true;
  return m;
}

export function createHumanoid(o: HumanoidOpts): HumanoidRig {
  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);
  body.scale.setScalar(o.height ?? 1);

  const top = o.jacket ?? o.shirt;
  // rounded torso (tapered capsule)
  const torso = capsule(0.2, 0.34, top, 0, 1.22, 0);
  torso.scale.set(1.12, 1, 0.82);
  body.add(torso);
  if (o.scarf) {
    const s = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.055, 8, 16), mat(o.scarf));
    s.rotation.x = Math.PI / 2;
    s.position.set(0, 1.52, 0);
    body.add(s);
  }

  const makeLeg = (side: number) => {
    const g = new THREE.Group();
    g.position.set(side * 0.11, 0.92, 0);
    g.add(capsule(0.085, 0.6, o.pants, 0, -0.47, 0));
    g.add(ball(0.1, '#2b2433', 0, -0.9, 0.04, 1, 0.7, 1.5));
    body.add(g);
    return g;
  };
  const legL = makeLeg(-1);
  const legR = makeLeg(1);

  const makeArm = (side: number) => {
    const g = new THREE.Group();
    g.position.set(side * 0.27, 1.45, 0);
    g.add(capsule(0.065, 0.38, top, 0, -0.27, 0));
    g.add(ball(0.065, o.skin, 0, -0.6, 0));
    body.add(g);
    return g;
  };
  const armL = makeArm(-1);
  const armR = makeArm(1);

  const cuffs = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.015, 6, 12), mat('#e8e8dc'));
  cuffs.position.set(0, -0.56, 0);
  cuffs.visible = false;
  armR.add(cuffs);

  const head = new THREE.Group();
  head.position.set(0, 1.66, 0);
  head.add(ball(0.15, o.skin, 0, 0, 0, 1, 1.06, 1));
  // minimal face: dot eyes + tiny nose
  head.add(ball(0.017, '#1d1424', -0.055, 0.015, 0.138));
  head.add(ball(0.017, '#1d1424', 0.055, 0.015, 0.138));
  head.add(ball(0.022, o.skin, 0, -0.03, 0.15, 1, 1, 1.2));

  const style = o.hairStyle ?? 'short';
  if (style !== 'none' && o.hat !== 'bureau') {
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.52), mat(o.hair));
    hair.position.set(0, 0.015, -0.01);
    hair.castShadow = true;
    head.add(hair);
    if (style === 'long') head.add(capsule(0.1, 0.16, o.hair, 0, -0.11, -0.09));
  }
  if (o.hat === 'cap') {
    const crown = new THREE.Mesh(new THREE.SphereGeometry(0.168, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), mat('#2f8fa8'));
    crown.position.y = 0.035;
    head.add(crown);
    const brim = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.018, 0.12), mat('#2f8fa8'));
    brim.position.set(0, 0.05, 0.17);
    head.add(brim);
  } else if (o.hat === 'bureau') {
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, 0.11, 14), mat('#2a2f45'));
    crown.position.y = 0.12;
    head.add(crown);
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.015, 14), mat('#1b1e30'));
    brim.position.set(0, 0.07, 0.03);
    head.add(brim);
  }
  body.add(head);

  group.traverse((c) => {
    c.userData.humanoid = true;
  });
  return { group, legL, legR, armL, armR, head, torso, cuffs };
}

export type Pose = 'idle' | 'handsUp' | 'cuffed' | 'phone' | 'arms_crossed';

export function applyWalk(rig: HumanoidRig, phase: number, amount: number): void {
  const s = Math.sin(phase) * amount;
  rig.legL.rotation.x = s * 0.7;
  rig.legR.rotation.x = -s * 0.7;
  rig.armL.rotation.x = -s * 0.5;
  rig.armR.rotation.x = s * 0.5;
  rig.torso.position.y = 1.22 + Math.abs(Math.sin(phase)) * 0.015 * amount;
}

export function applyIdle(rig: HumanoidRig, t: number, pose: Pose, phase = 0): void {
  rig.legL.rotation.x = rig.legR.rotation.x = 0;
  const breathe = Math.sin(t * 1.7 + phase) * 0.015;
  rig.torso.position.y = 1.22 + breathe * 0.3;
  rig.armL.rotation.set(0, 0, 0);
  rig.armR.rotation.set(0, 0, 0);
  rig.cuffs.visible = pose === 'cuffed';
  switch (pose) {
    case 'handsUp':
      rig.armL.rotation.set(0, 0, 2.5);
      rig.armR.rotation.set(0, 0, -2.5);
      break;
    case 'cuffed':
      rig.armL.rotation.set(-0.9, 0, 0.15);
      rig.armR.rotation.set(-0.9, 0, -0.15);
      break;
    case 'phone':
      rig.armR.rotation.set(-1.7, 0, -0.2);
      rig.head.rotation.x = 0.25;
      break;
    case 'arms_crossed':
      rig.armL.rotation.set(-1.1, 0, -0.5);
      rig.armR.rotation.set(-1.1, 0, 0.5);
      break;
    default:
      rig.armL.rotation.x = Math.sin(t * 1.3 + phase) * 0.04;
      rig.armR.rotation.x = -Math.sin(t * 1.3 + phase) * 0.04;
  }
  if (pose !== 'phone') rig.head.rotation.x = 0;
}
