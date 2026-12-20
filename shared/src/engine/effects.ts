import { ensureCharacter } from './state';
import type { Effect, EngineSignal, WorldState } from './types';

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/**
 * Applies effects to the state in place and returns host signals
 * (cutscenes, NPC spawns...) that the engine itself cannot execute.
 */
export function applyEffects(state: WorldState, effects: Effect[] | undefined): EngineSignal[] {
  const signals: EngineSignal[] = [];
  if (!effects) return signals;
  for (const e of effects) {
    switch (e.t) {
      case 'setFlag':
        state.flags[e.key] = e.value;
        break;
      case 'addFlag': {
        const cur = state.flags[e.key];
        state.flags[e.key] = (typeof cur === 'number' ? cur : 0) + e.by;
        break;
      }
      case 'money':
        state.money = Math.max(0, state.money + e.by);
        break;
      case 'give':
        state.inventory[e.id] = (state.inventory[e.id] ?? 0) + (e.qty ?? 1);
        break;
      case 'take': {
        const left = (state.inventory[e.id] ?? 0) - (e.qty ?? 1);
        if (left > 0) state.inventory[e.id] = left;
        else delete state.inventory[e.id];
        break;
      }
      case 'relation':
        state.relations[e.who] = clamp((state.relations[e.who] ?? 0) + e.by, -100, 100);
        break;
      case 'reputation':
        state.reputation[e.who] = clamp((state.reputation[e.who] ?? 0) + e.by, -100, 100);
        break;
      case 'wanted':
        state.wanted = clamp(state.wanted + e.by, 0, 100);
        break;
      case 'status': {
        const c = ensureCharacter(state, e.who);
        c.status = e.is;
        break;
      }
      case 'meet':
        ensureCharacter(state, e.who).met = true;
        break;
      case 'memory':
        ensureCharacter(state, e.who).memory[e.key] = e.value;
        break;
      case 'learn': {
        const existing = state.knowledge[e.id];
        // Re-learning never lowers an already known piece of information's
        // reliability, and never "forgets" that it was debunked.
        if (!existing) {
          state.knowledge[e.id] = {
            learnedAt: state.clock,
            source: e.source,
            reliability: e.reliability ?? 1,
          };
        } else if ((e.reliability ?? 1) > existing.reliability) {
          existing.reliability = e.reliability ?? 1;
          existing.source = e.source;
        }
        break;
      }
      case 'debunk': {
        const k = state.knowledge[e.id];
        if (k) k.debunked = true;
        break;
      }
      case 'record':
        state.history.push({
          n: state.history.length,
          at: state.clock,
          kind: e.kind,
          who: e.who ?? [],
          tags: e.tags ?? [],
          text: e.text,
        });
        break;
      case 'advance':
        state.clock += e.minutes;
        break;
      case 'goto':
        state.location = { zoneId: e.zoneId, sceneId: e.sceneId };
        break;
      case 'die':
        if (!state.dead) state.dead = { reason: e.reason, at: state.clock };
        break;
      case 'ending':
        if (!state.endingId) state.endingId = e.id;
        break;
      case 'signal':
        signals.push({ name: e.name, args: e.args });
        break;
    }
  }
  return signals;
}
