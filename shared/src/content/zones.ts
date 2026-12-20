import type { ZoneDef } from './schema';

/**
 * Zone roster. VALIDATED rules: 5 poor zones, exactly 1 rich zone, exactly 1
 * government zone (+ the secret prison zone, which is not an official zone).
 * Names/identities below are PROVISIONAL working names awaiting owner approval.
 */
export const ZONES: ZoneDef[] = [
  {
    id: 'gridlock',
    name: 'Gridlock',
    kind: 'poor',
    identity: 'Dense, surveilled, wet-asphalt city. Tram lines, screens everywhere, crowded housing blocks.',
    provisional: true,
    palette: ['#1b2a3a', '#ffb066', '#ff3d7f'],
    media: 'Gridlock One',
  },
  {
    id: 'dustfields',
    name: 'Dustfields',
    kind: 'poor',
    identity: 'Agricultural plains, dust, grain silos, quota boards, long empty roads.',
    provisional: true,
    palette: ['#c9a36b', '#ffd9a0', '#7a5a2b'],
    media: 'The Harvest Voice',
  },
  {
    id: 'ironrow',
    name: 'Ironrow',
    kind: 'poor',
    identity: 'Heavy industry: smokestacks, foundries, shift sirens, soot-stained brick.',
    provisional: true,
    palette: ['#2a2220', '#ff7a2f', '#9b2c1f'],
    media: 'Ironrow Shift Bulletin',
  },
  {
    id: 'deepcut',
    name: 'Deepcut',
    kind: 'poor',
    identity: 'Isolated mining basin: pit lifts, company housing, grey rock, thin air.',
    provisional: true,
    palette: ['#3a3f46', '#cfd8e0', '#e6b422'],
    media: 'Deepcut Company Radio',
  },
  {
    id: 'crossway',
    name: 'Crossway',
    kind: 'poor',
    identity: 'Logistics hub: warehouses, truck depots, rail yards, endless containers.',
    provisional: true,
    palette: ['#24343a', '#ffe08a', '#2fb7a6'],
    media: 'Crossway Dispatch',
  },
  {
    id: 'halcyon',
    name: 'Halcyon',
    kind: 'rich',
    identity: 'The only privileged zone: clean glass, gardens, private clinics, silent transit.',
    provisional: true,
    palette: ['#bfe3ff', '#fff6e0', '#3ec28f'],
    media: 'Halcyon Living',
  },
  {
    id: 'meridian',
    name: 'Meridian',
    kind: 'government',
    identity: 'Monumental, cold, orderly: ministries, security command, vast empty plazas.',
    provisional: true,
    palette: ['#cfd3d8', '#ffffff', '#1d3557'],
    media: 'National Broadcast Service',
  },
];

/** Not an official zone: absent from maps, unknown to the public. */
export const SECRET_ZONE: ZoneDef = {
  id: 'blacksite',
  name: '(unnamed)',
  kind: 'secret',
  identity: 'Isolated, inquietant, unique visual identity. Details deliberately undefined.',
  provisional: true,
  palette: ['#0b0d10', '#8fa3ad', '#b3202a'],
  media: '(none)',
};

/** Guard rail used by tests: protects the validated roster rules. */
export function validateZones(zones: ZoneDef[] = ZONES): string[] {
  const errors: string[] = [];
  const count = (k: ZoneDef['kind']) => zones.filter((z) => z.kind === k).length;
  if (count('poor') !== 5) errors.push(`expected 5 poor zones, got ${count('poor')} (owner approval needed to change)`);
  if (count('rich') !== 1) errors.push(`expected exactly 1 rich zone, got ${count('rich')}`);
  if (count('government') !== 1) errors.push(`expected exactly 1 government zone, got ${count('government')}`);
  if (zones.some((z) => z.kind === 'secret')) errors.push('the secret zone must not be in the official zone list');
  return errors;
}
