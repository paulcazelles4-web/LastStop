import type { Cmp, Condition, Primitive, WorldState } from './types';

function compare(a: Primitive | undefined, cmp: Cmp, b: Primitive): boolean {
  switch (cmp) {
    case '==':
      return a === b;
    case '!=':
      return a !== b;
  }
  if (typeof a !== 'number' || typeof b !== 'number') return false;
  switch (cmp) {
    case '>':
      return a > b;
    case '>=':
      return a >= b;
    case '<':
      return a < b;
    case '<=':
      return a <= b;
  }
}

export function evaluate(c: Condition | undefined, s: WorldState): boolean {
  if (!c) return true;
  switch (c.t) {
    case 'flag': {
      const v = s.flags[c.key];
      if (c.value === undefined && c.cmp === undefined) return v !== undefined && v !== false && v !== 0;
      return compare(v, c.cmp ?? '==', c.value ?? true);
    }
    case 'money':
      return compare(s.money, c.cmp, c.value);
    case 'item':
      return compare(s.inventory[c.id] ?? 0, c.cmp ?? '>=', c.value ?? 1);
    case 'relation':
      return compare(s.relations[c.who] ?? 0, c.cmp, c.value);
    case 'reputation':
      return compare(s.reputation[c.who] ?? 0, c.cmp, c.value);
    case 'wanted':
      return compare(s.wanted, c.cmp, c.value);
    case 'status':
      return (s.characters[c.who]?.status ?? 'alive') === c.is;
    case 'met':
      return (s.characters[c.who]?.met ?? false) === (c.is ?? true);
    case 'memory': {
      const v = s.characters[c.who]?.memory[c.key];
      if (c.value === undefined && c.cmp === undefined) return v !== undefined && v !== false && v !== 0;
      return compare(v, c.cmp ?? '==', c.value ?? true);
    }
    case 'knows': {
      const k = s.knowledge[c.id];
      if (!k || k.debunked) return false;
      return c.reliableOnly ? k.reliability >= 0.6 : true;
    }
    case 'fired':
      return compare(s.firedEvents[c.id] ?? 0, c.cmp ?? '>=', c.value ?? 1);
    case 'history':
      return s.history.some((h) => h.tags.includes(c.tag) && (!c.who || h.who.includes(c.who)));
    case 'seen':
      return (s.seenNodes[`${c.graph}#${c.node}`] ?? 0) > 0;
    case 'zone':
      return s.location.zoneId === c.is;
    case 'clock':
      return compare(s.clock, c.cmp, c.value);
    case 'and':
      return c.all.every((x) => evaluate(x, s));
    case 'or':
      return c.any.some((x) => evaluate(x, s));
    case 'not':
      return !evaluate(c.not, s);
  }
}

/** Human-readable explanation of a condition, for the debug panel. */
export function describe(c: Condition | undefined): string {
  if (!c) return 'always';
  switch (c.t) {
    case 'flag':
      return c.value === undefined && c.cmp === undefined ? `flag ${c.key}` : `flag ${c.key} ${c.cmp ?? '=='} ${String(c.value ?? true)}`;
    case 'money':
      return `money ${c.cmp} ${c.value}`;
    case 'item':
      return `item ${c.id} ${c.cmp ?? '>='} ${c.value ?? 1}`;
    case 'relation':
      return `relation(${c.who}) ${c.cmp} ${c.value}`;
    case 'reputation':
      return `reputation(${c.who}) ${c.cmp} ${c.value}`;
    case 'wanted':
      return `wanted ${c.cmp} ${c.value}`;
    case 'status':
      return `${c.who} is ${c.is}`;
    case 'met':
      return `${c.is === false ? 'not ' : ''}met ${c.who}`;
    case 'memory':
      return `memory(${c.who}.${c.key})`;
    case 'knows':
      return `knows ${c.id}${c.reliableOnly ? ' (reliable)' : ''}`;
    case 'fired':
      return `fired ${c.id}`;
    case 'history':
      return `history tag ${c.tag}${c.who ? ` with ${c.who}` : ''}`;
    case 'seen':
      return `seen ${c.graph}#${c.node}`;
    case 'zone':
      return `in zone ${c.is}`;
    case 'clock':
      return `clock ${c.cmp} ${c.value}`;
    case 'and':
      return `(${c.all.map(describe).join(' AND ')})`;
    case 'or':
      return `(${c.any.map(describe).join(' OR ')})`;
    case 'not':
      return `NOT ${describe(c.not)}`;
  }
}
