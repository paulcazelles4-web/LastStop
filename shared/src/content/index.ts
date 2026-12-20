import { validateGraph } from '../engine/dialogue';
import type { DialogueGraph } from '../engine/types';
import { kip } from './dialogues/kip';
import { patrolCheck } from './dialogues/patrol';
import { sisterTaken } from './dialogues/sisterTaken';
import { tomas } from './dialogues/tomas';
import { CHARACTERS } from './characters';
import { ENDINGS } from './endings';
import { EVENTS } from './events';
import { INFO, ITEMS } from './items';
import { ZONES, validateZones } from './zones';

export * from './schema';
export * from './zones';
export * from './characters';
export * from './items';
export * from './events';
export * from './endings';
export * from './newGame';
export * from './documents';

/** Every dialogue graph, keyed by id. Add new graphs here. */
export const DIALOGUES: Record<string, DialogueGraph> = {
  [tomas.id]: tomas,
  [kip.id]: kip,
  [sisterTaken.id]: sisterTaken,
  [patrolCheck.id]: patrolCheck,
};

/** Static content validation. Returns a list of problems (empty = healthy). */
export function validateContent(): string[] {
  const errors: string[] = [];
  errors.push(...validateZones(ZONES));
  for (const g of Object.values(DIALOGUES)) errors.push(...validateGraph(g));
  const itemIds = new Set(ITEMS.map((i) => i.id));
  const infoIds = new Set(INFO.map((i) => i.id));
  const charIds = new Set(CHARACTERS.map((c) => c.id));
  const endingIds = new Set(ENDINGS.map((e) => e.id));

  const checkEffects = (where: string, effects: { t: string; [k: string]: unknown }[] | undefined) => {
    for (const e of effects ?? []) {
      if ((e.t === 'give' || e.t === 'take') && !itemIds.has(String(e.id))) errors.push(`${where}: unknown item "${e.id}"`);
      if ((e.t === 'learn' || e.t === 'debunk') && !infoIds.has(String(e.id))) errors.push(`${where}: unknown info "${e.id}"`);
      if (e.t === 'ending' && !endingIds.has(String(e.id))) errors.push(`${where}: unknown ending "${e.id}"`);
      if (['relation', 'status', 'meet', 'memory'].includes(e.t) && e.who && !charIds.has(String(e.who))) {
        errors.push(`${where}: unknown character "${String(e.who)}"`);
      }
    }
  };
  for (const g of Object.values(DIALOGUES)) {
    for (const n of Object.values(g.nodes)) {
      checkEffects(`${g.id}.${n.id}.onEnter`, n.onEnter as never);
      for (const c of n.choices ?? []) checkEffects(`${g.id}.${n.id}.${c.id}`, c.effects as never);
    }
  }
  for (const ev of EVENTS) checkEffects(`event ${ev.id}`, ev.effects as never);
  return errors;
}
