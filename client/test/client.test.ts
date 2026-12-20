import { newGameState } from '@laststop/shared';
import { beforeEach, describe, expect, it } from 'vitest';
import { SaveManager } from '../src/core/SaveManager';
import { t } from '../src/i18n';
import { facadeTexture, noiseTexture, posterTexture, PublicScreen } from '../src/world/textures';

describe('procedural textures (headless)', () => {
  it('generate without throwing', () => {
    expect(noiseTexture('#6b5a86', 0.2, 1)).toBeTruthy();
    expect(facadeTexture({ base: '#e07a6b', trim: '#3a2d4a', cols: 4, rows: 5, lit: 0.4, seed: 3 })).toBeTruthy();
    for (const k of ['obey', 'zones', 'report', 'ration', 'lost'] as const) expect(posterTexture(k)).toBeTruthy();
  });

  it('public screens switch to the alert bulletin', () => {
    const s = new PublicScreen(4, 2, 'Gridlock One');
    s.setMode('alert');
    s.update(1);
    expect(s.mode).toBe('alert');
  });
});

describe('i18n', () => {
  it('interpolates parameters', () => {
    expect(t('save.slot', { n: 3 })).toBe('Slot 3');
  });
});

describe('SaveManager (offline / local)', () => {
  beforeEach(() => localStorage.clear());

  it('stores and restores the whole world state', async () => {
    const sm = new SaveManager();
    const state = newGameState(9);
    state.flags['tomas_helped'] = true;
    state.inventory['cap'] = 1;
    state.relations['tomas'] = 18;
    const where = await sm.save(2, state, { x: 1, z: 2, yaw: 0.5, sceneFlags: { sister: 'done' } }, { label: 'T', playtimeSec: 5, zone: 'gridlock' });
    expect(where).toBe('local');
    const loaded = await sm.load(2);
    expect(loaded?.state).toEqual(state);
    expect(loaded?.player.sceneFlags['sister']).toBe('done');
    expect((await sm.list()).map((x) => x.slot)).toEqual([2]);
    expect(await sm.load(4)).toBeNull();
  });
});
