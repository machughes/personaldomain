import { describe, expect, it } from 'vitest';
import { acceptApplicant, evictTenant, setRentLevel } from '../../src/engine/actions';
import { canAfford, rentAtLevel, rentShare } from '../../src/engine/applicants';
import { collectRent, payChance } from '../../src/engine/rentRoll';
import { Rng, seedToState } from '../../src/engine/rng';
import { createNewGame } from '../../src/engine/state';
import { endTurn } from '../../src/engine/turn';
import type { GameState, Tenant } from '../../src/engine/types';
import { data, reliableTenants, startedGame } from './fixtures';

const setup = (seed = 1, startId = 'eastgate') => createNewGame(data, { seed, startId });

/** Sets a tenant's numbers directly, for rent-roll tests. */
function withTenant(state: GameState, change: Partial<Tenant>, traits: Record<string, number> = {}): GameState {
  const id = state.properties[0]!.units[0]!.tenantId!;
  const t = state.tenants[id]!;
  return { ...state, tenants: { ...state.tenants, [id]: { ...t, ...change, traits: { ...t.traits, ...traits } } } };
}

describe('applicants', () => {
  it('come from data: ages in the archetype range, jobs and quirks from its lists, a history line from applicants.json', () => {
    for (let seed = 0; seed < 30; seed++) {
      for (const a of setup(seed, 'college_flats').applicants) {
        const archetype = data.archetypes.find((x) => x.id === a.tenant.archetypeId)!;
        expect(a.tenant.age).toBeGreaterThanOrEqual(archetype.age.min);
        expect(a.tenant.age).toBeLessThanOrEqual(archetype.age.max);
        expect(archetype.jobs).toContain(a.tenant.job);
        expect(archetype.quirks).toContain(a.tenant.quirk);
        expect(['woman', 'man', 'nonbinary']).toContain(a.tenant.gender);
        expect(data.applicants.historyBands.flatMap((b) => b.lines)).toContain(a.history);
      }
    }
  });

  it('always include someone who can afford the unit at its starting rent', () => {
    for (const option of data.balance.startOptions) {
      for (let seed = 0; seed < 100; seed++) {
        const s = setup(seed, option.id);
        for (const u of s.properties[0]!.units) {
          expect(s.applicants.some((a) => a.unitId === u.id && canAfford(u.rent, a.tenant, data))).toBe(true);
        }
      }
    }
  });

  it('history lines are honest most of the time', () => {
    let honest = 0;
    let total = 0;
    for (let seed = 0; seed < 200; seed++) {
      for (const a of setup(seed).applicants) {
        const band = data.applicants.historyBands.find((b) => (a.tenant.traits.reliability ?? 0) >= b.minReliability)!;
        if (band.lines.includes(a.history)) honest++;
        total++;
      }
    }
    expect(honest / total).toBeGreaterThan(0.7);
    expect(honest / total).toBeLessThan(0.95);
  });
});

describe('setRentLevel', () => {
  it('changes an empty unit\'s rent, which changes who can afford it', () => {
    const s = setup(2);
    const unit = s.properties[0]!.units[0]!;
    const high = setRentLevel(s, data, unit.id, 'high');
    if (!high.ok) throw new Error(high.error);
    const highUnit = high.state.properties[0]!.units[0]!;
    expect(highUnit.rent).toBe(rentAtLevel(s.properties[0]!, unit, 'high', data));
    expect(highUnit.rent).toBeGreaterThan(unit.rent);
    expect(high.state.applicants).toEqual(s.applicants); // same people, new numbers
    const a = s.applicants.find((x) => x.unitId === unit.id)!;
    expect(rentShare(highUnit.rent, a.tenant)).toBeGreaterThan(rentShare(unit.rent, a.tenant));
  });

  it('refuses occupied units and unknown levels', () => {
    const s = startedGame(2);
    const unit = s.properties[0]!.units[0]!;
    expect(setRentLevel(s, data, unit.id, 'low')).toEqual({ ok: false, error: 'unitOccupied' });
    expect(setRentLevel(setup(2), data, unit.id, 'gold')).toEqual({ ok: false, error: 'unknownRentLevel' });
    expect(setRentLevel(s, data, 'nope', 'low')).toEqual({ ok: false, error: 'unknownUnit' });
  });

  it('acceptApplicant refuses someone who can\'t afford the rent', () => {
    const s = setup(2);
    const a = s.applicants[0]!;
    const poor = { ...s, applicants: s.applicants.map((x) => (x.id === a.id ? { ...x, tenant: { ...x.tenant, income: 1 } } : x)) };
    expect(acceptApplicant(poor, data, a.id)).toEqual({ ok: false, error: 'cantAfford' });
    expect(acceptApplicant(s, data, 'nobody')).toEqual({ ok: false, error: 'unknownApplicant' });
  });
});

describe('rent roll', () => {
  const base = startedGame(1);
  const tenant = base.tenants[base.properties[0]!.units[0]!.tenantId!]!;

  it('a reliable tenant with comfortable rent almost always pays; a shaky one with heavy rent often misses', () => {
    const steady = { ...tenant, income: 30000, traits: { ...tenant.traits, reliability: 95 } };
    const shaky = { ...tenant, income: 7000, traits: { ...tenant.traits, reliability: 35 } };
    expect(payChance(steady, 3500, data)).toBeGreaterThan(0.95);
    expect(payChance(shaky, 3500, data)).toBeLessThan(0.6);
    expect(payChance(shaky, 3500, data, true)).toBeLessThan(payChance(shaky, 3500, data));
  });

  it('gender and age never change the result', () => {
    const a = withTenant(base, { gender: 'woman', age: 23 });
    const b = withTenant(base, { gender: 'man', age: 67 });
    const c = withTenant(base, { gender: 'nonbinary', age: 41 });
    const roll = (s: GameState) => {
      const r = collectRent(s, data, new Rng(seedToState(9)));
      return { lines: r.lines.map((l) => l.amount), missed: r.missed, owed: Object.values(r.tenants).map((t) => t.owed) };
    };
    expect(roll(a)).toEqual(roll(b));
    expect(roll(a)).toEqual(roll(c));
  });

  it('a missed season adds to what they owe; paying later can clear it with a back-rent line', () => {
    const broke = withTenant(base, { income: 1 }, { reliability: 0, incomeStability: 0 });
    const missed = endTurn(broke, data);
    const t = missed.state.tenants[tenant.id]!;
    const rent = base.properties[0]!.units[0]!.rent;
    expect(t.owed).toBe(rent);
    expect(t.turnsLate).toBe(1);
    expect(missed.report.missedRent).toBeGreaterThanOrEqual(1);
    expect(missed.report.lines.some((l) => l.kind === 'rent' && l.label.includes(tenant.name))).toBe(false);
    expect(data.reports.headlines.missedRent.concat(data.reports.headlines.taxDay)).toContain(missed.report.headline);

    const recovered = withTenant(missed.state, { income: 1e6 }, { reliability: 100, incomeStability: 100 });
    let s = recovered;
    let back = 0;
    for (let i = 0; i < 20 && back === 0; i++) {
      const r = endTurn(s, data);
      back = r.report.lines.find((l) => l.kind === 'backRent' && l.label.includes(tenant.name))?.amount ?? 0;
      s = r.state;
    }
    expect(back).toBe(rent);
    expect(s.tenants[tenant.id]!.owed).toBe(0);
    expect(s.tenants[tenant.id]!.turnsLate).toBe(0);
  });

  it('endTurn refuses to run on move-in day', () => {
    expect(() => endTurn(setup(1), data)).toThrow();
  });
});

describe('evictTenant', () => {
  const owing = () => {
    const s = startedGame(3);
    return endTurn(withTenant(s, { income: 1 }, { reliability: 0, incomeStability: 0 }), data).state;
  };

  it('charges the legal fee, costs reputation and the unpaid rent, and opens the unit to applicants', () => {
    const s = owing();
    const unit = s.properties[0]!.units[0]!;
    const tenantId = unit.tenantId!;
    const r = evictTenant(s, data, tenantId);
    if (!r.ok) throw new Error(r.error);
    const next = r.state;
    expect(next.player.cash).toBeCloseTo(s.player.cash - data.balance.eviction.legalFee, 2);
    expect(next.player.reputation).toBe(s.player.reputation - data.balance.eviction.reputationLoss);
    expect(next.tenants[tenantId]).toBeUndefined();
    expect(next.properties[0]!.units[0]!.tenantId).toBeNull();
    expect(next.applicants.filter((a) => a.unitId === unit.id)).toHaveLength(data.balance.applicants.perUnit);
    expect(next.stats.evictions).toBe(1);
  });

  it('the next tenant moves in next season, so the unit earns nothing for one season', () => {
    const s = reliableTenants(owing());
    const unit = s.properties[0]!.units[0]!;
    const evicted = evictTenant(s, data, unit.tenantId!);
    if (!evicted.ok) throw new Error(evicted.error);
    const pick = evicted.state.applicants.find((a) => a.unitId === unit.id && canAfford(unit.rent, a.tenant, data))!;
    const accepted = acceptApplicant(evicted.state, data, pick.id);
    if (!accepted.ok) throw new Error(accepted.error);
    const newId = accepted.state.properties[0]!.units[0]!.tenantId!;
    const newcomer = accepted.state.tenants[newId]!;
    expect(newcomer.moveInTurn).toBe(s.turn + 1);

    const sure = reliableTenants(accepted.state);
    const first = endTurn(sure, data);
    expect(first.report.lines.some((l) => l.kind === 'rent' && l.label.includes(newcomer.name))).toBe(false);
    const second = endTurn(first.state, data);
    expect(second.report.lines.some((l) => l.kind === 'rent' && l.label.includes(newcomer.name))).toBe(true);
  });

  it('only tenants who owe can be evicted', () => {
    const s = startedGame(3);
    const id = s.properties[0]!.units[0]!.tenantId!;
    expect(evictTenant(s, data, id)).toEqual({ ok: false, error: 'notBehind' });
    expect(evictTenant(s, data, 'nobody')).toEqual({ ok: false, error: 'unknownTenant' });
  });

  it('empty units get a fresh set of applicants each season, and the preview says the unit is empty', () => {
    const s = owing();
    const unit = s.properties[0]!.units[0]!;
    const evicted = evictTenant(s, data, unit.tenantId!);
    if (!evicted.ok) throw new Error(evicted.error);
    const before = evicted.state.applicants.filter((a) => a.unitId === unit.id).map((a) => a.id);
    const after = endTurn(evicted.state, data);
    const fresh = after.state.applicants.filter((a) => a.unitId === unit.id).map((a) => a.id);
    expect(fresh).toHaveLength(data.balance.applicants.perUnit);
    expect(fresh.some((id) => before.includes(id))).toBe(false);
    expect(after.report.teaser.some((t) => t.includes(`${unit.label} at`) && t.includes('empty'))).toBe(true);
  });
});
