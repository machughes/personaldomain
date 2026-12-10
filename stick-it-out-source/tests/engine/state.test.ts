import { describe, expect, it } from 'vitest';
import { SAVE_VERSION } from '../../src/engine/types';
import { data, newGame } from './fixtures';

describe('createNewGame', () => {
  it('starts broke at 6am on Spring 1 with full energy', () => {
    const s = newGame();
    const start = data.balance.start;
    expect(s).toMatchObject({
      version: SAVE_VERSION,
      playerName: 'Tester',
      day: 0,
      minute: 6 * 60,
      x: data.town.start.x,
      y: data.town.start.y,
      cash: start.cash,
      stats: { strength: start.strength, smarts: start.smarts, charm: start.charm },
      energy: start.maxEnergy,
      health: start.maxHealth,
    });
  });

  it('seeds the RNG from the seed', () => {
    expect(newGame(1).rngState).toBe(newGame(1).rngState);
    expect(newGame(1).rngState).not.toBe(newGame(2).rngState);
  });

  it('is plain JSON, so it can be saved', () => {
    const s = newGame();
    expect(JSON.parse(JSON.stringify(s))).toEqual(s);
  });
});
