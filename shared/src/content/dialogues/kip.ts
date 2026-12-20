import type { DialogueGraph } from '../../engine/types';

/**
 * Kip, the first street informant. Introduces the information economy:
 * paying more buys more reliable information, haggling buys vaguer information.
 */
export const kip: DialogueGraph = {
  id: 'kip',
  start: 'router',
  nodes: {
    router: {
      id: 'router',
      speaker: 'Kip',
      text: '',
      route: [
        { when: { t: 'flag', key: 'kip_resolved' }, next: 'again' },
        { when: { t: 'flag', key: 'announcement_seen' }, next: 'pitch' },
      ],
      next: 'before',
    },

    before: {
      id: 'before',
      speaker: 'Kip',
      text: "Eli. Marrow. Don't make that face, I'm not selling anything. Yet. Check the screens in a minute, though. People are saying the bulletin tonight is a big one.",
      onEnter: [{ t: 'meet', who: 'kip' }],
      choices: [{ id: 'ok', text: 'What do you know?' , next: 'before_more'}, { id: 'bye', text: 'I will wait and see.' }],
    },

    before_more: {
      id: 'before_more',
      speaker: 'Kip',
      text: "I know that knowing things costs. Come back when it's useful. You'll know when.",
      choices: [{ id: 'bye', text: '(Leave.)' }],
    },

    pitch: {
      id: 'pitch',
      speaker: 'Kip',
      text: [
        {
          when: { t: 'met', who: 'kip' },
          text: "Told you. Big bulletin. Now the whole street's staring at you and pretending not to. Ten credits and I tell you what's waiting at your block. Real information. Not rumours.",
        },
        {
          text: "You're the Marrow kid from Block 14. The screen's got you. ...Hey, don't run, running is how people notice. Ten credits, I tell you what's waiting at your block.",
        },
      ],
      onEnter: [{ t: 'meet', who: 'kip' }],
      choices: [
        {
          id: 'pay',
          text: 'Ten credits. Talk.',
          cost: 10,
          hint: 'Reliable information.',
          effects: [
            { t: 'relation', who: 'kip', by: 6 },
            { t: 'learn', id: 'info_agents_at_building', source: 'Kip (paid in full)', reliability: 0.9 },
            { t: 'setFlag', key: 'kip_tipped', value: true },
            { t: 'setFlag', key: 'kip_resolved', value: true },
            { t: 'record', kind: 'trade', who: ['kip'], tags: ['paid:kip'], text: 'Paid Kip 10 credits for the situation at Block 14.' },
          ],
          next: 'paid',
        },
        {
          id: 'haggle',
          text: 'Five. Take it or leave it.',
          cost: 5,
          hint: 'Cheaper, but you get what you pay for.',
          effects: [
            { t: 'relation', who: 'kip', by: -2 },
            { t: 'learn', id: 'info_agents_vague', source: 'Kip (haggled)', reliability: 0.4 },
            { t: 'setFlag', key: 'kip_resolved', value: true },
            { t: 'record', kind: 'trade', who: ['kip'], tags: ['haggled:kip'], text: 'Haggled Kip down to 5 credits and got a vague answer.' },
          ],
          next: 'haggled',
        },
        { id: 'network', text: 'Who do you work for, Kip?', next: 'network' },
        {
          id: 'refuse',
          text: "I don't buy from kids who sell their neighbours.",
          hint: 'Kip is proud and will remember the insult.',
          effects: [
            { t: 'relation', who: 'kip', by: -8 },
            { t: 'setFlag', key: 'kip_hostile', value: true },
            { t: 'setFlag', key: 'kip_resolved', value: true },
            { t: 'record', kind: 'insult', who: ['kip'], tags: ['insulted:kip'], text: 'Insulted Kip and refused his information.' },
          ],
          next: 'refused',
        },
      ],
    },

    paid: {
      id: 'paid',
      speaker: 'Kip',
      text: "Four agents, one grey van, third floor of Block 14. The front's covered. East side, past the laundry, there's a service courtyard with dumpsters. You can see the entrance from there and nobody can see you. Mind the glass by the fence, loud as a bell. ...And Eli? I never said any of this.",
      choices: [{ id: 'go', text: '(Go.)' }],
    },

    haggled: {
      id: 'haggled',
      speaker: 'Kip',
      text: "Five? Fine. Something's going on at your block. There. That's five credits' worth of 'something'.",
      choices: [{ id: 'go', text: '(That was a waste.)' }],
    },

    network: {
      id: 'network',
      speaker: 'Kip',
      text: "People who cross the lines. Not on any map. They don't talk to strangers, but they talk to me, and I talk to people who pay. Find me again when you want out of Gridlock. That's all you get for free.",
      onEnter: [
        { t: 'learn', id: 'info_passeurs_exist', source: 'Kip', reliability: 0.8 },
        { t: 'setFlag', key: 'knows_of_passeurs', value: true },
      ],
      choices: [
        { id: 'back', text: "Fine. About tonight...", next: 'pitch' },
        { id: 'bye', text: '(Leave.)' },
      ],
    },

    refused: {
      id: 'refused',
      speaker: 'Kip',
      text: "Wow. Okay. Hope you enjoy walking in blind, Marrow.",
      choices: [{ id: 'go', text: '(Leave.)' }],
    },

    again: {
      id: 'again',
      speaker: 'Kip',
      text: [
        { when: { t: 'flag', key: 'kip_tipped' }, text: "Go. And don't tell people where you heard it." },
        { when: { t: 'flag', key: 'kip_hostile' }, text: "We're not friends, Marrow." },
        { text: "That's all I had at that price." },
      ],
      choices: [{ id: 'bye', text: '(Leave.)' }],
    },
  },
};
