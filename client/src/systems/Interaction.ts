import * as THREE from 'three';

export interface Interactable {
  id: string;
  /** Short label shown under the crosshair, e.g. "Old Tomas". */
  label: string;
  /** Verb key, shown as "[E] Talk". */
  verb: string;
  /** Objects whose meshes can be hit by the aim ray. Child meshes count too. */
  targets: THREE.Object3D[];
  maxDist: number;
  /** Return false to hide the prompt (already used, not available yet...). */
  enabled?: () => boolean;
  onUse: () => void;
}

/**
 * Center-screen raycast interaction. Everything the player can use is
 * registered as an Interactable; there are no hidden "click zones".
 */
export class InteractionSystem {
  private items = new Map<string, Interactable>();
  private ray = new THREE.Raycaster();
  private center = new THREE.Vector2(0, 0);
  current: Interactable | null = null;
  /** Blockers: anything solid that stops the aim ray (walls). */
  occluders: THREE.Object3D[] = [];

  constructor(private camera: THREE.PerspectiveCamera) {
    this.ray.far = 8;
  }

  register(i: Interactable): void {
    this.items.set(i.id, i);
  }

  unregister(id: string): void {
    this.items.delete(id);
  }

  clear(): void {
    this.items.clear();
    this.current = null;
  }

  get(id: string): Interactable | undefined {
    return this.items.get(id);
  }

  update(active: boolean): void {
    this.current = null;
    if (!active) return;
    this.ray.setFromCamera(this.center, this.camera);
    let best: { item: Interactable; dist: number } | null = null;
    for (const item of this.items.values()) {
      if (item.enabled && !item.enabled()) continue;
      const hits = this.ray.intersectObjects(item.targets, true);
      const h = hits[0];
      if (h && h.distance <= item.maxDist && (!best || h.distance < best.dist)) best = { item, dist: h.distance };
    }
    if (!best) return;
    // Occlusion check: a wall between the camera and the target cancels the prompt.
    if (this.occluders.length) {
      const wall = this.ray.intersectObjects(this.occluders, false)[0];
      if (wall && wall.distance < best.dist - 0.05) return;
    }
    this.current = best.item;
  }

  useCurrent(): boolean {
    if (!this.current) return false;
    this.current.onUse();
    return true;
  }
}
