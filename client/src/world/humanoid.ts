import * as THREE from 'three';

export interface HumanoidOpts {
  skin: string;
  shirt: string;
  pants: string;
  hair: string;
  /** Visual accessories. */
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
  /** Cable-tie / cuff marker shown on wrists when cuffed. */
  cuffs: THREE.Mesh;
}

const matCache = new Map<string, THREE.MeshStandardMaterial>();
function mat(color: string, rough = 0.9): THREE.MeshStandardMaterial {
  const key = `${color}|${rough}`;
  let m = matCache.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0.02, flatShading: true });
    matCache.set(key, m);
  }
  return m;
}

function box(w: number, h: number, d: number, color: string, y = 0, x = 0, z = 0): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color));
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
}

export function createHumanoid(o: HumanoidOpts): HumanoidRig {
  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);
  const scale = o.height ?? 1;
  body.scale.setScalar(scale);

  const top = o.jacket ?? o.shirt;
  const torso = box(0.44, 0.6, 0.25, top, 1.22);
  body.add(torso);
  if (o.jacket) {
    // shirt collar peek
    body.add(box(0.2, 0.08, 0.26, o.shirt, 1.5));
  }
  if (o.scarf) body.add(box(0.26, 0.1, 0.28, o.scarf, 1.53));

  const makeLeg = (side: number) => {
    const g = new THREE.Group();
    g.position.set(side * 0.11, 0.92, 0);
    g.add(box(0.18, 0.9, 0.2, o.pants, -0.45));
    g.add(box(0.2, 0.08, 0.3, '#16181b', -0.9, 0, 0.04));
    body.add(g);
    return g;
  };
  const legL = makeLeg(-1);
  const legR = makeLeg(1);

  const makeArm = (side: number) => {
    const g = new THREE.Group();
    g.position.set(side * 0.28, 1.47, 0);
    g.add(box(0.12, 0.6, 0.13, top, -0.3));
    g.add(box(0.1, 0.1, 0.11, o.skin, -0.64));
    body.add(g);
    return g;
  };
  const armL = makeArm(-1);
  const armR = makeArm(1);

  const cuffs = box(0.22, 0.04, 0.12, '#d8d8c8', -0.6, 0, 0);
  cuffs.visible = false;
  armR.add(cuffs);

  const head = new THREE.Group();
  head.position.set(0, 1.64, 0);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.125, 10, 8), mat(o.skin));
  skull.castShadow = true;
  head.add(skull);
  head.add(box(0.05, 0.05, 0.05, o.skin, -0.01, 0, 0.12));
  body.add(head);

  const style = o.hairStyle ?? 'short';
  if (style !== 'none' && o.hat !== 'bureau') {
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.133, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.55), mat(o.hair));
    hair.position.y = 0.01;
    head.add(hair);
    if (style === 'long') head.add(box(0.26, 0.28, 0.08, o.hair, -0.1, 0, -0.1));
  }
  if (o.hat === 'cap') {
    const crown = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.5), mat('#2c3a4a'));
    crown.position.y = 0.02;
    head.add(crown);
    head.add(box(0.22, 0.02, 0.13, '#2c3a4a', 0.04, 0, 0.17));
  } else if (o.hat === 'bureau') {
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.15, 0.1, 10), mat('#14171c'));
    crown.position.y = 0.1;
    head.add(crown);
    head.add(box(0.28, 0.02, 0.18, '#0c0e11', 0.05, 0, 0.1));
  }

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
