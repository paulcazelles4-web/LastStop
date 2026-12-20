import type { GameEvent } from '../engine/types';

/**
 * Ambient world events picked by the narrative director while the player
 * explores. They read the full state (history, relations, flags) so the world
 * reacts to what the player actually did.
 */
export const EVENTS: GameEvent[] = [
  {
    id: 'ev_tomas_reports',
    description: 'Tomas reported you to a patrol.',
    priority: 10,
    when: {
      t: 'and',
      all: [
        { t: 'flag', key: 'tomas_saw_player' },
        { t: 'not', not: { t: 'flag', key: 'tomas_helped' } },
        { t: 'not', not: { t: 'flag', key: 'tomas_bribed' } },
        { t: 'relation', who: 'tomas', cmp: '<', value: 0 },
        { t: 'not', not: { t: 'flag', key: 'intro_complete' } },
        { t: 'clock', cmp: '>=', value: 3 },
      ],
    },
    effects: [
      { t: 'wanted', by: 15 },
      { t: 'memory', who: 'tomas', key: 'reported_player', value: true },
      { t: 'record', kind: 'betrayal', who: ['tomas'], tags: ['betrayed_by:tomas'], text: 'Tomas reported you to a patrol.' },
      { t: 'signal', name: 'pa', args: { text: 'Citizen report received. A suspect matching bulletin forty-one was seen in Central Plaza.' } },
      { t: 'signal', name: 'spawn_patrol' },
    ],
  },
  {
    id: 'ev_kip_sells_you_out',
    description: 'Kip sold your position to the Bureau.',
    priority: 9,
    when: {
      t: 'and',
      all: [
        { t: 'flag', key: 'kip_hostile' },
        { t: 'not', not: { t: 'flag', key: 'intro_complete' } },
        { t: 'clock', cmp: '>=', value: 4 },
      ],
    },
    effects: [
      { t: 'wanted', by: 10 },
      { t: 'memory', who: 'kip', key: 'sold_player_out', value: true },
      { t: 'record', kind: 'betrayal', who: ['kip'], tags: ['betrayed_by:kip'], text: 'Kip sold your position to the Bureau.' },
      { t: 'signal', name: 'spawn_patrol' },
    ],
  },
  {
    id: 'ev_pa_reminder',
    description: 'Bulletin repeated on the loudspeakers.',
    priority: 1,
    weight: 3,
    max: 3,
    when: {
      t: 'and',
      all: [
        { t: 'flag', key: 'announcement_seen' },
        { t: 'not', not: { t: 'flag', key: 'intro_complete' } },
      ],
    },
    effects: [
      {
        t: 'signal',
        name: 'pa',
        args: { text: 'Bulletin forty-one repeated. Any citizen with information on Eli Marrow is required to report to a Bureau post.' },
      },
    ],
  },
  {
    id: 'ev_patrol_sweeps',
    description: 'A Bureau patrol sweeps the plaza.',
    priority: 1,
    weight: 2,
    max: 2,
    when: {
      t: 'and',
      all: [
        { t: 'flag', key: 'announcement_seen' },
        { t: 'not', not: { t: 'flag', key: 'intro_complete' } },
        { t: 'wanted', cmp: '>=', value: 5 },
      ],
    },
    effects: [{ t: 'signal', name: 'spawn_patrol' }],
  },
];
