import type { CharacterState, WorldState } from './types';

export const SAVE_SCHEMA = 1;

export function createWorldState(seed = Date.now() % 2147483647): WorldState {
  return {
    schema: SAVE_SCHEMA,
    seed,
    clock: 0,
    location: { zoneId: 'gridlock', sceneId: 'intro_street' },
    flags: {},
    money: 0,
    inventory: {},
    relations: {},
    characters: {},
    knowledge: {},
    reputation: {},
    wanted: 0,
    history: [],
    firedEvents: {},
    seenNodes: {},
  };
}

export function ensureCharacter(state: WorldState, id: string): CharacterState {
  let c = state.characters[id];
  if (!c) {
    c = { status: 'alive', met: false, memory: {} };
    state.characters[id] = c;
  }
  return c;
}

export function cloneState(state: WorldState): WorldState {
  return JSON.parse(JSON.stringify(state)) as WorldState;
}

/** Throws if a loaded object cannot possibly be a WorldState. */
export function assertWorldState(x: unknown): asserts x is WorldState {
  const s = x as Partial<WorldState> | null;
  if (
    !s ||
    typeof s !== 'object' ||
    typeof s.schema !== 'number' ||
    typeof s.seed !== 'number' ||
    typeof s.clock !== 'number' ||
    !s.location ||
    !s.flags ||
    !s.inventory ||
    !Array.isArray(s.history)
  ) {
    throw new Error('Invalid save data');
  }
}

/** Upgrade older saves here when SAVE_SCHEMA is bumped. */
export function migrateState(raw: unknown): WorldState {
  assertWorldState(raw);
  const s = raw;
  if (s.schema > SAVE_SCHEMA) throw new Error('Save was created by a newer version of the game');
  s.relations ??= {};
  s.characters ??= {};
  s.knowledge ??= {};
  s.reputation ??= {};
  s.firedEvents ??= {};
  s.seenNodes ??= {};
  s.wanted ??= 0;
  s.money ??= 0;
  s.schema = SAVE_SCHEMA;
  return s;
}
