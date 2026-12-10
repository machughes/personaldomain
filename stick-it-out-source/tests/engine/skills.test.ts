import { describe, expect, it } from 'vitest';
import { addXp, levelProgress, totalXpFor, xpToNext } from '../../src/engine/skills';
import { data } from './fixtures';

const base = { strength: 1, smarts: 1, charm: 1 };
const none = { strength: 0, smarts: 0, charm: 0 };

describe('skill levels', () => {
  it('needs more XP for every level', () => {
    expect(xpToNext(data, 1)).toBe(data.balance.skills.xpBase);
    for (let l = 1; l < 30; l++) expect(xpToNext(data, l + 1)).toBeGreaterThan(xpToNext(data, l));
    expect(totalXpFor(data, 1)).toBe(0);
    expect(totalXpFor(data, 3)).toBe(xpToNext(data, 1) + xpToNext(data, 2));
  });

  it('turns XP into levels only once the bar is full', () => {
    const half = addXp(data, base, none, 'smarts', 10);
    expect(half.stats.smarts).toBe(1);
    expect(half.newLevel).toBeNull();
    expect(levelProgress(data, 1, half.xp.smarts)).toBe(0.5);
    const full = addXp(data, half.stats, half.xp, 'smarts', 10);
    expect(full.stats.smarts).toBe(2);
    expect(full.xp.smarts).toBe(0);
    expect(full.newLevel).toBe(2);
  });

  it('can jump several levels from a big XP gain, keeping the leftover', () => {
    const big = totalXpFor(data, 4) + 3;
    const r = addXp(data, base, none, 'charm', big);
    expect(r.stats.charm).toBe(4);
    expect(r.xp.charm).toBe(3);
  });

  it('never drops a level from negative XP', () => {
    const r = addXp(data, { ...base, strength: 5 }, { ...none, strength: 4 }, 'strength', -50);
    expect(r.stats.strength).toBe(5);
    expect(r.xp.strength).toBe(0);
  });

  it('only touches the stat being trained', () => {
    const r = addXp(data, base, none, 'strength', 30);
    expect(r.stats.smarts).toBe(1);
    expect(r.xp.charm).toBe(0);
  });
});
