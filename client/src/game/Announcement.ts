import { INFO_BY_ID } from '@laststop/shared';
import type { GameContext } from './context';
import { STREET } from '../scenes/GridlockStreet';

export const BULLETIN_LINES = [
  'Attention, citizens. This is a national bulletin.',
  'The following individual is wanted for questions concerning state security.',
  'Eli Marrow. Nineteen years old. Resident of Gridlock, Block Fourteen.',
  'He is believed to be concealing classified information. Do not approach him. Do not shelter him. Report every sighting to your nearest Bureau post.',
];

/**
 * Cutscene 1: the national bulletin hits every public screen while the player
 * stands in the street. Movement is locked, the camera turns to the screen,
 * the crowd freezes and stares, then people start looking at the player.
 */
export class Announcement {
  private running = false;
  private handle: { skip(): void } | null = null;

  constructor(private g: GameContext) {}

  get active(): boolean {
    return this.running;
  }

  shouldStart(): boolean {
    return (
      !this.running &&
      this.g.mode === 'play' &&
      !this.g.state.flags['announcement_seen'] &&
      this.g.sceneFlags['announcement'] !== 'running' &&
      this.g.player.position.z < 16
    );
  }

  /** Put the world in its "after the bulletin" look. Used by start() and by loading a save. */
  applyAftermath(): void {
    for (const s of this.g.street.screens) s.screen.setMode('alert');
    for (const n of this.g.street.npcs.values()) n.alertSeen = true;
  }

  start(): void {
    const g = this.g;
    this.running = true;
    g.sceneFlags['announcement'] = 'running';
    g.mode = 'cutscene';
    g.player.movementLocked = true;
    g.sceneLook = STREET.gantryPos.clone();
    g.hud.setPrompt(null);
    for (const s of g.street.screens) s.screen.setMode('alert');
    for (const n of g.street.ambient) n.freezeAndWatch(STREET.gantryPos);
    g.street.tomas.freezeAndWatch(STREET.gantryPos);
    g.street.kip.freezeAndWatch(STREET.gantryPos);
    g.audio.setTension(0.5);
    this.handle = g.speak(BULLETIN_LINES, { bulletin: true, onDone: () => this.finish() });
  }

  /** Space skips the bulletin (useful when replaying). */
  skip(): void {
    this.handle?.skip();
  }

  private finish(): void {
    const g = this.g;
    if (!this.running) return;
    this.running = false;
    this.handle = null;
    g.sceneFlags['announcement'] = 'done';
    g.apply([
      { t: 'setFlag', key: 'announcement_seen', value: true },
      { t: 'learn', id: 'info_wanted_broadcast', source: 'National bulletin 41', reliability: 1 },
      { t: 'wanted', by: 10 },
      { t: 'record', kind: 'discovery', who: ['eli'], tags: ['saw_announcement'], text: 'The national bulletin named you a danger to state security.' },
    ]);
    g.hud.toast('New information', INFO_BY_ID['info_wanted_broadcast']!.title);
    g.hud.say("That's my face. ...Mira.", 5);
    g.sceneLook = null;
    g.player.movementLocked = false;
    g.mode = 'play';
    for (const n of g.street.npcs.values()) n.alertSeen = true;
    // the street slowly un-freezes; two citizens keep staring at the player
    g.after(5, () => {
      for (const n of g.street.ambient) n.unfreeze();
      g.street.tomas.unfreeze();
      g.street.kip.unfreeze();
      g.street.ambient.slice(0, 2).forEach((n) => n.freezeAndWatch(g.player.position));
      g.after(9, () => g.street.ambient.slice(0, 2).forEach((n) => n.unfreeze()));
    });
    g.autosave();
  }
}
