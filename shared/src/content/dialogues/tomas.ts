import type { DialogueGraph } from '../../engine/types';

/** Old Tomas, the noodle vendor. Reacts differently before/after the broadcast. */
export const tomas: DialogueGraph = {
  id: 'tomas',
  start: 'router',
  nodes: {
    router: {
      id: 'router',
      speaker: 'Old Tomas',
      text: '',
      route: [
        { when: { t: 'flag', key: 'tomas_resolved' }, next: 'again' },
        { when: { t: 'flag', key: 'announcement_seen' }, next: 'recognized' },
      ],
      next: 'greet',
    },

    greet: {
      id: 'greet',
      speaker: 'Old Tomas',
      text: [
        {
          when: { t: 'met', who: 'tomas' },
          text: "Eli. Evening again. Steam's hot, broth's hotter. Two credits, same as always.",
        },
        { text: "Eli! You look like you haven't slept since spring. Sit. Two credits and I fix that." },
      ],
      onEnter: [{ t: 'meet', who: 'tomas' }],
      choices: [
        {
          id: 'buy',
          text: 'A bowl, please.',
          cost: 2,
          effects: [
            { t: 'relation', who: 'tomas', by: 4 },
            { t: 'record', kind: 'kindness', who: ['tomas'], tags: ['bought_from:tomas'], text: 'Bought a bowl of noodles from Tomas.' },
          ],
          next: 'eat',
        },
        { id: 'crowd', text: "Why is the plaza so quiet tonight?", next: 'gossip' },
        { id: 'leave', text: 'Not tonight, Tomas.' },
      ],
    },

    eat: {
      id: 'eat',
      speaker: 'Old Tomas',
      text: "Good. Your mother used to say a boy who skips dinner starts skipping everything else. ...Watch the screens tonight. The supervisors have been twitchy since dusk.",
      choices: [{ id: 'ok', text: 'Thanks, Tomas.' }],
    },

    gossip: {
      id: 'gossip',
      speaker: 'Old Tomas',
      text: "Turned-back crowds at the tram interchange, a driver told me. Whole week now. Could be nothing. Could be the kind of nothing that comes with boots.",
      onEnter: [{ t: 'learn', id: 'rumor_checkpoints_tightening', source: 'Old Tomas (a driver told him)', reliability: 0.6 }],
      choices: [{ id: 'ok', text: 'I will keep my eyes open.' }],
    },

    recognized: {
      id: 'recognized',
      speaker: 'Old Tomas',
      text: [
        {
          when: { t: 'relation', who: 'tomas', cmp: '>=', value: 10 },
          text: "Eli. Don't turn around. Don't look at the screen. ...That's your face up there, boy. I've known that face since it was missing teeth.",
        },
        { text: "...Marrow. That's you on the screen, isn't it. Don't answer. Just stand there like you're deciding between broths." },
      ],
      onEnter: [
        { t: 'setFlag', key: 'tomas_saw_player', value: true },
        { t: 'record', kind: 'witness', who: ['tomas'], tags: ['recognized_by:tomas'], text: 'Tomas recognised you after the broadcast.' },
      ],
      choices: [
        {
          id: 'plead',
          text: "I didn't do anything. My sister is at home. I just need to get to her.",
          hint: 'Tomas will remember you were honest.',
          effects: [{ t: 'relation', who: 'tomas', by: 8 }],
          next: 'helped',
        },
        {
          id: 'bribe',
          text: "Ten credits. You never saw me.",
          cost: 10,
          hint: 'He will take the money. That is all it buys.',
          effects: [
            { t: 'relation', who: 'tomas', by: -2 },
            { t: 'memory', who: 'tomas', key: 'bought_silence', value: true },
          ],
          next: 'bribed',
        },
        {
          id: 'threaten',
          text: "Say a word to the patrols and you'll regret it.",
          hint: 'He is old, not stupid. He will remember this.',
          effects: [
            { t: 'relation', who: 'tomas', by: -25 },
            { t: 'memory', who: 'tomas', key: 'threatened', value: true },
          ],
          next: 'threatened',
        },
        { id: 'walk', text: '(Say nothing. Walk away.)', effects: [{ t: 'setFlag', key: 'tomas_resolved', value: true }] },
      ],
    },

    helped: {
      id: 'helped',
      speaker: 'Old Tomas',
      text: "I know. I knew your folks. They never did a crooked thing, which is probably what killed them. Here. Cap. Pull it low. And Eli, the laundry alley on the east side, it comes out behind your block. Nobody watches it because nobody cares about laundry.",
      onEnter: [
        { t: 'give', id: 'cap' },
        { t: 'setFlag', key: 'tomas_helped', value: true },
        { t: 'setFlag', key: 'tomas_resolved', value: true },
        { t: 'setFlag', key: 'knows_laundry_alley', value: true },
        { t: 'wanted', by: -5 },
        { t: 'record', kind: 'help', who: ['tomas'], tags: ['helped_by:tomas'], text: 'Tomas gave you his cap and told you about the laundry alley.' },
      ],
      choices: [{ id: 'thanks', text: "I won't forget this." }],
    },

    bribed: {
      id: 'bribed',
      speaker: 'Old Tomas',
      text: "...Fine. I saw nothing. Business is business. The laundry alley on the east side comes out behind your block. That's free. Everything else costs.",
      onEnter: [
        { t: 'setFlag', key: 'tomas_bribed', value: true },
        { t: 'setFlag', key: 'tomas_resolved', value: true },
        { t: 'setFlag', key: 'knows_laundry_alley', value: true },
        { t: 'record', kind: 'bribe', who: ['tomas'], tags: ['bribed:tomas'], text: 'Paid Tomas to stay silent.' },
      ],
      choices: [{ id: 'leave', text: 'Understood.' }],
    },

    threatened: {
      id: 'threatened',
      speaker: 'Old Tomas',
      text: "Thirty years I've fed this block. And that's what you bring to my cart. Go. Go before I remember how loud I can be.",
      onEnter: [
        { t: 'setFlag', key: 'tomas_resolved', value: true },
        { t: 'record', kind: 'threat', who: ['tomas'], tags: ['threatened:tomas'], text: 'Threatened Tomas to keep him quiet.' },
      ],
      choices: [{ id: 'leave', text: '(Walk away.)' }],
    },

    again: {
      id: 'again',
      speaker: 'Old Tomas',
      text: [
        { when: { t: 'flag', key: 'tomas_helped' }, text: "Go home, Eli. Quietly. The cap helps." },
        { when: { t: 'flag', key: 'tomas_bribed' }, text: "Our business is done. I don't know you." },
        { text: "I have nothing to say to you." },
      ],
      choices: [{ id: 'leave', text: '(Leave.)' }],
    },
  },
};
