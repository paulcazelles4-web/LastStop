import type { DialogueGraph } from '../../engine/types';

/**
 * The opening set piece: agents take Mira out of Block 14.
 * Three viewpoints decided by the 3D scene before the graph starts:
 *  - flag approach == "hidden": the player watched from the service courtyard
 *  - item cap: the player is on the street, face half hidden
 *  - otherwise: the player is in plain view and is spotted
 * Speaker "" is narration (shown as inner voice).
 */
export const sisterTaken: DialogueGraph = {
  id: 'sister_taken',
  start: 'start',
  nodes: {
    start: {
      id: 'start',
      speaker: '',
      text: '',
      route: [
        { when: { t: 'flag', key: 'approach', value: 'hidden' }, next: 'hidden_watch' },
        { when: { t: 'item', id: 'cap' }, next: 'bystander' },
      ],
      next: 'spotted',
    },

    /* ----------------------------- hidden ----------------------------- */
    hidden_watch: {
      id: 'hidden_watch',
      speaker: '',
      text: "From behind the dumpsters you watch them bring her out. Mira. Her wrists are zip-tied in front of her and she is walking too straight, the way she does when she is terrified. A tall agent steers her by the elbow like he is pushing a cart. Every shutter on the street is closed.",
      onEnter: [
        { t: 'record', kind: 'witness', who: ['mira', 'hale', 'rusk'], tags: ['saw_arrest:hidden'], text: 'Watched the agents bring Mira out of Block 14, unseen.' },
      ],
      choices: [
        { id: 'listen', text: 'Stay still. Listen.', next: 'overhear' },
        { id: 'closer', text: 'Edge along the wall, closer to the van.', next: 'edge_closer' },
        { id: 'step_out', text: "Step out. \"Mira!\"", next: 'spotted' },
      ],
    },

    edge_closer: {
      id: 'edge_closer',
      speaker: '',
      text: '',
      route: [{ when: { t: 'flag', key: 'kip_tipped' }, next: 'edge_clean' }],
      next: 'edge_glass',
    },

    edge_clean: {
      id: 'edge_clean',
      speaker: '',
      text: "You hug the wall and step wide of the fence, exactly where Kip said the glass was. The van's blind side is five metres away. A dispatch tag is clipped behind the windscreen: DEPOT 12 - EASTGATE.",
      onEnter: [
        { t: 'learn', id: 'info_van_eastgate', source: 'dispatch tag on the van', reliability: 0.9 },
        { t: 'record', kind: 'discovery', tags: ['saw_van_tag'], text: 'Read the dispatch tag on the grey van: Depot 12 - Eastgate.' },
      ],
      next: 'overhear',
    },

    edge_glass: {
      id: 'edge_glass',
      speaker: '',
      text: "Glass cracks under your boot, loud as a gunshot in the silent street. A flashlight swings across the dumpsters. \"Hale. Something's moving back there.\"",
      onEnter: [
        { t: 'wanted', by: 10 },
        { t: 'record', kind: 'mistake', tags: ['stepped_on_glass'], text: 'Stepped on broken glass and gave away your position.' },
      ],
      next: 'spotted',
    },

    overhear: {
      id: 'overhear',
      speaker: 'Agent Hale',
      text: "Marrow, Mira. Sixteen. Transfer Order 41-C. Registry entry closes at oh-five-hundred. After that she is an administrative question mark. ...Rusk, the brother is not in the apartment. Radio the checkpoints on Ninth.",
      onEnter: [
        { t: 'learn', id: 'info_transfer_41c', source: 'overheard from Agent Hale', reliability: 1 },
        { t: 'learn', id: 'info_checkpoints_ninth', source: 'overheard from Agent Hale', reliability: 1 },
        { t: 'meet', who: 'hale' },
        { t: 'meet', who: 'rusk' },
      ],
      choices: [
        { id: 'scarf', text: "Mira just said something about medicine... wait for the van to leave and see what she dropped.", next: 'take_scarf' },
        { id: 'gambit', text: "Rusk went upstairs for her medicine. Move for the van now.", next: 'van_gambit' },
      ],
    },

    take_scarf: {
      id: 'take_scarf',
      speaker: '',
      text: "\"I need my medicine! It's in the kitchen drawer, the blue box!\" Mira never took medicine in her life. She bought you two minutes, and she dropped her scarf by the dumpsters while she did it. You wait until the van doors slam. Knotted in the scarf: a small brass key. Your parents' key. She never looked at you once. She did not need to.",
      onEnter: [
        { t: 'give', id: 'parents_locker_key' },
        { t: 'setFlag', key: 'mira_left_key', value: true },
        { t: 'relation', who: 'mira', by: 5 },
        { t: 'memory', who: 'mira', key: 'planned_key_drop', value: true },
        { t: 'record', kind: 'sister_action', who: ['mira'], tags: ['mira_left_key'], text: 'Mira bluffed the agents and dropped the brass key for you to find.' },
      ],
      next: 'after_taken',
    },

    van_gambit: {
      id: 'van_gambit',
      speaker: '',
      text: "Hale has his back to you, talking into his radio. The rear bumper of the van is thirty steps away. It is a bad idea. It is the only idea that keeps you close to her.",
      choices: [
        { id: 'hang', text: 'Run low and grab the rear bumper.', next: 'van_ride' },
        { id: 'back', text: 'No. Too risky. Wait and pick up what she dropped.', next: 'take_scarf' },
      ],
    },

    van_ride: {
      id: 'van_ride',
      speaker: '',
      text: "The van lurches. Your arms burn. The street slides away, Ninth, then the long wall, then the lights of a checkpoint ahead. Soldiers are walking along the line of vehicles, sliding mirrors underneath every one.",
      onEnter: [
        { t: 'wanted', by: 10 },
        { t: 'learn', id: 'info_van_eastgate', source: 'followed the van', reliability: 1 },
      ],
      choices: [
        { id: 'jump', text: 'Let go now, while the van is slow.', next: 'jumped', effects: [{ t: 'setFlag', key: 'followed_van', value: true }] },
        { id: 'ride', text: 'Hold on. Maybe they will not look.', next: 'caught_eastgate' },
      ],
    },

    jumped: {
      id: 'jumped',
      speaker: '',
      text: "You hit the asphalt and roll into the gutter. The van's tail-lights shrink toward the checkpoint. You have lost her, but now you know where she is going: Eastgate.",
      next: 'after_taken',
    },

    caught_eastgate: {
      id: 'caught_eastgate',
      speaker: '',
      text: "A mirror slides under the van. A soldier says something very quiet into his collar. When they drag you out, you finally see Mira's face through the back window. She is mouthing one word: why.",
      onEnter: [
        { t: 'record', kind: 'capture', tags: ['caught_at_eastgate'], text: 'Caught under the van at the Eastgate checkpoint.' },
        { t: 'ending', id: 'ending_caught_at_eastgate' },
      ],
    },

    /* ----------------------------- bystander ----------------------------- */
    bystander: {
      id: 'bystander',
      speaker: '',
      text: "You stand among six frozen neighbours with the cap pulled low. Hale's gaze slides across the crowd without stopping. Then Mira comes out between two agents, and sees you. Her face does not change. A tiny shake of her head: don't.",
      onEnter: [
        { t: 'meet', who: 'hale' },
        { t: 'meet', who: 'rusk' },
        { t: 'record', kind: 'witness', who: ['mira'], tags: ['saw_arrest:crowd'], text: 'Watched Mira being taken, hiding in the crowd under a cap.' },
      ],
      choices: [
        { id: 'stay', text: "Do what she asks. Stay still.", hint: 'Mira decided this for you.', next: 'bystander_stay' },
        { id: 'step', text: 'Step out of the crowd.', next: 'spotted' },
      ],
    },

    bystander_stay: {
      id: 'bystander_stay',
      speaker: '',
      text: "She passes close enough to brush your arm, and something small and cold slides into your jacket pocket. Behind her Hale reads from a tablet. Transfer Order 41-C. Registry closes at oh-five-hundred. The van doors slam. The street slowly begins to breathe again.",
      onEnter: [
        { t: 'give', id: 'parents_locker_key' },
        { t: 'setFlag', key: 'mira_left_key', value: true },
        { t: 'learn', id: 'info_transfer_41c', source: 'overheard from Agent Hale', reliability: 1 },
        { t: 'relation', who: 'mira', by: 8 },
        { t: 'memory', who: 'mira', key: 'planned_key_drop', value: true },
        { t: 'record', kind: 'sister_action', who: ['mira'], tags: ['mira_left_key'], text: 'Mira slipped the brass key into your pocket as the agents led her past.' },
      ],
      next: 'after_taken',
    },

    /* ------------------------------ spotted ------------------------------ */
    spotted: {
      id: 'spotted',
      speaker: 'Agent Hale',
      text: [
        {
          when: { t: 'flag', key: 'approach', value: 'hidden' },
          text: "Behind the dumpsters. Come out slowly, Mr Marrow. We have known where you were for a while now.",
        },
        {
          text: "Eli Marrow. Stay exactly where you are, please. Nobody needs to be hurt tonight.",
        },
      ],
      onEnter: [
        { t: 'wanted', by: 15 },
        { t: 'meet', who: 'hale' },
        { t: 'meet', who: 'rusk' },
        { t: 'setFlag', key: 'mira_made_opening', value: true },
        { t: 'memory', who: 'mira', key: 'made_opening', value: true },
        { t: 'record', kind: 'sister_action', who: ['mira'], tags: ['mira_made_opening'], text: "Mira stamped on Hale's foot and screamed at you to run, giving you an opening of her own making." },
      ],
      choices: [
        { id: 'run', text: "Mira just made you an opening. Take it. Run.", next: 'flee' },
        { id: 'charge', text: 'Charge them.', next: 'charge' },
        { id: 'surrender', text: "Raise your hands. \"Take me. Leave her out of it.\"", next: 'negotiate' },
        { id: 'plead', text: "\"She is sixteen. She knows nothing. Please.\"", next: 'plead' },
        { id: 'witness', text: 'Shout at the windows: "They are taking us for nothing! Look at them!"', next: 'witness' },
      ],
    },

    charge: {
      id: 'charge',
      speaker: '',
      text: "You hit Rusk before he turns. For two seconds you believe this could work. Mira is shouting your name. Then you hear a safety click, very close to your ear.",
      choices: [
        { id: 'keep', text: 'Keep fighting.', next: 'death_shot' },
        { id: 'stop', text: 'Raise your hands.', next: 'taken_together' },
      ],
    },

    death_shot: {
      id: 'death_shot',
      speaker: '',
      text: "It is almost quiet. The pavement is cold against your cheek. Somewhere very far away Mira is screaming your name, and then a door closes on the sound.",
      onEnter: [
        { t: 'record', kind: 'death', who: ['eli', 'mira', 'hale'], tags: ['died_shot_in_street'], text: 'Shot in the street while trying to fight the Bureau agents.' },
        { t: 'die', reason: 'Shot in front of Block 14' },
        { t: 'ending', id: 'ending_shot_in_the_street' },
      ],
    },

    negotiate: {
      id: 'negotiate',
      speaker: 'Agent Hale',
      text: "Take you instead? Mr Marrow, you misunderstand how this works. We are taking both. That is what the paperwork says.",
      choices: [
        { id: 'comply', text: 'Comply.', next: 'taken_together' },
        { id: 'bolt', text: "Run for it. Mira's opening is closing.", next: 'flee' },
        { id: 'bargain', text: '"I know what you want. Let her go and I will tell you."', next: 'bargain' },
      ],
    },

    bargain: {
      id: 'bargain',
      speaker: 'Agent Hale',
      text: "...Now that is interesting. Rusk, stop writing. Mr Marrow, I am listening. What exactly would you trade?",
      choices: [
        { id: 'lie', text: 'Lie: "The old grain-ledger archive. Dad hid it there."', hint: 'Hale will check. He will remember if it is false.', next: 'bargain_lie' },
        { id: 'truth', text: '"I do not know anything. They never told me."', next: 'bargain_truth' },
      ],
    },

    bargain_lie: {
      id: 'bargain_lie',
      speaker: 'Agent Hale',
      text: "The grain-ledger archive. Of course. Thank you, Mr Marrow, that is genuinely helpful. ...Put them both in the van. Separate compartments.",
      onEnter: [
        { t: 'setFlag', key: 'hale_believes_ledger_lie', value: true },
        { t: 'memory', who: 'hale', key: 'was_lied_to', value: true },
        { t: 'record', kind: 'lie', who: ['hale'], tags: ['lied_to:hale', 'ledger_lie'], text: 'Told Hale the secret was hidden in the grain-ledger archive. It was not.' },
      ],
      next: 'taken_together',
    },

    bargain_truth: {
      id: 'bargain_truth',
      speaker: 'Agent Hale',
      text: "Everyone says that at first. They stop saying it around the second week. Put them both in the van.",
      next: 'taken_together',
    },

    plead: {
      id: 'plead',
      speaker: 'Agent Hale',
      text: "Sixteen is old enough to be a witness, Mr Marrow. ...Rusk. Cuffs. Now. Rusk?",
      choices: [
        { id: 'rusk', text: "Look at the young agent. \"You have a sister, don't you? Look at her. Look at me.\"", next: 'plead_rusk' },
        { id: 'hale', text: '"Where are you taking her?"', next: 'plead_hale' },
      ],
    },

    plead_rusk: {
      id: 'plead_rusk',
      speaker: 'Agent Rusk',
      text: "I... sir, the radio. Someone is at the... I didn't... *his hands shake on the cuffs* ...go. Go. Now, before he sees.",
      onEnter: [
        { t: 'setFlag', key: 'rusk_doubts', value: true },
        { t: 'setFlag', key: 'rusk_let_you_go', value: true },
        { t: 'relation', who: 'rusk', by: 15 },
        { t: 'memory', who: 'rusk', key: 'let_player_go', value: true },
        { t: 'record', kind: 'mercy', who: ['rusk'], tags: ['rusk_let_you_go'], text: 'Agent Rusk hesitated and let you escape.' },
      ],
      next: 'flee',
    },

    plead_hale: {
      id: 'plead_hale',
      speaker: 'Agent Hale',
      text: "An administrative relocation. She will be well treated. You have my word as an officer of the Bureau. Now, hands where I can see them.",
      onEnter: [{ t: 'learn', id: 'info_official_story_relocation', source: 'Agent Hale (official line)', reliability: 0.1 }],
      choices: [
        { id: 'comply', text: 'Comply.', next: 'taken_together' },
        { id: 'run', text: 'Run.', next: 'flee' },
      ],
    },

    witness: {
      id: 'witness',
      speaker: '',
      text: "A shutter opens a hand's width. Mrs Okafor from the second floor whispers \"Mira?\" and her husband drags her back inside. Hale smiles at the empty street. \"Nobody is listening, Mr Marrow. That is rather the point of this place.\" But on the third floor, a child's phone catches the light. Someone is filming.",
      onEnter: [
        { t: 'setFlag', key: 'footage_exists', value: true },
        { t: 'learn', id: 'info_footage_exists', source: 'a child filming from a window', reliability: 0.8 },
        { t: 'wanted', by: 10 },
        { t: 'reputation', who: 'gridlock', by: 3 },
        { t: 'record', kind: 'public_act', tags: ['shouted_to_street', 'footage_exists'], text: 'Shouted to the neighbours while the arrest was filmed from a window.' },
      ],
      choices: [
        { id: 'run', text: 'Run, while they look at the window.', next: 'flee' },
        { id: 'comply', text: 'Comply.', next: 'taken_together' },
      ],
    },

    /* ------------------------------- outcomes ------------------------------ */
    flee: {
      id: 'flee',
      speaker: '',
      text: [
        {
          when: { t: 'flag', key: 'rusk_let_you_go' },
          text: "You run. Behind you Hale shouts a name that is not yours, and no one chases you quickly. Somewhere a van door slams on your sister's voice.",
        },
        {
          text: "You run. Boots hammer behind you, then stop. They do not need you tonight. They have her. Mira's voice cuts out behind a slamming van door.",
        },
      ],
      onEnter: [
        { t: 'wanted', by: 20 },
        { t: 'setFlag', key: 'escaped_agents', value: true },
        { t: 'memory', who: 'mira', key: 'told_him_to_run', value: true },
        { t: 'record', kind: 'abandon', who: ['mira'], tags: ['left_mira_behind'], text: 'Ran, leaving Mira in the Bureau van.' },
      ],
      next: 'after_taken',
    },

    taken_together: {
      id: 'taken_together',
      speaker: '',
      text: "They put you in the van. Mira is already inside, in the other compartment; you can hear her knocking on the wall, three slow knocks, the way she did when she was small and afraid of the dark. You knock back. The doors close. The street never made a sound.",
      onEnter: [
        { t: 'record', kind: 'capture', who: ['mira', 'eli'], tags: ['taken_together'], text: 'Arrested together with Mira outside Block 14.' },
        { t: 'ending', id: 'ending_taken_together' },
      ],
    },

    after_taken: {
      id: 'after_taken',
      speaker: '',
      text: [
        {
          when: { t: 'flag', key: 'mira_left_key' },
          text: "The van is gone. The street slowly opens its shutters, one by one, as if nothing happened. In your pocket the brass key is still warm from her hands. Whatever it opens, she wanted you to be the one to find it.",
        },
        {
          when: { t: 'flag', key: 'followed_van' },
          text: "Eastgate. You have a direction and nothing else. Your hands are bleeding and the street is empty. At 05:00 she officially stops existing. You have until then.",
        },
        {
          text: "The van is gone. The street slowly opens its shutters, one by one, as if nothing happened. You are alone, wanted, and the system is about to erase your sister.",
        },
      ],
      onEnter: [
        { t: 'setFlag', key: 'intro_complete', value: true },
        { t: 'status', who: 'mira', is: 'missing' },
        { t: 'advance', minutes: 25 },
        { t: 'record', kind: 'turning_point', who: ['mira'], tags: ['sister_taken'], text: 'Mira was taken from Block 14 by the Security Bureau.' },
        { t: 'signal', name: 'intro_complete' },
      ],
    },
  },
};
