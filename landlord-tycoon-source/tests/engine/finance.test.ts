import { describe, expect, it } from 'vitest';
import { ratePerTurn, turnsPerYear } from '../../src/engine/calendar';
import {
  loanStep,
  maintenanceLines,
  makeMortgage,
  mortgagePayment,
  netWorth,
  payLoans,
  percentPaid,
  projectPayoff,
  propertyTax,
  rentLines,
  roundMoney,
  taxLines,
  totalPropertyTax,
} from '../../src/engine/finance';
import { createNewGame } from '../../src/engine/state';
import type { Loan } from '../../src/engine/types';
import { data } from './fixtures';

function loan(overrides: Partial<Loan> = {}): Loan {
  return { ...makeMortgage('l', 'p1', 217600, 30, data), ...overrides };
}

describe('mortgage math', () => {
  it('matches known amortized payments, rounded up to the cent', () => {
    // Exact values: 1375.3800…, 599.5505…
    expect(mortgagePayment(217600, 0.065 / 12, 360)).toBe(1375.39);
    expect(mortgagePayment(100000, 0.06 / 12, 360)).toBe(599.56);
    expect(mortgagePayment(1000, 0, 4)).toBe(250);
  });

  it('makes a mortgage paid once a season for its term', () => {
    const l = loan();
    expect(turnsPerYear(data)).toBe(4);
    expect(l.termTurns).toBe(120);
    expect(l.ratePerTurn).toBeCloseTo(data.balance.economy.mortgageInterestRateAnnual / 4, 10);
    expect(l.paymentPerTurn).toBe(mortgagePayment(217600, ratePerTurn(0.065, data), 120));
    expect(l.balance).toBe(l.principal);
    expect(l.milestoneReached).toBe(0);
  });

  it('splits a payment into interest and principal', () => {
    const l = loan();
    const { interest, principal } = loanStep(l);
    expect(interest).toBeCloseTo(217600 * (0.065 / 4), 2);
    expect(principal).toBeCloseTo(l.paymentPerTurn - interest, 2);
  });

  it('never pays more principal than is owed', () => {
    expect(loanStep(loan({ balance: 50 })).principal).toBe(50);
    expect(loanStep(loan({ balance: 0 }))).toEqual({ interest: 0, principal: 0 });
  });

  it('pays off in exactly the term at the scheduled payment', () => {
    const p = projectPayoff(loan());
    expect(p.turns).toBe(120);
    expect(p.interest).toBeGreaterThan(250000);
    expect(p.interest).toBeLessThan(290000);
  });

  it('extra payments shorten the loan and save interest', () => {
    const base = projectPayoff(loan());
    const extra = projectPayoff(loan(), 10000);
    expect(extra.turns).toBeLessThan(base.turns);
    expect(extra.interest).toBeLessThan(base.interest);
  });

  it('percentPaid goes from 0 to 100', () => {
    expect(percentPaid(loan())).toBe(0);
    expect(percentPaid(loan({ balance: 54400 }))).toBeCloseTo(75, 5);
    expect(percentPaid(loan({ balance: 0 }))).toBe(100);
  });
});

describe('money lines', () => {
  const state = createNewGame(data, { seed: 3 });
  const property = state.properties[0]!;
  const type = data.properties.find((t) => t.id === property.typeId)!;

  it('collects full rent from every occupied unit', () => {
    const lines = rentLines(state, data);
    expect(lines).toHaveLength(2);
    expect(lines.map((l) => l.amount)).toEqual(property.units.map((u) => u.rent));
    expect(lines[0]!.label).toContain(property.units[0]!.label);
  });

  it('charges maintenance per unit every season, from data', () => {
    const lines = maintenanceLines(state, data);
    expect(lines).toHaveLength(1);
    expect(lines[0]!.kind).toBe('maintenance');
    expect(lines[0]!.amount).toBe(-type.maintenancePerUnit * property.units.length);
    expect(lines[0]!.label).toContain(property.name);
  });

  it('the yearly property tax is the annual rate on current value', () => {
    const expected = roundMoney(property.currentValue * data.balance.economy.propertyTaxRateAnnual);
    expect(propertyTax(property, data)).toBe(expected);
    expect(totalPropertyTax(state, data)).toBe(expected);
    const lines = taxLines(state, data);
    expect(lines).toEqual([{ kind: 'propertyTax', label: expect.stringContaining(property.name), amount: -expected }]);
  });

  it('pays loans down and reports interest and principal separately', () => {
    const { lines, loans } = payLoans(state, data);
    const before = state.player.loans[0]!;
    const principalLine = lines.find((l) => l.kind === 'mortgagePrincipal')!;
    const interestLine = lines.find((l) => l.kind === 'mortgageInterest')!;
    expect(roundMoney(-(principalLine.amount + interestLine.amount))).toBe(before.paymentPerTurn);
    expect(interestLine.label).toContain(property.name);
    expect(loans[0]!.balance).toBe(roundMoney(before.balance + principalLine.amount));
    expect(state.player.loans[0]!.balance).toBe(before.balance); // input not mutated
  });

  it('net worth is cash plus property minus debt', () => {
    const expected = state.player.cash + property.currentValue - state.player.loans[0]!.balance;
    expect(netWorth(state)).toBeCloseTo(expected, 2);
  });
});
