import { describe, expect, it } from 'vitest';
import {
  DIALOGUES,
  DialogueRunner,
  ENDINGS,
  EVENTS,
  applyEffects,
  evaluate,
  fireEvent,
  migrateState,
  newGameState,
  pickEvent,
  resolveEnding,
  validateContent,
} from '../src';

describe('content integrity', () => {
  it('has no validation errors', () => {
    expect(validateContent()).toEqual([]);
  });
});

describe('conditions & effects', () => {
  it('evaluates money, items and history', () => {
    const s = newGameState(1);
    expect(evaluate({ t: 'money', cmp: '>=', value: 35 }, s)).toBe(true);
    applyEffects(s, [{ t: 'give', id: 'cap' }, { t: 'record', kind: 'x', tags: ['t1'], text: 'x' }]);
    expect(evaluate({ t: 'item', id: 'cap' }, s)).toBe(true);
    expect(evaluate({ t: 'history', tag: 't1' }, s)).toBe(true);
    expect(evaluate({ t: 'not', not: { t: 'history', tag: 'nope' } }, s)).toBe(true);
  });

  it('clamps relations and never goes below zero money', () => {
    const s = newGameState(1);
    applyEffects(s, [{ t: 'relation', who: 'kip', by: -500 }, { t: 'money', by: -999 }]);
    expect(s.relations['kip']).toBe(-100);
    expect(s.money).toBe(0);
  });

  it('keeps debunked knowledge from counting as known', () => {
    const s = newGameState(1);
    applyEffects(s, [{ t: 'learn', id: 'info_transfer_41c', source: 'test' }]);
    expect(evaluate({ t: 'knows', id: 'info_transfer_41c' }, s)).toBe(true);
    applyEffects(s, [{ t: 'debunk', id: 'info_transfer_41c' }]);
    expect(evaluate({ t: 'knows', id: 'info_transfer_41c' }, s)).toBe(false);
  });
});

function run(graphId: string, s: ReturnType<typeof newGameState>, picks: string[]) {
  const r = new DialogueRunner(DIALOGUES[graphId]!, s);
  r.start();
  for (const p of picks) {
    // Auto-advance through narration nodes that have no choices.
    while (!r.ended && r.view()!.choices.length === 0 && !r.view()!.last) r.advance();
    if (r.ended) throw new Error(`ended before pick ${p}`);
    expect(r.choose(p), `choice ${p} at ${r.view()?.nodeId}`).toBe(true);
  }
  // Flush trailing narration so terminal effects (after_taken, endings) run.
  while (!r.ended && r.view()!.choices.length === 0 && !r.view()!.last) r.advance();
  return r;
}

describe('Tomas', () => {
  it('helping vs threatening produce different worlds', () => {
    const a = newGameState(1);
    a.flags['announcement_seen'] = true;
    run('tomas', a, ['plead', 'thanks']);
    expect(a.inventory['cap']).toBe(1);
    expect(a.flags['tomas_helped']).toBe(true);

    const b = newGameState(1);
    b.flags['announcement_seen'] = true;
    run('tomas', b, ['threaten', 'leave']);
    expect(b.inventory['cap']).toBeUndefined();
    expect(b.relations['tomas']).toBeLessThan(0);
  });

  it('remembers: after being resolved he does not repeat the first greeting', () => {
    const s = newGameState(1);
    s.flags['announcement_seen'] = true;
    run('tomas', s, ['plead', 'thanks']);
    const r = new DialogueRunner(DIALOGUES['tomas']!, s);
    expect(r.start()!.nodeId).toBe('again');
  });

  it('bribe is locked without money', () => {
    const s = newGameState(1);
    s.flags['announcement_seen'] = true;
    s.money = 3;
    const r = new DialogueRunner(DIALOGUES['tomas']!, s);
    const view = r.start()!;
    const bribe = view.choices.find((c) => c.id === 'bribe')!;
    expect(bribe.locked).toBe(true);
    expect(r.choose('bribe')).toBe(false);
    expect(s.money).toBe(3);
  });
});

describe('Kip and information value', () => {
  it('paying gives reliable info, haggling gives unreliable info', () => {
    const paid = newGameState(1);
    paid.flags['announcement_seen'] = true;
    run('kip', paid, ['pay', 'go']);
    expect(paid.money).toBe(25);
    expect(paid.knowledge['info_agents_at_building']!.reliability).toBeGreaterThan(0.8);

    const haggled = newGameState(1);
    haggled.flags['announcement_seen'] = true;
    run('kip', haggled, ['haggle', 'go']);
    expect(haggled.money).toBe(30);
    expect(haggled.knowledge['info_agents_vague']!.reliability).toBeLessThan(0.5);
    expect(haggled.knowledge['info_agents_at_building']).toBeUndefined();
  });
});

describe('sister_taken branches', () => {
  it('hidden + tipped by Kip avoids the glass', () => {
    const s = newGameState(1);
    s.flags['approach'] = 'hidden';
    s.flags['kip_tipped'] = true;
    run('sister_taken', s, ['closer', 'scarf']);
    expect(s.flags['intro_complete']).toBe(true);
    expect(s.inventory['parents_locker_key']).toBe(1);
    expect(s.knowledge['info_van_eastgate']).toBeDefined();
    expect(s.wanted).toBe(0);
    expect(s.characters['mira']!.status).toBe('missing');
  });

  it('hidden without the tip steps on the glass and is spotted', () => {
    const s = newGameState(1);
    s.flags['approach'] = 'hidden';
    const r = new DialogueRunner(DIALOGUES['sister_taken']!, s);
    r.start();
    r.choose('closer');
    expect(r.view()!.nodeId).toBe('edge_glass');
    r.advance();
    expect(r.view()!.nodeId).toBe('spotted');
    expect(s.wanted).toBe(25);
  });

  it('charging and fighting kills the player and sets the ending', () => {
    const s = newGameState(1);
    run('sister_taken', s, ['charge', 'keep']);
    expect(s.dead).toBeDefined();
    expect(s.endingId).toBe('ending_shot_in_the_street');
  });

  it('lying to Hale leaves a persistent trace', () => {
    const s = newGameState(1);
    run('sister_taken', s, ['surrender', 'bargain', 'lie']);
    expect(s.flags['hale_believes_ledger_lie']).toBe(true);
    expect(evaluate({ t: 'history', tag: 'lied_to:hale', who: 'hale' }, s)).toBe(true);
    expect(s.endingId).toBe('ending_taken_together');
  });

  it('pleading to Rusk makes a recurring ally candidate', () => {
    const s = newGameState(1);
    run('sister_taken', s, ['plead', 'rusk']);
    expect(s.flags['rusk_let_you_go']).toBe(true);
    expect(s.relations['rusk']).toBe(15);
    expect(s.flags['intro_complete']).toBe(true);
  });

  it('cap-wearing bystander gets the key from Mira', () => {
    const s = newGameState(1);
    s.inventory['cap'] = 1;
    run('sister_taken', s, ['stay']);
    expect(s.inventory['parents_locker_key']).toBe(1);
    expect(s.wanted).toBe(0);
  });
});

describe('patrol check reacts to earlier choices', () => {
  it('the cap from Tomas lets you pass; without it you are arrested', () => {
    const withCap = newGameState(1);
    withCap.wanted = 30;
    withCap.inventory['cap'] = 1;
    run('patrol_check', withCap, ['show', 'go']);
    expect(withCap.endingId).toBeUndefined();
    expect(withCap.flags['patrol_passed']).toBe(true);

    const bare = newGameState(1);
    bare.wanted = 30;
    run('patrol_check', bare, ['show']);
    expect(bare.endingId).toBe('ending_arrested_at_plaza');
  });

  it('bribing costs money and heat; running raises the alarm', () => {
    const s = newGameState(1);
    run('patrol_check', s, ['bribe', 'go']);
    expect(s.money).toBe(15);
    expect(s.wanted).toBe(5);
    const r = new DialogueRunner(DIALOGUES['patrol_check']!, newGameState(2));
    r.start();
    r.choose('run');
    expect(r.drainSignals().some((x) => x.name === 'alarm')).toBe(true);
  });
});

describe('events & endings', () => {
  it('Tomas only reports you when you threatened him', () => {
    const helped = newGameState(1);
    helped.flags['announcement_seen'] = true;
    run('tomas', helped, ['plead', 'thanks']);
    helped.clock = 10;
    expect(pickEvent(EVENTS, helped)?.id).not.toBe('ev_tomas_reports');

    const threatened = newGameState(1);
    threatened.flags['announcement_seen'] = true;
    run('tomas', threatened, ['threaten', 'leave']);
    threatened.clock = 10;
    const ev = pickEvent(EVENTS, threatened)!;
    expect(ev.id).toBe('ev_tomas_reports');
    const sig = fireEvent(ev, threatened);
    expect(sig.some((x) => x.name === 'spawn_patrol')).toBe(true);
    expect(threatened.wanted).toBe(15);
    // fires once
    expect(pickEvent(EVENTS, threatened)?.id).not.toBe('ev_tomas_reports');
  });

  it('is deterministic for a given seed and history', () => {
    const mk = () => {
      const s = newGameState(42);
      s.flags['announcement_seen'] = true;
      s.wanted = 10;
      s.clock = 7;
      return s;
    };
    expect(pickEvent(EVENTS, mk())?.id).toBe(pickEvent(EVENTS, mk())?.id);
  });

  it('resolves accumulated endings by priority', () => {
    const custom = [
      ...ENDINGS,
      { id: 'a', title: 'a', summary: '', priority: 1, when: { t: 'flag' as const, key: 'x' } },
      { id: 'b', title: 'b', summary: '', priority: 5, when: { t: 'flag' as const, key: 'x' } },
    ];
    const s = newGameState(1);
    s.flags['x'] = true;
    expect(resolveEnding(custom, s)?.id).toBe('b');
  });
});

describe('saves', () => {
  it('round-trips through JSON and migration', () => {
    const s = newGameState(7);
    run('tomas', Object.assign(s, { flags: { announcement_seen: true } }), ['plead', 'thanks']);
    const copy = migrateState(JSON.parse(JSON.stringify(s)));
    expect(copy).toEqual(s);
  });

  it('rejects garbage', () => {
    expect(() => migrateState({ nope: 1 })).toThrow();
  });
});
