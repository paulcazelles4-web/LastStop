import type { DialogueGraph } from '../../engine/types';

/**
 * Street patrol identity check. Outcome depends on earlier choices:
 * the cap from Tomas, how hunted the player is, and how much money is left.
 */
export const patrolCheck: DialogueGraph = {
  id: 'patrol_check',
  start: 'halt',
  nodes: {
    halt: {
      id: 'halt',
      speaker: 'Bureau officer',
      text: [
        {
          when: { t: 'flag', key: 'fled_patrol' },
          text: "You again. Papers. Slowly.",
        },
        { text: "Citizen. Papers. Zone card, out where I can see it." },
      ],
      onEnter: [{ t: 'record', kind: 'encounter', tags: ['patrol_stop'], text: 'Stopped by a Bureau patrol for an identity check.' }],
      choices: [
        {
          id: 'show',
          text: 'Hand over the zone card.',
          requires: { t: 'item', id: 'id_card' },
          lockedHint: 'You have no card to show.',
          next: 'verdict',
        },
        {
          id: 'bribe',
          text: 'Slip him twenty credits with the card.',
          cost: 20,
          hint: 'Works, but he will remember a face that pays.',
          effects: [
            { t: 'wanted', by: 5 },
            { t: 'record', kind: 'bribe', tags: ['bribed_patrol'], text: 'Bribed a Bureau patrol to look the other way.' },
          ],
          next: 'pass',
        },
        {
          id: 'run',
          text: 'Run.',
          effects: [
            { t: 'wanted', by: 20 },
            { t: 'setFlag', key: 'fled_patrol', value: true },
            { t: 'record', kind: 'flight', tags: ['fled_patrol'], text: 'Ran from a Bureau patrol.' },
            { t: 'signal', name: 'alarm' },
          ],
        },
      ],
    },

    verdict: {
      id: 'verdict',
      speaker: '',
      text: '',
      route: [
        {
          when: { t: 'and', all: [{ t: 'item', id: 'cap' }, { t: 'wanted', cmp: '<', value: 45 }] },
          next: 'pass',
        },
      ],
      next: 'arrest',
    },

    pass: {
      id: 'pass',
      speaker: 'Bureau officer',
      text: [
        { when: { t: 'item', id: 'cap' }, text: "...Move along. Streets are not for standing around." },
        { text: "Hm. Move along. And pull that hair out of your eyes, you look like everybody." },
      ],
      onEnter: [{ t: 'setFlag', key: 'patrol_passed', value: true }],
      choices: [{ id: 'go', text: '(Walk away, slowly.)' }],
    },

    arrest: {
      id: 'arrest',
      speaker: 'Bureau officer',
      text: "Marrow. Eli. Bulletin forty-one. Hands behind your back, please. Nobody needs to be hurt.",
      onEnter: [
        { t: 'record', kind: 'capture', tags: ['arrested_at_plaza'], text: 'Recognised and arrested at the plaza by a Bureau patrol.' },
        { t: 'ending', id: 'ending_arrested_at_plaza' },
      ],
    },
  },
};
