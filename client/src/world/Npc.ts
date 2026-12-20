import * as THREE from 'three';
import { applyIdle, applyWalk, createHumanoid, type HumanoidOpts, type HumanoidRig, type Pose } from './humanoid';

export interface NpcConfig {
  id: string;
  name: string;
  look: HumanoidOpts;
  pos: THREE.Vector3;
  yaw?: number;
  speed?: number;
  pose?: Pose;
  /** Lines said (as subtitles) when the player walks close. */
  barks?: string[];
  /** Bark lines used after the national announcement. */
  barksAfterAlert?: string[];
}

interface Waypoint {
  x: number;
  z: number;
  wait: number;
}

/**
 * A scripted street character: follows waypoints, can freeze and watch a point
 * (e.g. a screen), speaks barks when the player is near, and can be driven by
 * cutscenes through `walkTo`.
 */
export class Npc {
  readonly rig: HumanoidRig;
  readonly id: string;
  readonly name: string;
  readonly speed: number;
  pose: Pose;
  private yaw: number;
  private desiredYaw: number;
  private phase = Math.random() * 6;
  private path: Waypoint[] = [];
  private loop = true;
  private idx = 0;
  private waitLeft = 0;
  private walking = false;
  private onArrive: (() => void) | null = null;
  private watchTarget: THREE.Vector3 | null = null;
  private barkCooldown = Math.random() * 6;
  private barkIdx = 0;
  /** When true the NPC ignores its route and just watches. */
  frozen = false;
  alertSeen = false;
  disposed = false;

  constructor(private cfg: NpcConfig) {
    this.id = cfg.id;
    this.name = cfg.name;
    this.speed = cfg.speed ?? 1.2;
    this.pose = cfg.pose ?? 'idle';
    this.rig = createHumanoid(cfg.look);
    this.rig.group.position.copy(cfg.pos);
    this.yaw = this.desiredYaw = cfg.yaw ?? 0;
    this.rig.group.rotation.y = this.yaw;
    this.rig.group.userData.npcId = cfg.id;
  }

  get position(): THREE.Vector3 {
    return this.rig.group.position;
  }

  setRoute(points: { x: number; z: number; wait?: number }[], loop = true): void {
    this.path = points.map((p) => ({ x: p.x, z: p.z, wait: p.wait ?? 0 }));
    this.loop = loop;
    this.idx = 0;
    this.walking = this.path.length > 0;
  }

  /** One-shot move used by cutscenes. */
  walkTo(x: number, z: number, onArrive?: () => void, speed?: number): void {
    this.path = [{ x, z, wait: 0 }];
    this.loop = false;
    this.idx = 0;
    this.walking = true;
    this.onArrive = onArrive ?? null;
    this.overrideSpeed = speed ?? null;
    this.frozen = false;
  }

  private overrideSpeed: number | null = null;

  stop(): void {
    this.walking = false;
    this.path = [];
  }

  watch(target: THREE.Vector3 | null): void {
    this.watchTarget = target;
  }

  faceYaw(yaw: number): void {
    this.desiredYaw = yaw;
  }

  setPose(p: Pose): void {
    this.pose = p;
  }

  freezeAndWatch(target: THREE.Vector3): void {
    this.frozen = true;
    this.walking = false;
    this.watch(target);
  }

  unfreeze(): void {
    this.frozen = false;
    this.watch(null);
    this.walking = this.path.length > 0;
  }

  /** Returns a bark line if one should be spoken now. */
  update(dt: number, t: number, player: THREE.Vector3): string | null {
    const g = this.rig.group;
    let moving = false;

    if (this.walking && !this.frozen && this.path.length) {
      if (this.waitLeft > 0) {
        this.waitLeft -= dt;
      } else {
        const wp = this.path[this.idx]!;
        const dx = wp.x - g.position.x;
        const dz = wp.z - g.position.z;
        const dist = Math.hypot(dx, dz);
        const step = (this.overrideSpeed ?? this.speed) * dt;
        if (dist <= step) {
          g.position.x = wp.x;
          g.position.z = wp.z;
          this.waitLeft = wp.wait;
          const last = this.idx === this.path.length - 1;
          if (last && !this.loop) {
            this.walking = false;
            const cb = this.onArrive;
            this.onArrive = null;
            this.overrideSpeed = null;
            cb?.();
          } else {
            this.idx = (this.idx + 1) % this.path.length;
          }
        } else {
          g.position.x += (dx / dist) * step;
          g.position.z += (dz / dist) * step;
          this.desiredYaw = Math.atan2(dx, dz);
          moving = true;
        }
      }
    }

    if (this.watchTarget && !moving) {
      this.desiredYaw = Math.atan2(this.watchTarget.x - g.position.x, this.watchTarget.z - g.position.z);
    }

    // smooth yaw
    let d = this.desiredYaw - this.yaw;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    this.yaw += d * Math.min(1, dt * 6);
    g.rotation.y = this.yaw;

    if (moving) {
      this.phase += dt * this.speed * 5.2;
      applyWalk(this.rig, this.phase, 0.9);
    } else {
      applyIdle(this.rig, t, this.pose, this.phase);
    }

    // barks
    this.barkCooldown -= dt;
    const lines = this.alertSeen && this.cfg.barksAfterAlert?.length ? this.cfg.barksAfterAlert : this.cfg.barks;
    if (lines?.length && this.barkCooldown <= 0) {
      const dist = Math.hypot(player.x - g.position.x, player.z - g.position.z);
      if (dist < 4.2) {
        this.barkCooldown = 14 + Math.random() * 10;
        const line = lines[this.barkIdx % lines.length]!;
        this.barkIdx++;
        return `${this.name}: "${line}"`;
      }
    }
    return null;
  }

  dispose(): void {
    this.disposed = true;
    this.rig.group.removeFromParent();
  }
}
