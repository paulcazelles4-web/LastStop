import { evaluate } from './conditions';
import { applyEffects } from './effects';
import { rollFor } from './rng';
import type { EndingDef, EngineSignal, GameEvent, WorldState } from './types';

export function eligibleEvents(events: GameEvent[], state: WorldState): GameEvent[] {
  return events.filter((e) => (state.firedEvents[e.id] ?? 0) < (e.max ?? 1) && evaluate(e.when, state));
}

/**
 * Picks the next event: highest priority wins, ties are resolved by a
 * deterministic weighted roll derived from the seed and the history length.
 */
export function pickEvent(events: GameEvent[], state: WorldState, salt = 'event'): GameEvent | undefined {
  const pool = eligibleEvents(events, state);
  if (pool.length === 0) return undefined;
  const top = Math.max(...pool.map((e) => e.priority ?? 0));
  const tier = pool.filter((e) => (e.priority ?? 0) === top);
  const total = tier.reduce((s, e) => s + (e.weight ?? 1), 0);
  let r = rollFor(state.seed, salt, state.history.length + Math.floor(state.clock)) * total;
  for (const e of tier) {
    r -= e.weight ?? 1;
    if (r < 0) return e;
  }
  return tier[tier.length - 1];
}

export function fireEvent(event: GameEvent, state: WorldState): EngineSignal[] {
  state.firedEvents[event.id] = (state.firedEvents[event.id] ?? 0) + 1;
  const signals = applyEffects(state, [
    { t: 'record', kind: 'event', tags: [`event:${event.id}`], text: event.description },
    ...event.effects,
  ]);
  return signals;
}

/** Highest-priority ending whose condition holds, if any. */
export function resolveEnding(endings: EndingDef[], state: WorldState): EndingDef | undefined {
  return endings
    .filter((e) => e.when !== undefined && evaluate(e.when, state))
    .sort((a, b) => b.priority - a.priority)[0];
}
