import { describe, expect, it } from 'vitest';
import { Rng, seedToState } from '../../src/engine/rng';

function sequence(seed: number, count: number): number[] {
  const rng = new Rng(seedToState(seed));
  return Array.from({ length: count }, () => rng.next());
}

describe('Rng determinism', () => {
  it('gives the same sequence for the same seed', () => {
    expect(sequence(42, 1000)).toEqual(sequence(42, 1000));
  });

  it('gives different sequences for different seeds, including neighbors and 0', () => {
    const seeds = [0, 1, 2, 42, 43, -1, 2 ** 31];
    const firsts = seeds.map((s) => sequence(s, 5).join(','));
    expect(new Set(firsts).size).toBe(seeds.length);
  });

  it('resumes identically from a saved state (no re-rolling by reloading)', () => {
    const a = new Rng(seedToState(7));
    for (let i = 0; i < 250; i++) a.next();
    const saved = a.getState();
    const roundTripped = JSON.parse(JSON.stringify({ rngState: saved })).rngState as number;

    const b = new Rng(roundTripped);
    const fromA = Array.from({ length: 100 }, () => a.int(1, 1000));
    const fromB = Array.from({ length: 100 }, () => b.int(1, 1000));
    expect(fromB).toEqual(fromA);
  });

  it('keeps its state a 32-bit unsigned integer', () => {
    const rng = new Rng(seedToState(99));
    for (let i = 0; i < 1000; i++) {
      rng.next();
      const s = rng.getState();
      expect(Number.isInteger(s) && s >= 0 && s <= 0xffffffff).toBe(true);
    }
  });

  it('matches a fixed snapshot, so the algorithm cannot change silently and break saves', () => {
    const rng = new Rng(seedToState(12345));
    expect([rng.int(0, 999), rng.int(0, 999), rng.int(0, 999), rng.int(0, 999)]).toMatchSnapshot();
  });
});

describe('Rng helpers', () => {
  it('next() stays in [0, 1) and is roughly uniform', () => {
    const rng = new Rng(seedToState(1));
    const buckets = new Array<number>(10).fill(0);
    const n = 20000;
    for (let i = 0; i < n; i++) {
      const v = rng.next();
      expect(v >= 0 && v < 1).toBe(true);
      buckets[Math.floor(v * 10)]! += 1;
    }
    for (const count of buckets) expect(Math.abs(count - n / 10)).toBeLessThan(n / 10 * 0.1);
  });

  it('int() stays within inclusive bounds and hits both ends', () => {
    const rng = new Rng(seedToState(3));
    const seen = new Set<number>();
    for (let i = 0; i < 2000; i++) {
      const v = rng.int(-2, 3);
      expect(v).toBeGreaterThanOrEqual(-2);
      expect(v).toBeLessThanOrEqual(3);
      seen.add(v);
    }
    expect([...seen].sort((a, b) => a - b)).toEqual([-2, -1, 0, 1, 2, 3]);
    expect(rng.int(5, 5)).toBe(5);
    expect(() => rng.int(3, 1)).toThrow(RangeError);
  });

  it('range() and chance() behave at the edges', () => {
    const rng = new Rng(seedToState(4));
    for (let i = 0; i < 500; i++) {
      const v = rng.range(10, 20);
      expect(v >= 10 && v < 20).toBe(true);
    }
    expect(Array.from({ length: 100 }, () => rng.chance(0)).some(Boolean)).toBe(false);
    expect(Array.from({ length: 100 }, () => rng.chance(1)).every(Boolean)).toBe(true);
  });

  it('pick() and shuffle() are deterministic and shuffle does not mutate', () => {
    const items = ['a', 'b', 'c', 'd', 'e', 'f'];
    const r1 = new Rng(seedToState(5));
    const r2 = new Rng(seedToState(5));
    expect(r1.pick(items)).toBe(r2.pick(items));
    const s1 = r1.shuffle(items);
    expect(s1).toEqual(r2.shuffle(items));
    expect([...s1].sort()).toEqual(items);
    expect(items).toEqual(['a', 'b', 'c', 'd', 'e', 'f']);
    expect(() => r1.pick([])).toThrow(RangeError);
  });

  it('weightedPick() respects weights and never picks zero weight', () => {
    const rng = new Rng(seedToState(6));
    const items = [
      { id: 'never', w: 0 },
      { id: 'rare', w: 1 },
      { id: 'common', w: 9 },
    ];
    const counts: Record<string, number> = { never: 0, rare: 0, common: 0 };
    for (let i = 0; i < 10000; i++) counts[rng.weightedPick(items, (x) => x.w).id]! += 1;
    expect(counts.never).toBe(0);
    expect(counts.common! / 10000).toBeGreaterThan(0.85);
    expect(counts.common! / 10000).toBeLessThan(0.95);
    expect(() => rng.weightedPick([{ w: 0 }], (x) => x.w)).toThrow(RangeError);
  });
});
