import { describe, expect, it } from 'vitest';
import { mortgagePayment } from '../../src/engine/finance';
import { seedToState } from '../../src/engine/rng';
import { SAVE_VERSION, createNewGame } from '../../src/engine/state';
import { data } from './fixtures';

const { start } = data.balance;

describe('createNewGame', () => {
  it('is deterministic for a seed', () => {
    expect(createNewGame(data, { seed: 2027 })).toEqual(createNewGame(data, { seed: 2027 }));
  });

  it('takes starting values from balance.json', () => {
    const s = createNewGame(data, { seed: 1 });
    expect(s.version).toBe(SAVE_VERSION);
    expect(s.turn).toBe(0);
    expect(s.date).toEqual({ year: start.year, season: start.season });
    expect(s.market).toEqual([]);
    expect(s.counters).toEqual({ property: 1, tenant: 2, loan: 1, listing: 0 });
    expect(s.player.cash).toBe(start.cash);
    expect(s.player.creditScore).toBe(start.creditScore);
    expect(s.player.reputation).toBe(start.reputation);
    expect(s.player.name).toBe(start.playerName);
    expect(s.player.unlockedTiers).toEqual([1]);
  });

  it('uses a given player name, and falls back to the default for a blank one', () => {
    expect(createNewGame(data, { seed: 1, playerName: 'Pat' }).player.name).toBe('Pat');
    expect(createNewGame(data, { seed: 1, playerName: '   ' }).player.name).toBe(start.playerName);
  });

  it('starts with the duplex bought at market value in the starting neighborhood', () => {
    const s = createNewGame(data, { seed: 1 });
    const type = data.properties.find((t) => t.id === start.propertyTypeId)!;
    const hood = data.neighborhoods.neighborhoods.find((n) => n.id === start.neighborhoodId)!;
    expect(s.properties).toHaveLength(1);
    const p = s.properties[0]!;
    expect(p.typeId).toBe(type.id);
    expect(p.location).toBe(hood.id);
    expect(p.currentValue).toBe(Math.round(type.basePrice * hood.valueMultiplier));
    expect(p.purchasePrice).toBe(p.currentValue);
    expect(p.units.map((u) => u.label)).toEqual(['Unit A', 'Unit B']);
    expect(p.units.map((u) => u.bedrooms)).toEqual(start.unitBedrooms);
    expect(p.units.map((u) => u.leaseEndsTurn)).toEqual(start.leaseTurns);
  });

  it('has one starting tenant per unit, from the starting archetypes', () => {
    const s = createNewGame(data, { seed: 1 });
    const units = s.properties[0]!.units;
    const tenants = units.map((u) => s.tenants[u.tenantId!]!);
    expect(tenants.map((t) => t.archetypeId)).toEqual(start.tenantArchetypeIds);
    for (let seed = 0; seed < 50; seed++) {
      const names = Object.values(createNewGame(data, { seed }).tenants).map((t) => t.name.split(' ').at(-1));
      expect(new Set(names).size).toBe(names.length); // neighbors don't share a last name
    }
    expect(Object.keys(s.tenants)).toHaveLength(units.length);
  });

  it('starting tenants are reliable', () => {
    for (let seed = 0; seed < 50; seed++) {
      const s = createNewGame(data, { seed });
      for (const t of Object.values(s.tenants)) expect(t.traits.reliability).toBeGreaterThanOrEqual(70);
    }
  });

  it('starts with a mortgage on the duplex', () => {
    const s = createNewGame(data, { seed: 1 });
    const p = s.properties[0]!;
    expect(s.player.loans).toHaveLength(1);
    const loan = s.player.loans[0]!;
    const principal = p.currentValue * (1 - start.mortgage.downPaymentFraction);
    expect(loan.propertyId).toBe(p.id);
    expect(loan.principal).toBeCloseTo(principal, 2);
    expect(loan.balance).toBe(loan.principal);
    expect(loan.termTurns).toBe(start.mortgage.termYears * data.seasons.length);
    expect(loan.paymentPerTurn).toBe(mortgagePayment(loan.principal, loan.ratePerTurn, loan.termTurns));
  });

  it('the starting duplex makes money each season, and still covers the yearly tax', () => {
    const s = createNewGame(data, { seed: 1 });
    const p = s.properties[0]!;
    const rent = p.units.reduce((sum, u) => sum + u.rent, 0);
    const maintenance = data.properties.find((t) => t.id === p.typeId)!.maintenancePerUnit * p.units.length;
    const net = rent - s.player.loans[0]!.paymentPerTurn - maintenance;
    expect(net).toBeGreaterThan(0);
    expect(net).toBeLessThan(rent * 0.4);
    const tax = p.currentValue * data.balance.economy.propertyTaxRateAnnual;
    expect(net * data.seasons.length).toBeGreaterThan(tax);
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
