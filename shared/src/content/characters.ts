import type { CharacterDef } from './schema';

/** Character roster. Names are PROVISIONAL working names. */
export const CHARACTERS: CharacterDef[] = [
  {
    id: 'eli',
    name: 'Eli Marrow',
    role: 'Protagonist (never fully seen)',
    zoneId: 'gridlock',
    bio: '19. Raised his little sister after their parents died. Carries what his parents knew without understanding it yet.',
    traits: ['protective', 'tired', 'stubborn'],
  },
  {
    id: 'mira',
    name: 'Mira Marrow',
    role: "Protagonist's sister",
    zoneId: 'gridlock',
    bio: '16. Sharp, observant, quicker to act than her brother likes. Makes her own decisions, even in custody.',
    traits: ['clever', 'defiant', 'scared but hides it'],
  },
  {
    id: 'tomas',
    name: 'Old Tomas',
    role: 'Noodle cart vendor',
    zoneId: 'gridlock',
    bio: 'Has fed half the block for thirty years. Knew the Marrow parents. Wants to survive more than he wants to be brave.',
    traits: ['warm', 'cautious', 'gossip'],
  },
  {
    id: 'kip',
    name: 'Kip',
    role: 'Courier kid / street informant',
    zoneId: 'gridlock',
    bio: 'Sells what he sees. Not always the truth. Remembers who paid and who insulted him.',
    traits: ['quick', 'mercenary', 'proud'],
  },
  {
    id: 'hale',
    name: 'Agent Hale',
    role: 'Security Bureau field agent',
    zoneId: 'meridian',
    bio: 'Polite, procedural, frightening because he never raises his voice.',
    traits: ['calm', 'bureaucratic', 'cruel by paperwork'],
  },
  {
    id: 'rusk',
    name: 'Agent Rusk',
    role: 'Junior Security Bureau agent',
    zoneId: 'meridian',
    bio: 'New to the job. Looks at the windows too much. Might not be as loyal as his uniform says.',
    traits: ['nervous', 'conflicted'],
  },
];

export const CHARACTER_BY_ID: Record<string, CharacterDef> = Object.fromEntries(CHARACTERS.map((c) => [c.id, c]));
