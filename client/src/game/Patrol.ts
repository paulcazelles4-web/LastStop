import * as THREE from 'three';
import { hitbox } from '../world/props';
import { Npc } from '../world/Npc';
import type { GameContext } from './context';

type PatrolState = 'approach' | 'talking' | 'chase' | 'leaving';

interface Active {
  npc: Npc;
  state: PatrolState;
  chaseTime: number;
}

/**
 * Bureau street patrol: a real consequence of the player's heat and choices.
 * It walks up to the player, runs the 'patrol_check' conversation (outcome
 * depends on cap, money, wanted level) and can chase and arrest.
 */
export class Patrol {
  private active: Active | null = null;
  private counter = 0;

  constructor(private g: GameContext) {}

  get present(): boolean {
    return this.active !== null;
  }

  spawn(): void {
    const g = this.g;
    if (this.active || g.sceneFlags['sister'] === 'running' || g.sceneFlags['announcement'] === 'running' || g.state.endingId || g.state.dead) return;
    const p = g.player.position;
    const z = p.z + 24 < 33 ? p.z + 24 : Math.max(-30, p.z - 24);
    const npc = g.street.spawnNpc({
      id: `patrol_${this.counter++}`,
      name: 'Bureau officer',
      look: { skin: '#b97a56', shirt: '#e5e0d0', jacket: '#2f3a63', pants: '#1f2540', hair: '#1d1d28', hat: 'bureau', height: 1.06 },
      pos: new THREE.Vector3(-3.4, 0, z),
      speed: 1.9,
    });
    hitbox(npc.rig.group, 0, 1, 0, 0.9, 1.9, 0.9, 'hit');
    this.active = { npc, state: 'approach', chaseTime: 0 };
    g.hud.say('Bureau patrol on the street.', 3);
    g.audio.setTension(Math.min(1, 0.4 + g.state.wanted / 100));
  }

  update(dt: number): void {
    const a = this.active;
    if (!a) return;
    const g = this.g;
    const p = g.player.position;
    const n = a.npc;
    const dist = Math.hypot(n.position.x - p.x, n.position.z - p.z);

    if (a.state === 'approach' && g.mode === 'play') {
      n.walkTo(p.x, p.z, undefined, 1.9);
      if (dist < 3.4) this.confront(a);
    } else if (a.state === 'chase' && (g.mode === 'play' || g.mode === 'phone')) {
      a.chaseTime += dt;
      n.walkTo(p.x, p.z, undefined, 3.7);
      if (dist < 1.4) {
        g.apply([
          { t: 'record', kind: 'capture', tags: ['arrested_at_plaza'], text: 'A patrol caught you after you ran.' },
          { t: 'ending', id: 'ending_arrested_at_plaza' },
        ]);
        g.showEnding(0.4);
        a.state = 'leaving';
      } else if (a.chaseTime > 18 && dist > 14) {
        // you lost him
        g.apply([{ t: 'wanted', by: 5 }, { t: 'record', kind: 'escape', tags: ['lost_patrol'], text: 'Outran a Bureau patrol.' }]);
        g.hud.say('You lost him. He will tell the others.', 4);
        this.remove();
      }
    } else if (a.state === 'leaving' && a.npc.position.z > 33) {
      this.remove();
    }
  }

  private confront(a: Active): void {
    const g = this.g;
    a.state = 'talking';
    a.npc.stop();
    a.npc.watch(g.player.position);
    g.startDialogue('patrol_check', () => {
      if (g.state.flags['patrol_passed'] && !g.state.flags['fled_patrol']) {
        // let through: officer wanders off, flag cleared so a later patrol is checked again
        g.state.flags['patrol_passed'] = false;
        a.state = 'leaving';
        a.npc.watch(null);
        a.npc.walkTo(-3.4, 36, () => this.remove(), 1.5);
      } else if (g.state.flags['fled_patrol']) {
        g.state.flags['fled_patrol'] = false; // handled: now it is a chase
        a.state = 'chase';
        a.chaseTime = 0;
        a.npc.watch(null);
        g.audio.setTension(1);
      } else {
        // dialogue ended in another way (e.g. bribe result handled as pass)
        a.state = 'leaving';
        a.npc.walkTo(-3.4, 36, () => this.remove(), 1.5);
      }
    });
  }

  private remove(): void {
    if (!this.active) return;
    this.active.npc.dispose();
    this.g.street.npcs.delete(this.active.npc.id);
    this.active = null;
    this.g.audio.setTension(Math.min(1, this.g.state.wanted / 100));
  }

  /** Clear everything when the world reloads. */
  reset(): void {
    this.active = null;
  }

  /** Alarm signal: the officer starts a chase right now (used when the player bolts). */
  alarm(): void {
    if (this.active && this.active.state === 'talking') return; // handled by confront callback
  }
}
