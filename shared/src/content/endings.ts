import type { EndingDef } from '../engine/types';

/**
 * Endings. Two kinds:
 *  - scripted (no `when`): reached through an explicit `ending` effect in a scene
 *  - accumulated (`when`): resolved from the whole world state by resolveEnding()
 * More endings are added by appending entries here, nothing else changes.
 *
 * The three below are PROVISIONAL early-game endings for the opening scene.
 */
export const ENDINGS: EndingDef[] = [
  {
    id: 'ending_shot_in_the_street',
    title: 'Shot in the Street',
    summary:
      'You fought the Bureau on the pavement outside your own home. Nobody on the street saw anything, and the registry will say you were never there.',
    priority: 100,
  },
  {
    id: 'ending_taken_together',
    title: 'Taken Together',
    summary:
      'You and Mira were driven away in the same van, in different compartments. Wherever the road ends, the system now has everyone it wanted. This route will lead into the secret prison storyline in a later chapter.',
    priority: 90,
  },
  {
    id: 'ending_caught_at_eastgate',
    title: 'Caught at Eastgate',
    summary:
      'You followed her as far as the border. A mirror under the van, a soldier with a quiet voice, and the story stops being yours.',
    priority: 90,
  },
  {
    id: 'ending_arrested_at_plaza',
    title: 'Recognised',
    summary:
      'A patrol looked at your face, then at the screen, then at your face again. You never even reached your front door. Mira was taken without you there to see it.',
    priority: 90,
  },
];

export const ENDING_BY_ID: Record<string, EndingDef> = Object.fromEntries(ENDINGS.map((e) => [e.id, e]));
