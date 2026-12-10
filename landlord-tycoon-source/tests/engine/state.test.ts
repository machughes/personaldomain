import { describe, expect, it } from 'vitest';
import { acceptApplicant, startGame } from '../../src/engine/actions';
import { canAfford } from '../../src/engine/applicants';
import { mortgagePayment } from '../../src/engine/finance';
import { startTerms, unitRent } from '../../src/engine/properties';
import { seedToState } from '../../src/engine/rng';
import { SAVE_VERSION, createNewGame } from '../../src/engine/state';
import { data, fillUnits } from './fixtures';

const { start } = data.balance;

describe('createNewGame (move-in day)', () => {
  it('is deterministic for a seed and start', () => {
    expect(createNewGame(data, { seed: 2027, startId: 'eastgate' })).toEqual(createNewGame(data, { seed: 2027, startId: 'eastgate' }));
  });

  it('takes starting values from balance.json', () => {
    const s = createNewGame(data, { seed: 1, startId: 'eastgate' });
    expect(s.version).toBe(SAVE_VERSION);
    expect(s.turn).toBe(0);
    expect(s.phase).toBe('setup');
    expect(s.date).toEqual({ year: start.year, season: start.season });
    expect(s.market).toEqual([]);
    expect(s.tenants).toEqual({});
    expect(s.player.cash).toBe(start.cash);
    expect(s.player.creditScore).toBe(start.creditScore);
    expect(s.player.reputation).toBe(start.reputation);
    expect(s.player.name).toBe(start.playerName);
    expect(s.player.unlockedTiers).toEqual([1]);
  });

  it('uses a given player name, and falls back to the default for a blank one', () => {
    expect(createNewGame(data, { seed: 1, startId: 'eastgate', playerName: 'Pat' }).player.name).toBe('Pat');
    expect(createNewGame(data, { seed: 1, startId: 'eastgate', playerName: '   ' }).player.name).toBe(start.playerName);
  });

  it('throws for an unknown start option', () => {
    expect(() => createNewGame(data, { seed: 1, startId: 'castle' })).toThrow();
  });

  for (const option of data.balance.startOptions) {
    it(`builds the ${option.id} start: empty units, market rent, ${data.balance.applicants.perUnit} applicants each, and a mortgage`, () => {
      const s = createNewGame(data, { seed: 3, startId: option.id });
      const { type, hood, price, loan } = startTerms(data, option.id);
      expect(s.properties).toHaveLength(1);
      const p = s.properties[0]!;
      expect(p).toMatchObject({ typeId: type.id, location: hood.id, currentValue: price, purchasePrice: price });
      expect(p.units.map((u) => u.bedrooms)).toEqual(option.unitBedrooms);
      for (const u of p.units) {
        expect(u.tenantId).toBeNull();
        expect(u.rentLevel).toBe(data.balance.defaultRentLevel);
        expect(u.rent).toBe(unitRent(type, hood, u.bedrooms));
        expect(s.applicants.filter((a) => a.unitId === u.id)).toHaveLength(data.balance.applicants.perUnit);
      }
      const mortgage = s.player.loans[0]!;
      expect(mortgage).toMatchObject({ propertyId: p.id, principal: loan, balance: loan });
      expect(loan).toBeCloseTo(price * (1 - option.downPaymentFraction), 0);
      expect(mortgage.termTurns).toBe(start.mortgageTermYears * data.seasons.length);
      expect(mortgage.paymentPerTurn).toBe(mortgagePayment(loan, mortgage.ratePerTurn, mortgage.termTurns));
    });
  }

  it('each start makes money each season at market rent, and covers the yearly tax', () => {
    for (const option of data.balance.startOptions) {
      const s = fillUnits(createNewGame(data, { seed: 1, startId: option.id }));
      const p = s.properties[0]!;
      const rent = p.units.reduce((sum, u) => sum + u.rent, 0);
      const maintenance = data.properties.find((t) => t.id === p.typeId)!.maintenancePerUnit * p.units.length;
      const net = rent - s.player.loans[0]!.paymentPerTurn - maintenance;
      const tax = p.currentValue * data.balance.economy.propertyTaxRateAnnual;
      expect(net * data.seasons.length).toBeGreaterThan(tax);
    }
  });

  it('startGame refuses until every unit has a tenant, then starts', () => {
    const s = createNewGame(data, { seed: 5, startId: 'eastgate' });
    expect(startGame(s)).toEqual({ ok: false, error: 'unitsEmpty' });
    const unit = s.properties[0]!.units[0]!;
    const first = s.applicants.find((a) => a.unitId === unit.id && canAfford(unit.rent, a.tenant, data))!;
    const one = acceptApplicant(s, data, first.id);
    if (!one.ok) throw new Error(one.error);
    expect(startGame(one.state)).toEqual({ ok: false, error: 'unitsEmpty' });
    const all = startGame(fillUnits(s));
    expect(all.ok && all.state.phase).toBe('playing');
    if (all.ok) expect(startGame(all.state)).toEqual({ ok: false, error: 'alreadyStarted' });
  });

  it('tenants chosen on move-in day pay from the first season, on a one-year lease', () => {
    const s = fillUnits(createNewGame(data, { seed: 5, startId: 'eastgate' }));
    for (const u of s.properties[0]!.units) {
      expect(s.tenants[u.tenantId!]!.moveInTurn).toBe(0);
      expect(u.leaseEndsTurn).toBe(data.balance.lease.defaultTurns);
    }
    expect(s.applicants).toEqual([]);
  });

  it('records the seed and advances the RNG past the rolls it used', () => {
    const s = createNewGame(data, { seed: 77, startId: 'eastgate' });
    expect(s.seed).toBe(77);
    expect(s.rngState).not.toBe(seedToState(77));
  });

  it('survives a JSON round trip unchanged (saves are plain JSON)', () => {
    const s = fillUnits(createNewGame(data, { seed: 9, startId: 'college_flats' }));
    expect(JSON.parse(JSON.stringify(s))).toEqual(s);
  });
});
