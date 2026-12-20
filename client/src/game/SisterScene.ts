import * as THREE from 'three';
import { hitbox } from '../world/props';
import { Npc } from '../world/Npc';
import { STREET } from '../scenes/GridlockStreet';
import type { GameContext } from './context';

const VAN_REAR = new THREE.Vector3(5.5, 0, -30.2);

export type Approach = 'hidden' | 'street';

const AGENT = { skin: '#d9a37e', shirt: '#e5e0d0', jacket: '#2f3a63', pants: '#1f2540', hair: '#1d1d28', hat: 'bureau' as const };

/**
 * Cutscene 2 (the emotional core of the intro): Bureau agents bring Mira out of
 * Block 14. How the player sees it depends on where they stand:
 *  - hidden   : in the east courtyard, behind the fence (watching unseen)
 *  - street   : out in the open in the forecourt, among frozen neighbours
 * The conversation graph 'sister_taken' then plays against this staging.
 */
export class SisterScene {
  private running = false;
  private door = 0;
  private doorTarget = 0;
  private vanState: 'parked' | 'leaving' | 'gone' = 'parked';
  private vanSpeed = 0;
  private flashT = 0;
  private flashing = false;
  private actors: Npc[] = [];
  private mira: Npc | null = null;
  private loaded = 0;
  private neighbors: Npc[] = [];
  private vanCollider: { minX: number; maxX: number; minZ: number; maxZ: number } | null = null;

  constructor(private g: GameContext) {
    this.vanCollider = g.street.colliders.find((c) => c.minX === 4.4 && c.maxZ === -30.2) ?? null;
  }

  get active(): boolean {
    return this.running;
  }

  /** Decide whether the player is now in a position to witness the arrest. */
  shouldStart(): Approach | null {
    const g = this.g;
    if (g.mode !== 'play' || this.running) return null;
    if (!g.state.flags['announcement_seen'] || g.state.flags['intro_complete'] || g.sceneFlags['sister'] !== 'none') return null;
    const p = g.player.position;
    const h = STREET.hideZone;
    if (p.x >= h.minX && p.x <= h.maxX && p.z >= h.minZ && p.z <= h.maxZ) return 'hidden';
    const f = STREET.forecourtTrigger;
    if (p.z < f.maxZ && p.x > f.minX && p.x < f.maxX) return 'street';
    return null;
  }

  start(approach: Approach): void {
    const g = this.g;
    this.running = true;
    g.sceneFlags['sister'] = 'running';
    g.mode = 'cutscene';
    g.player.movementLocked = true;
    g.player.lookLocked = true;
    g.hud.setPrompt(null);
    g.apply([
      { t: 'setFlag', key: 'approach', value: approach },
      { t: 'record', kind: 'turning_point', who: ['eli'], tags: [`approach:${approach}`], text: approach === 'hidden' ? 'Reached Block 14 and hid in the courtyard.' : 'Walked up to Block 14 in plain sight.' },
    ]);
    g.audio.setTension(0.9);
    const s = g.street;

    if (approach === 'street') {
      // six neighbours freeze in the forecourt and stare at the door
      const spots: [number, number][] = [[-7.5, -29], [-5.6, -31], [-9, -32.5], [-3.7, -28.5], [-6.8, -34.5], [-10.5, -28]];
      spots.forEach(([x, z], i) => {
        const n = s.spawnNpc({
          id: `neighbor_${i}`,
          name: 'Neighbour',
          look: {
            skin: ['#f1c9a5', '#b97a56', '#8d5a3c', '#d9a37e'][i % 4]!,
            shirt: ['#ff6b8a', '#4fc3c8', '#ffc552', '#8d7be0', '#ff8a4d', '#6fb7ff'][i]!,
            pants: '#3b4a7a',
            hair: '#2a1a2a',
            hairStyle: i % 2 ? 'long' : 'short',
            height: 0.92 + (i % 3) * 0.05,
          },
          pos: new THREE.Vector3(x, 0, z),
        });
        n.freezeAndWatch(new THREE.Vector3(0, 1, -39));
        this.neighbors.push(n);
      });
    }

    const mk = (id: string, name: string, height: number, x: number) =>
      s.spawnNpc({
        id,
        name,
        look: { ...AGENT, height },
        pos: new THREE.Vector3(x, 0, -41.2),
        yaw: 0,
        speed: 1.25,
      });
    const hale = mk('hale', 'Agent Hale', 1.1, -0.6);
    const rusk = mk('rusk', 'Agent Rusk', 0.98, 0.6);
    const third = mk('agent3', 'Agent', 1.02, 0);
    const mira = s.spawnNpc({
      id: 'mira',
      name: 'Mira',
      look: { skin: '#d9a37e', shirt: '#ff5a8a', pants: '#3b4a7a', hair: '#2a1a2a', hairStyle: 'long', height: 0.9 },
      pos: new THREE.Vector3(0, 0, -41.6),
      speed: 1.0,
      pose: 'cuffed',
    });
    for (const n of [hale, rusk, third, mira]) hitbox(n.rig.group, 0, 1, 0, 0.9, 1.9, 0.9, 'hit');
    this.actors = [hale, rusk, third];
    this.mira = mira;

    // choreography
    this.flashing = true;
    g.after(0.4, () => {
      this.doorTarget = 1;
      g.street.doorGlow.intensity = 45;
      g.audio.thud();
    });
    g.after(1.2, () => {
      hale.walkTo(-1.4, -37.2, () => hale.walkTo(3.4, -32.4, () => hale.watch(mira.position)));
      third.walkTo(0, -38.4, () => third.watch(mira.position));
    });
    g.after(1.8, () => {
      rusk.walkTo(1.1, -37.0, () => rusk.walkTo(4.4, -31.6));
    });
    g.after(2.0, () => {
      mira.walkTo(0.1, -37.6, () =>
        mira.walkTo(3.9, -33.2, () =>
          mira.walkTo(VAN_REAR.x, VAN_REAR.z, () => {
            // loaded into the van
            mira.dispose();
            g.street.npcs.delete('mira');
            this.mira = null;
            g.audio.thud();
          }),
        ),
      );
    });
    g.after(3.0, () => {
      g.startDialogue('sister_taken', () => this.finish());
    });
  }

  /** Called every frame while running (and while the van is leaving). */
  update(dt: number, t: number): void {
    const g = this.g;
    // door slides open / closed
    this.door += (this.doorTarget - this.door) * Math.min(1, dt * 3);
    g.street.blockDoor.position.x = this.door * 2.0;
    // emergency lights on the van
    const lights = g.street.vanLights;
    if (this.flashing) {
      this.flashT += dt;
      const a = Math.sin(this.flashT * 10) > 0;
      (lights[0]!.material as THREE.MeshStandardMaterial).emissiveIntensity = a ? 3.2 : 0.1;
      (lights[1]!.material as THREE.MeshStandardMaterial).emissiveIntensity = a ? 0.1 : 3.2;
    }
    if (this.running && g.street.npcs.size) {
      // camera follows Mira, then the door
      const target = this.mira?.position ?? STREET.door;
      if (!g.sceneLook) g.sceneLook = new THREE.Vector3();
      g.sceneLook.set(target.x, 1.35, target.z);
      // agents turn to watch the player once the player is exposed
      if (g.state.flags['approach'] === 'street' || g.state.wanted >= 25) {
        for (const a of this.actors) if (!a.disposed) a.watch(g.player.position);
      }
    }
    this.updateVan(dt, t);
  }

  private updateVan(dt: number, _t: number): void {
    if (this.vanState !== 'leaving') return;
    const van = this.g.street.van;
    this.vanSpeed = Math.min(11, this.vanSpeed + dt * 3.2);
    // U-turn to the west, then straight down the street towards +z
    if (van.rotation.y < Math.PI * 2 - 0.02) {
      van.rotation.y = Math.min(Math.PI * 2, van.rotation.y + dt * (0.5 + this.vanSpeed * 0.28));
    }
    van.position.x += Math.sin(van.rotation.y) * this.vanSpeed * dt;
    van.position.z += Math.cos(van.rotation.y) * this.vanSpeed * dt;
    if (van.position.z > 44) {
      this.vanState = 'gone';
      van.visible = false;
      this.flashing = false;
      this.g.street.doorGlow.intensity = 0;
    }
  }

  private departVan(): void {
    const g = this.g;
    if (this.vanState !== 'parked') return;
    this.vanState = 'leaving';
    this.vanSpeed = 1.5;
    this.flashing = true;
    if (this.vanCollider) {
      const i = g.street.colliders.indexOf(this.vanCollider);
      if (i >= 0) g.street.colliders.splice(i, 1);
    }
    g.audio.thud();
  }

  /** The conversation ended without death or an ending: the agents clear out. */
  private finish(): void {
    const g = this.g;
    this.running = false;
    g.sceneFlags['sister'] = 'done';
    g.sceneLook = null;
    g.player.movementLocked = false;
    g.player.lookLocked = false;
    for (const n of this.neighbors) n.unfreeze();
    this.doorTarget = 0;
    g.street.doorGlow.intensity = 0;
    g.audio.setTension(Math.min(1, g.state.wanted / 100 + 0.2));
    let leaving = this.actors.filter((a) => !a.disposed).length;
    const done = () => {
      if (--leaving <= 0) this.departVan();
    };
    if (leaving === 0) this.departVan();
    for (const a of this.actors) {
      if (a.disposed) continue;
      a.watch(null);
      a.walkTo(
        VAN_REAR.x + (Math.random() - 0.5) * 0.4,
        VAN_REAR.z,
        () => {
          a.dispose();
          g.street.npcs.delete(a.id);
          done();
        },
        2.0,
      );
    }
    // neighbours drift back inside
    g.after(7, () => {
      for (const n of this.neighbors) {
        n.walkTo(n.position.x - 14, n.position.z + 2, () => {
          n.dispose();
          g.street.npcs.delete(n.id);
        });
      }
      this.neighbors = [];
    });
    g.after(9, () => g.chapterCard());
  }

  /** Put the staging in its final state when a save made after the scene is loaded. */
  restoreDone(): void {
    const s = this.g.street;
    this.vanState = 'gone';
    s.van.visible = false;
    if (this.vanCollider) {
      const i = s.colliders.indexOf(this.vanCollider);
      if (i >= 0) s.colliders.splice(i, 1);
    }
    for (const l of s.vanLights) (l.material as THREE.MeshStandardMaterial).emissiveIntensity = 0;
  }
}
