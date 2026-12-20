import type { Effect, EngineSignal, WorldState } from '@laststop/shared';
import type * as THREE from 'three';
import type { GameAudio } from '../audio/Audio';
import type { StreetScene } from '../scenes/GridlockStreet';
import type { Hands } from '../systems/Hands';
import type { PlayerController } from '../systems/PlayerController';
import type { Hud } from '../ui/Hud';

export type Mode = 'menu' | 'play' | 'dialogue' | 'cutscene' | 'paused' | 'phone' | 'reader' | 'ended';

/** Scene-level progress that is saved next to the narrative state. */
export type SceneFlags = Record<string, boolean | number | string>;

/** What the sequence directors can use from the game. Keeps directors decoupled from Game. */
export interface GameContext {
  readonly state: WorldState;
  readonly sceneFlags: SceneFlags;
  readonly street: StreetScene;
  readonly player: PlayerController;
  readonly hud: Hud;
  readonly audio: GameAudio;
  readonly hands: Hands;
  mode: Mode;
  /** Look target for cinematic camera control (null = free look). */
  sceneLook: THREE.Vector3 | null;
  startDialogue(graphId: string, onEnd: () => void): void;
  apply(effects: Effect[]): void;
  handleSignals(signals: EngineSignal[]): void;
  showEnding(delay?: number): void;
  /** Run a function after real seconds (cleared when the world reloads). */
  after(seconds: number, fn: () => void): void;
  /** Speak PA lines one after the other with subtitles; cb when finished. */
  speak(lines: string[], opts: { bulletin?: boolean; onDone?: () => void }): { skip(): void };
  /** Show a card offering to continue exploring (end of the prototype chapter). */
  chapterCard(): void;
  autosave(): void;
}
