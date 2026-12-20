import * as THREE from 'three';

export type HandsMode = 'hidden' | 'reach' | 'phone' | 'give';

const SKIN = '#c99977';

function makeHand(side: 1 | -1): THREE.Group {
  const g = new THREE.Group();
  const skin = new THREE.MeshStandardMaterial({ color: SKIN, roughness: 0.8, flatShading: true });
  const sleeve = new THREE.MeshStandardMaterial({ color: '#3b4654', roughness: 0.9, flatShading: true });
  const fore = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.075, 0.42), sleeve);
  fore.position.set(0, 0, 0.1);
  const wrist = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.06, 0.07), skin);
  wrist.position.set(0, 0, -0.14);
  const palm = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.03, 0.1), skin);
  palm.position.set(0, 0, -0.2);
  g.add(fore, wrist, palm);
  for (let i = 0; i < 4; i++) {
    const f = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.022, 0.075), skin);
    f.position.set(-0.034 + i * 0.023, 0, -0.29);
    g.add(f);
  }
  const thumb = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.022, 0.06), skin);
  thumb.position.set(side * -0.06, -0.005, -0.22);
  thumb.rotation.y = side * 0.5;
  g.add(thumb);
  g.traverse((c) => {
    (c as THREE.Mesh).renderOrder = 10;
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
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.012, 0.15), new THREE.MeshStandardMaterial({ color: '#15181c', roughness: 0.4 }));
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.065, 0.14), new THREE.MeshBasicMaterial({ color: '#7fd6ff', toneMapped: false }));
    screen.rotation.x = -Math.PI / 2;
    screen.position.y = 0.0075;
    this.phone.add(body, screen);
    this.right.add(this.phone);
    this.phone.position.set(0, 0.03, -0.2);
    this.phone.visible = false;
    camera.add(this.group);
    this.group.traverse((c) => {
      (c as THREE.Mesh).frustumCulled = false;
    });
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
    if (this.mode === 'reach' && this.timer > this.holdUntil) {
      this.mode = 'hidden';
    }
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
        tg.rp.set(0.12, -0.14 + breathe, -0.3);
        tg.rr.set(0.15, 0.1, 0);
        tg.lp.set(-0.4, -0.5, -0.1);
        tg.lr.set(0, 0, 0);
        break;
      case 'phone':
        tg.rp.set(0.14, -0.2 + breathe, -0.28);
        tg.rr.set(0.85, -0.1, 0);
        tg.lp.set(-0.12, -0.24, -0.26);
        tg.lr.set(0.9, 0.2, 0);
        break;
      case 'give':
        tg.rp.set(0.05, -0.15, -0.4);
        tg.rr.set(0.1, 0, 0);
        tg.lp.set(-0.4, -0.5, -0.1);
        tg.lr.set(0, 0, 0);
        break;
      default:
        // out of frame, below the view
        tg.rp.set(0.22, -0.75, -0.1);
        tg.rr.set(0.3, 0, 0);
        tg.lp.set(-0.22, -0.75, -0.1);
        tg.lr.set(0.3, 0, 0);
    }
    this.right.position.lerp(tg.rp, k);
    this.left.position.lerp(tg.lp, k);
    this.right.rotation.x += (tg.rr.x - this.right.rotation.x) * k;
    this.right.rotation.y += (tg.rr.y - this.right.rotation.y) * k;
    this.left.rotation.x += (tg.lr.x - this.left.rotation.x) * k;
    this.left.rotation.y += (tg.lr.y - this.left.rotation.y) * k;
  }
}
