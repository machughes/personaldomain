import { describe, expect, it } from 'vitest';
import { rawData } from '../../src/engine/rawData';
import { SAVE_VERSION, createNewGame } from '../../src/engine/state';
import { loadGameData } from '../../src/engine/validate';
import { seedToState } from '../../src/engine/rng';

const loaded = loadGameData(rawData);
if (!loaded.ok) throw new Error(`Shipped data invalid:\n${loaded.errors.join('\n')}`);
const data = loaded.data;

describe('createNewGame', () => {
  it('is deterministic for a seed', () => {
    expect(createNewGame(data, { seed: 2027 })).toEqual(createNewGame(data, { seed: 2027 }));
  });

  it('takes starting values from balance.json', () => {
    const s = createNewGame(data, { seed: 1 });
    const { start } = data.balance;
    expect(s.version).toBe(SAVE_VERSION);
    expect(s.month).toBe(0);
    expect(s.date).toEqual({ year: start.year, month: start.month });
    expect(s.player.cash).toBe(start.cash);
    expect(s.player.creditScore).toBe(start.creditScore);
    expect(s.player.reputation).toBe(start.reputation);
    expect(s.player.name).toBe(start.playerName);
    expect(s.player.unlockedTiers).toEqual([1]);
  });

  it('uses a given player name', () => {
    expect(createNewGame(data, { seed: 1, playerName: 'Pat' }).player.name).toBe('Pat');
  });

  it('starts with one vacant duplex in the starting neighborhood', () => {
    const s = createNewGame(data, { seed: 1 });
    expect(s.properties).toHaveLength(1);
    const p = s.properties[0]!;
    expect(p.typeId).toBe(data.balance.start.propertyTypeId);
    expect(p.location).toBe(data.balance.start.neighborhoodId);
    expect(p.units).toHaveLength(2);
    expect(p.units.map((u) => u.label)).toEqual(['Unit A', 'Unit B']);
    for (const u of p.units) {
      expect(u.tenantId).toBeNull();
      expect(u.rent).toBeGreaterThan(0);
      expect(u.condition).toBe(data.balance.start.propertyCondition);
    }
    expect(s.tenants).toEqual({});
  });

  it('records the seed and advances the RNG past the rolls it used', () => {
    const s = createNewGame(data, { seed: 77 });
    expect(s.seed).toBe(77);
    expect(s.rngState).not.toBe(seedToState(77));
  });

  it('survives a JSON round trip unchanged (saves are plain JSON)', () => {
    const s = createNewGame(data, { seed: 9 });
    expect(JSON.parse(JSON.stringify(s))).toEqual(s);
  });
});
