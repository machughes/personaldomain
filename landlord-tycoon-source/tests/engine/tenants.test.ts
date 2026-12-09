import { describe, expect, it } from 'vitest';
import { Rng, seedToState } from '../../src/engine/rng';
import { generateTenant, initials, pickArchetype } from '../../src/engine/tenants';
import { data } from './fixtures';

describe('generateTenant', () => {
  it('rolls traits and income within the archetype ranges, for every archetype', () => {
    const rng = new Rng(seedToState(1));
    for (const archetype of data.archetypes) {
      for (let i = 0; i < 100; i++) {
        const t = generateTenant(rng, data, { id: 't', archetypeId: archetype.id, moveInTurn: 0 });
        for (const trait of data.traits) {
          const range = archetype.traits[trait.id]!;
          expect(t.traits[trait.id]).toBeGreaterThanOrEqual(range.min);
          expect(t.traits[trait.id]).toBeLessThanOrEqual(range.max);
        }
        expect(t.income).toBeGreaterThanOrEqual(archetype.income.min);
        expect(t.income).toBeLessThanOrEqual(archetype.income.max);
        expect(t.mood).toBe(data.balance.tenants.startingMood);
        expect(t.age).toBeGreaterThanOrEqual(archetype.age.min);
        expect(t.age).toBeLessThanOrEqual(archetype.age.max);
        expect(archetype.jobs).toContain(t.job);
        expect(data.names.first.find((f) => t.name.startsWith(`${f.name} `))?.gender).toBe(t.gender);
        expect(t.owed).toBe(0);
        expect(t.revealedTraits).toEqual([]);
      }
    }
  });

  it('is deterministic for an RNG state', () => {
    const spec = { id: 't1', archetypeId: 'quiet_professional', moveInTurn: 0 };
    const a = generateTenant(new Rng(seedToState(9)), data, spec);
    const b = generateTenant(new Rng(seedToState(9)), data, spec);
    expect(a).toEqual(b);
  });

  it('avoids last names already in use, until the pool runs out', () => {
    const spec = { id: 't', archetypeId: 'ghost', moveInTurn: 0 };
    const first = generateTenant(new Rng(seedToState(4)), data, spec);
    const second = generateTenant(new Rng(seedToState(4)), data, { ...spec, usedNames: [first.name] });
    expect(second.name.split(' ').at(-1)).not.toBe(first.name.split(' ').at(-1));
    const everyone = data.names.last.map((l) => `X ${l}`);
    expect(() => generateTenant(new Rng(1), data, { ...spec, usedNames: everyone })).not.toThrow();
  });

  it('throws for an unknown archetype', () => {
    expect(() => generateTenant(new Rng(1), data, { id: 't', archetypeId: 'nope', moveInTurn: 0 })).toThrow();
  });
});

describe('pickArchetype', () => {
  it('only picks archetypes allowed in the tier, deterministically', () => {
    const allowed = data.archetypes.filter((a) => a.tiers.includes(2)).map((a) => a.id);
    const rng = new Rng(seedToState(3));
    for (let i = 0; i < 100; i++) expect(allowed).toContain(pickArchetype(rng, data, 2, 'eastgate'));
    expect(pickArchetype(new Rng(seedToState(5)), data, 2, 'eastgate')).toBe(pickArchetype(new Rng(seedToState(5)), data, 2, 'eastgate'));
  });
});

describe('initials', () => {
  it('takes the first letter of the first two words', () => {
    expect(initials('Priya Okafor')).toBe('PO');
    expect(initials('tomás  de la cruz')).toBe('TD');
    expect(initials('Gus')).toBe('G');
  });
});
