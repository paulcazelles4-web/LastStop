import * as THREE from 'three';
import type { Input } from '../core/Input';
import type { Collider } from '../world/props';

const EYE = 1.7;
const RADIUS = 0.36;

/**
 * First-person controller: pointer-look, WASD with sprint, circle-vs-AABB
 * collision, head bob, footstep events. Never renders a body: the player is a
 * camera plus optional hands (see Hands).
 */
export class PlayerController {
  readonly position = new THREE.Vector3(0, 0, 0);
  yaw = 0;
  pitch = 0;
  /** Disable movement (dialogue, cutscene) while still allowing optional look. */
  movementLocked = false;
  lookLocked = false;
  sensitivity = 1;
  private bobT = 0;
  private velocity = new THREE.Vector2();
  /** Distance walked since the last footstep was reported. */
  onFootstep: ((running: boolean) => void) | null = null;
  private stepDist = 0;
  /** Extra camera offset for cutscene shake / death. */
  shake = 0;
  running = false;

  constructor(
    private camera: THREE.PerspectiveCamera,
    private input: Input,
    public colliders: Collider[],
    public bounds: { minX: number; maxX: number; minZ: number; maxZ: number },
  ) {}

  teleport(x: number, z: number, yaw: number): void {
    this.position.set(x, 0, z);
    this.yaw = yaw;
    this.pitch = 0;
    this.velocity.set(0, 0);
    this.applyCamera(0);
  }

  update(dt: number): void {
    if (!this.lookLocked && this.input.locked) {
      const k = 0.0022 * this.sensitivity;
      this.yaw -= this.input.mouseDX * k;
      this.pitch -= this.input.mouseDY * k;
      const tl = this.input.touchLook;
      if (this.input.touchMode && (tl.x !== 0 || tl.y !== 0)) {
        const rate = 2.4 * this.sensitivity;
        this.yaw -= tl.x * rate * dt;
        this.pitch -= tl.y * rate * 0.7 * dt;
      }
      this.pitch = Math.max(-1.35, Math.min(1.35, this.pitch));
    }

    let moveX = 0;
    let moveZ = 0;
    if (!this.movementLocked) {
      if (this.input.isDown('KeyW') || this.input.isDown('ArrowUp')) moveZ -= 1;
      if (this.input.isDown('KeyS') || this.input.isDown('ArrowDown')) moveZ += 1;
      if (this.input.isDown('KeyA') || this.input.isDown('ArrowLeft')) moveX -= 1;
      if (this.input.isDown('KeyD') || this.input.isDown('ArrowRight')) moveX += 1;
    }
    if (!this.movementLocked && this.input.touchMode) {
      moveX += this.input.touchMove.x;
      moveZ += this.input.touchMove.y;
    }
    this.running = this.input.touchRun || this.input.isDown('ShiftLeft') || this.input.isDown('ShiftRight');
    const speed = this.running ? 5.2 : 3.1;
    const len = Math.hypot(moveX, moveZ);
    const mag = Math.min(1, len);
    const targetVX = len > 0 ? (moveX / len) * speed * mag : 0;
    const targetVZ = len > 0 ? (moveZ / len) * speed * mag : 0;
    // rotate local move into world space
    const sin = Math.sin(this.yaw);
    const cos = Math.cos(this.yaw);
    const wx = targetVX * cos + targetVZ * sin;
    const wz = -targetVX * sin + targetVZ * cos;
    const accel = Math.min(1, dt * 12);
    this.velocity.x += (wx - this.velocity.x) * accel;
    this.velocity.y += (wz - this.velocity.y) * accel;

    const dx = this.velocity.x * dt;
    const dz = this.velocity.y * dt;
    this.moveAxis(dx, 0);
    this.moveAxis(0, dz);
    const b = this.bounds;
    this.position.x = Math.max(b.minX, Math.min(b.maxX, this.position.x));
    this.position.z = Math.max(b.minZ, Math.min(b.maxZ, this.position.z));

    const speedNow = Math.hypot(this.velocity.x, this.velocity.y);
    if (speedNow > 0.4) {
      this.bobT += dt * speedNow * 2.3;
      this.stepDist += speedNow * dt;
      if (this.stepDist > (this.running ? 1.7 : 1.35)) {
        this.stepDist = 0;
        this.onFootstep?.(this.running);
      }
    }
    this.applyCamera(speedNow);
  }

  private moveAxis(dx: number, dz: number): void {
    if (dx === 0 && dz === 0) return;
    const nx = this.position.x + dx;
    const nz = this.position.z + dz;
    for (const c of this.colliders) {
      if (nx > c.minX - RADIUS && nx < c.maxX + RADIUS && nz > c.minZ - RADIUS && nz < c.maxZ + RADIUS) return;
    }
    this.position.x = nx;
    this.position.z = nz;
  }

  private applyCamera(speed: number): void {
    const bob = Math.sin(this.bobT * 2) * 0.035 * Math.min(1, speed / 3);
    const sway = Math.cos(this.bobT) * 0.02 * Math.min(1, speed / 3);
    this.camera.position.set(this.position.x, EYE + bob, this.position.z);
    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.set(this.pitch, this.yaw, sway * 0.5 + (this.shake ? (Math.random() - 0.5) * this.shake : 0));
  }

  /** Unit vector the player is looking along (including pitch). */
  forward(out = new THREE.Vector3()): THREE.Vector3 {
    return this.camera.getWorldDirection(out);
  }

  /** Smoothly turn to look at a world point (used by cutscenes). */
  lookAt(target: THREE.Vector3, dt: number, rate = 3): void {
    const dx = target.x - this.position.x;
    const dz = target.z - this.position.z;
    const wantYaw = Math.atan2(-dx, -dz);
    const dy = target.y - EYE;
    const wantPitch = Math.atan2(dy, Math.hypot(dx, dz));
    let d = wantYaw - this.yaw;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    this.yaw += d * Math.min(1, dt * rate);
    this.pitch += (wantPitch - this.pitch) * Math.min(1, dt * rate);
  }
}
