/**
 * Core narrative types. Everything here is plain JSON-serialisable data so a
 * WorldState can be saved, restored, diffed and replayed.
 */

export type Primitive = boolean | number | string;

export type CharacterStatus = 'alive' | 'dead' | 'missing' | 'imprisoned' | 'fled';

export interface CharacterState {
  status: CharacterStatus;
  /** Where the character currently is (zone id), if known to the simulation. */
  zoneId?: string;
  /** Has the player met them? */
  met: boolean;
  /** Free-form per-character memory flags (e.g. "betrayed_player"). */
  memory: Record<string, Primitive>;
}

export interface KnowledgeEntry {
  learnedAt: number;
  source: string;
  /** 0..1: how trustworthy the source made this information. */
  reliability: number;
  /** Set when the player later discovers it was false. */
  debunked?: boolean;
}

export interface HistoryEntry {
  /** Monotonic index. */
  n: number;
  /** In-game minute counter at the time of the entry. */
  at: number;
  /** Machine-readable kind: promise, lie, betrayal, help, death, discovery, ... */
  kind: string;
  /** Characters involved. */
  who: string[];
  /** Free tags used by later conditions (e.g. "sister_taken:fought"). */
  tags: string[];
  /** Human readable summary, used by the debug panel and recap screens. */
  text: string;
}

export interface WorldState {
  /** Schema version of the save, bump when the shape changes. */
  schema: number;
  seed: number;
  /** In-game minutes since start. */
  clock: number;
  location: { zoneId: string; sceneId: string };
  flags: Record<string, Primitive>;
  money: number;
  inventory: Record<string, number>;
  /** -100..100 per character. */
  relations: Record<string, number>;
  characters: Record<string, CharacterState>;
  knowledge: Record<string, KnowledgeEntry>;
  /** Reputation per faction / zone, -100..100. */
  reputation: Record<string, number>;
  /** Heat: how closely the regime is hunting the player, 0..100. */
  wanted: number;
  history: HistoryEntry[];
  /** eventId -> number of times fired. */
  firedEvents: Record<string, number>;
  /** Dialogue nodes already seen (graphId#nodeId -> count). */
  seenNodes: Record<string, number>;
  dead?: { reason: string; at: number };
  endingId?: string;
}

/* ----------------------------- Conditions ----------------------------- */

export type Cmp = '==' | '!=' | '>' | '>=' | '<' | '<=';

export type Condition =
  | { t: 'flag'; key: string; cmp?: Cmp; value?: Primitive }
  | { t: 'money'; cmp: Cmp; value: number }
  | { t: 'item'; id: string; cmp?: Cmp; value?: number }
  | { t: 'relation'; who: string; cmp: Cmp; value: number }
  | { t: 'reputation'; who: string; cmp: Cmp; value: number }
  | { t: 'wanted'; cmp: Cmp; value: number }
  | { t: 'status'; who: string; is: CharacterStatus }
  | { t: 'met'; who: string; is?: boolean }
  | { t: 'memory'; who: string; key: string; cmp?: Cmp; value?: Primitive }
  | { t: 'knows'; id: string; reliableOnly?: boolean }
  | { t: 'fired'; id: string; cmp?: Cmp; value?: number }
  | { t: 'history'; tag: string; who?: string }
  | { t: 'seen'; graph: string; node: string }
  | { t: 'zone'; is: string }
  | { t: 'clock'; cmp: Cmp; value: number }
  | { t: 'and'; all: Condition[] }
  | { t: 'or'; any: Condition[] }
  | { t: 'not'; not: Condition };

/* ------------------------------ Effects ------------------------------- */

export type Effect =
  | { t: 'setFlag'; key: string; value: Primitive }
  | { t: 'addFlag'; key: string; by: number }
  | { t: 'money'; by: number }
  | { t: 'give'; id: string; qty?: number }
  | { t: 'take'; id: string; qty?: number }
  | { t: 'relation'; who: string; by: number }
  | { t: 'reputation'; who: string; by: number }
  | { t: 'wanted'; by: number }
  | { t: 'status'; who: string; is: CharacterStatus }
  | { t: 'meet'; who: string }
  | { t: 'memory'; who: string; key: string; value: Primitive }
  | { t: 'learn'; id: string; source: string; reliability?: number }
  | { t: 'debunk'; id: string }
  | { t: 'record'; kind: string; who?: string[]; tags?: string[]; text: string }
  | { t: 'advance'; minutes: number }
  | { t: 'goto'; zoneId: string; sceneId: string }
  | { t: 'die'; reason: string }
  | { t: 'ending'; id: string }
  /** Host-handled effect (play cutscene, spawn NPC, etc). Engine only emits it. */
  | { t: 'signal'; name: string; args?: Record<string, Primitive> };

/* ------------------------------ Dialogue ------------------------------ */

export interface TextVariant {
  when?: Condition;
  text: string;
}

export interface DialogueChoice {
  id: string;
  /** What the player says (the line shown on the choice). */
  text: string;
  /** Choice is shown only when this holds. If absent, always shown. */
  when?: Condition;
  /**
   * Choice is shown but greyed out with `lockedText` when `when` fails but
   * `unlockWhen` is declared as the real requirement. Used for money/info gates.
   */
  requires?: Condition;
  lockedHint?: string;
  /** Money cost, displayed on the choice and charged on pick. */
  cost?: number;
  effects?: Effect[];
  /** Next node id. Omit to end the dialogue. */
  next?: string;
  /** Visible consequence hint, e.g. "He will remember this." Shown only if set. */
  hint?: string;
}

export interface DialogueNode {
  id: string;
  speaker: string;
  /** Plain text or conditional variants (first matching variant wins). */
  text: string | TextVariant[];
  /** Effects run when the node is entered. */
  onEnter?: Effect[];
  choices?: DialogueChoice[];
  /**
   * Router: when present the node is never displayed. The first route whose
   * condition holds is followed immediately (falls back to `next`).
   */
  route?: { when?: Condition; next: string }[];
  /** Auto-advance when there are no choices. Omit to end. */
  next?: string;
}

export interface DialogueGraph {
  id: string;
  start: string;
  nodes: Record<string, DialogueNode>;
}

/* ------------------------------- Events ------------------------------- */

export interface GameEvent {
  id: string;
  /** Free-text, used by debug tooling. */
  description: string;
  when?: Condition;
  /** Higher fires first among eligible events. */
  priority?: number;
  /** Random weight among events of the same priority. */
  weight?: number;
  /** Max times it can fire (default 1). */
  max?: number;
  effects: Effect[];
}

/* ------------------------------- Endings ------------------------------ */

export interface EndingDef {
  id: string;
  title: string;
  summary: string;
  /**
   * Accumulated-state condition. Endings without `when` are only reachable
   * through an explicit `ending` effect (scripted scene endings).
   */
  when?: Condition;
  /** Higher priority wins when several endings match. */
  priority: number;
}

/* ------------------------------ Engine I/O ---------------------------- */

export interface EngineSignal {
  name: string;
  args?: Record<string, Primitive>;
}
