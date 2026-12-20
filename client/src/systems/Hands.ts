import * as THREE from 'three';

export type HandsMode = 'hidden' | 'reach' | 'phone' | 'give';

const SKIN = '#d9a07c';
const SLEEVE = '#3d8fa8';

function capsule(r: number, len: number, mat: THREE.Material): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 4, 10), mat);
  m.renderOrder = 10;
  return m;
}

/**
 * Rounded, stylised hand (Road-96-style): soft palm, four capsule fingers, a
 * thumb and a sleeved forearm. Built pointing down -Z so it reaches forward.
 */
function makeHand(side: 1 | -1): THREE.Group {
  const g = new THREE.Group();
  const skin = new THREE.MeshStandardMaterial({ color: SKIN, roughness: 0.75 });
  const sleeve = new THREE.MeshStandardMaterial({ color: SLEEVE, roughness: 0.85 });
  const fore = capsule(0.05, 0.3, sleeve);
  fore.rotation.x = Math.PI / 2;
  fore.position.set(0, 0, 0.16);
  const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.012, 6, 14), skin);
  cuff.position.set(0, 0, 0.0);
  const palm = new THREE.Mesh(new THREE.SphereGeometry(0.058, 12, 10), skin);
  palm.scale.set(1.05, 0.55, 1.05);
  palm.position.set(0, 0, -0.07);
  palm.renderOrder = 10;
  g.add(fore, cuff, palm);
  const lens = [0.062, 0.072, 0.068, 0.054];
  for (let i = 0; i < 4; i++) {
    const f = capsule(0.0105, lens[i]!, skin);
    f.rotation.x = Math.PI / 2 + 0.1;
    f.position.set(-0.036 + i * 0.024, -0.004, -0.15 - lens[i]! * 0.3);
    g.add(f);
  }
  const thumb = capsule(0.0125, 0.045, skin);
  thumb.rotation.set(Math.PI / 2, 0, side * 0.9);
  thumb.position.set(side * -0.058, -0.004, -0.09);
  g.add(thumb);
  g.traverse((c) => {
    (c as THREE.Mesh).castShadow = false;
    (c as THREE.Mesh).frustumCulled = false;
  });
  return g;
}

/**
 * The only part of the protagonist the player ever sees: two hands attached to
 * the camera that appear for interactions and when holding the phone.
 */
export class Hands {
  readonly group = new THREE.Group();
  private right = makeHand(1);
  private left = makeHand(-1);
  private phone: THREE.Group;
  private mode: HandsMode = 'hidden';
  private t = 0;
  private timer = 0;
  private holdUntil = 0;

  constructor(camera: THREE.Camera) {
    this.group.add(this.right, this.left);
    this.phone = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.01, 0.145), new THREE.MeshStandardMaterial({ color: '#2a1d4a', roughness: 0.35 }));
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.062, 0.128), new THREE.MeshBasicMaterial({ color: '#ffb36b', toneMapped: false }));
    screen.rotation.x = -Math.PI / 2;
    screen.position.y = 0.0055;
    this.phone.add(body, screen);
    this.right.add(this.phone);
    this.phone.position.set(-0.03, 0.045, -0.12);
    this.phone.visible = false;
    camera.add(this.group);
    // A little light so the hands read well in the dusk grade
    const light = new THREE.PointLight('#ffd2a8', 1.4, 2, 1.5);
    light.position.set(0.1, 0.1, -0.1);
    this.group.add(light);
    this.apply(1);
  }

  /** Reach forward briefly (door, object, handing over money). */
  reach(duration = 0.7): void {
    this.mode = 'reach';
    this.timer = 0;
    this.holdUntil = duration;
  }

  setPhone(on: boolean): void {
    this.mode = on ? 'phone' : 'hidden';
    this.phone.visible = on;
    this.timer = 0;
    this.holdUntil = Infinity;
  }

  get visible(): boolean {
    return this.mode !== 'hidden';
  }

  update(dt: number): void {
    this.t += dt;
    this.timer += dt;
    if (this.mode === 'reach' && this.timer > this.holdUntil) this.mode = 'hidden';
    this.apply(Math.min(1, dt * 9));
  }

  private target = {
    rp: new THREE.Vector3(),
    rr: new THREE.Euler(),
    lp: new THREE.Vector3(),
    lr: new THREE.Euler(),
  };

  private apply(k: number): void {
    const tg = this.target;
    const breathe = Math.sin(this.t * 1.6) * 0.004;
    switch (this.mode) {
      case 'reach':
        tg.rp.set(0.14, -0.13 + breathe, -0.32);
        tg.rr.set(0.12, 0.12, 0);
        tg.lp.set(-0.4, -0.5, -0.1);
        tg.lr.set(0, 0, 0);
        break;
      case 'phone':
        // both hands cupped low, holding the phone whose screen is shown in the UI
        tg.rp.set(0.2, -0.27 + breathe, -0.36);
        tg.rr.set(0.55, -0.35, 0.05);
        tg.lp.set(0.06, -0.3 + breathe, -0.34);
        tg.lr.set(0.5, 0.45, -0.05);
        break;
      case 'give':
        tg.rp.set(0.05, -0.15, -0.4);
        tg.rr.set(0.1, 0, 0);
        tg.lp.set(-0.4, -0.5, -0.1);
        tg.lr.set(0, 0, 0);
        break;
      default:
        tg.rp.set(0.22, -0.8, -0.1);
        tg.rr.set(0.3, 0, 0);
        tg.lp.set(-0.22, -0.8, -0.1);
        tg.lr.set(0.3, 0, 0);
    }
    this.right.position.lerp(tg.rp, k);
    this.left.position.lerp(tg.lp, k);
    for (const [hand, r] of [[this.right, tg.rr], [this.left, tg.lr]] as const) {
      hand.rotation.x += (r.x - hand.rotation.x) * k;
      hand.rotation.y += (r.y - hand.rotation.y) * k;
      hand.rotation.z += (r.z - hand.rotation.z) * k;
    }
  }
}
