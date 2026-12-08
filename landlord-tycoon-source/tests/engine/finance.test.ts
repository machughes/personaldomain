import { describe, expect, it } from 'vitest';
import {
  loanMonth,
  mortgagePayment,
  netWorth,
  payLoans,
  percentPaid,
  projectPayoff,
  propertyExpenseLines,
  rentLines,
  roundMoney,
} from '../../src/engine/finance';
import { createNewGame } from '../../src/engine/state';
import type { Loan } from '../../src/engine/types';
import { data } from './fixtures';

function loan(overrides: Partial<Loan> = {}): Loan {
  return {
    id: 'l',
    kind: 'mortgage',
    propertyId: null,
    principal: 217600,
    balance: 217600,
    annualRate: 0.065,
    termMonths: 360,
    monthlyPayment: mortgagePayment(217600, 0.065, 360),
    milestoneReached: 0,
    ...overrides,
  };
}

describe('mortgage math', () => {
  it('matches known amortized payments, rounded up to the cent', () => {
    // Exact values: 1375.3800…, 599.5505…
    expect(mortgagePayment(217600, 0.065, 360)).toBe(1375.39);
    expect(mortgagePayment(100000, 0.06, 360)).toBe(599.56);
    expect(mortgagePayment(1000, 0, 4)).toBe(250);
  });

  it('handles a zero rate', () => {
    expect(mortgagePayment(12000, 0, 12)).toBe(1000);
  });

  it('splits a payment into interest and principal', () => {
    const { interest, principal } = loanMonth(loan());
    expect(interest).toBeCloseTo(1178.67, 2);
    expect(principal).toBeCloseTo(1375.39 - 1178.67, 2);
  });

  it('never pays more principal than is owed', () => {
    expect(loanMonth(loan({ balance: 50 })).principal).toBe(50);
    expect(loanMonth(loan({ balance: 0 }))).toEqual({ interest: 0, principal: 0 });
  });

  it('pays off in exactly the term at the scheduled payment', () => {
    const p = projectPayoff(loan());
    expect(p.months).toBe(360);
    expect(p.interest).toBeGreaterThan(270000);
    expect(p.interest).toBeLessThan(280000);
  });

  it('extra payments shorten the loan and save interest', () => {
    const base = projectPayoff(loan());
    const extra = projectPayoff(loan(), 10000);
    expect(extra.months).toBeLessThan(base.months);
    expect(extra.interest).toBeLessThan(base.interest);
  });

  it('percentPaid goes from 0 to 100', () => {
    expect(percentPaid(loan())).toBe(0);
    expect(percentPaid(loan({ balance: 54400 }))).toBeCloseTo(75, 5);
    expect(percentPaid(loan({ balance: 0 }))).toBe(100);
  });
});

describe('monthly money lines', () => {
  const state = createNewGame(data, { seed: 3 });
  const property = state.properties[0]!;

  it('collects full rent from every occupied unit', () => {
    const lines = rentLines(state, data);
    expect(lines).toHaveLength(2);
    expect(lines.map((l) => l.amount)).toEqual(property.units.map((u) => u.rent));
    expect(lines[0]!.label).toContain(property.units[0]!.label);
  });

  it('charges tax and insurance on value and upkeep per unit, from data', () => {
    const lines = propertyExpenseLines(state, data);
    const byKind = Object.fromEntries(lines.map((l) => [l.kind, l.amount]));
    const { propertyTaxRateAnnual, insuranceRateAnnual } = data.balance.economy;
    expect(byKind.propertyTax).toBe(roundMoney(-(property.currentValue * propertyTaxRateAnnual) / 12));
    expect(byKind.insurance).toBe(roundMoney(-(property.currentValue * insuranceRateAnnual) / 12));
    expect(byKind.upkeep).toBe(-data.properties[0]!.upkeepPerUnitMonthly * 2);
  });

  it('pays loans down and reports interest and principal separately', () => {
    const { lines, loans } = payLoans(state.player.loans, data);
    const before = state.player.loans[0]!;
    const principalLine = lines.find((l) => l.kind === 'mortgagePrincipal')!;
    const interestLine = lines.find((l) => l.kind === 'mortgageInterest')!;
    expect(roundMoney(-(principalLine.amount + interestLine.amount))).toBe(before.monthlyPayment);
    expect(loans[0]!.balance).toBe(roundMoney(before.balance + principalLine.amount));
    expect(state.player.loans[0]!.balance).toBe(before.balance); // input not mutated
  });

  it('net worth is cash plus property minus debt', () => {
    const expected = state.player.cash + property.currentValue - state.player.loans[0]!.balance;
    expect(netWorth(state)).toBeCloseTo(expected, 2);
  });
});
