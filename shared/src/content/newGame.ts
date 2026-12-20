import { createWorldState } from '../engine/state';
import type { WorldState } from '../engine/types';

/** Initial state for a new run. Seed makes randomised choices reproducible. */
export function newGameState(seed?: number): WorldState {
  const s = createWorldState(seed);
  s.money = 35;
  s.inventory['id_card'] = 1;
  s.relations['mira'] = 60;
  s.relations['tomas'] = 10;
  s.relations['kip'] = 0;
  s.characters['mira'] = { status: 'alive', met: true, zoneId: 'gridlock', memory: {} };
  s.characters['eli'] = { status: 'alive', met: true, zoneId: 'gridlock', memory: {} };
  s.reputation['gridlock'] = 0;
  s.location = { zoneId: 'gridlock', sceneId: 'intro_street' };
  s.history.push({
    n: 0,
    at: 0,
    kind: 'start',
    who: ['eli', 'mira'],
    tags: ['start'],
    text: 'Another evening in Gridlock.',
  });
  return s;
}
