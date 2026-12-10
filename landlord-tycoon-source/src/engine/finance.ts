// Money: rent, maintenance, mortgages, the yearly tax bill, net worth. Pure functions over state + data.
import { ratePerTurn, turnsPerYear } from './calendar';
import type { GameData, ReportLineKind } from './dataTypes';
import { fillTemplate } from './text';
import type { GameState, Loan, Property, ReportLine } from './types';

const CENTS = 100; // money is tracked to the cent

export function roundMoney(amount: number): number {
  return Math.round(amount * CENTS) / CENTS;
}

/** Rounds up to the next cent (ignoring float noise), as lenders do so a loan finishes within its term. */
function ceilMoney(amount: number): number {
  return Math.ceil(amount * CENTS - 1e-6) / CENTS;
}

/** Standard amortized payment per period, rounded up to the cent. */
export function mortgagePayment(principal: number, ratePerPeriod: number, periods: number): number {
  if (periods <= 0) return roundMoney(principal);
  if (ratePerPeriod === 0) return ceilMoney(principal / periods);
  return ceilMoney((principal * ratePerPeriod) / (1 - (1 + ratePerPeriod) ** -periods));
}

/** A new mortgage at the current interest rate, paid once per turn for termYears. */
export function makeMortgage(id: string, propertyId: string, principal: number, termYears: number, data: GameData): Loan {
  const rate = ratePerTurn(data.balance.economy.mortgageInterestRateAnnual, data);
  const termTurns = termYears * turnsPerYear(data);
  const amount = roundMoney(principal);
  return {
    id,
    kind: 'mortgage',
    propertyId,
    principal: amount,
    balance: amount,
    ratePerTurn: rate,
    termTurns,
    paymentPerTurn: mortgagePayment(amount, rate, termTurns),
    milestoneReached: 0,
  };
}

/** Interest and principal for one turn's scheduled payment (capped at what's owed). */
export function loanStep(loan: Loan): { interest: number; principal: number } {
  if (loan.balance <= 0) return { interest: 0, principal: 0 };
  const interest = roundMoney(loan.balance * loan.ratePerTurn);
  const principal = roundMoney(Math.min(loan.balance, loan.paymentPerTurn - interest));
  return { interest, principal: Math.max(0, principal) };
}

/** Percent of a loan paid off, 0-100. */
export function percentPaid(loan: Loan): number {
  return loan.principal > 0 ? (1 - loan.balance / loan.principal) * 100 : 100;
}

export function line(data: GameData, kind: ReportLineKind, amount: number, vars: Record<string, string> = {}): ReportLine {
  return { kind, label: fillTemplate(data.reports.lines[kind], vars), amount: roundMoney(amount) };
}

function propertyName(state: GameState, id: string | null): string {
  return state.properties.find((p) => p.id === id)?.name ?? '';
}

/** Rent due this turn from tenants who have moved in, if everyone pays. Used for previews; rentRoll.ts collects it. */
export function rentLines(state: GameState, data: GameData): ReportLine[] {
  const lines: ReportLine[] = [];
  for (const property of state.properties) {
    for (const unit of property.units) {
      const tenant = unit.tenantId ? state.tenants[unit.tenantId] : undefined;
      if (!tenant || tenant.moveInTurn > state.turn) continue;
      lines.push(line(data, 'rent', unit.rent, { unit: unit.label, tenant: tenant.name }));
    }
  }
  return lines;
}

/** Phase 2, regular costs: maintenance per unit, every turn. */
export function maintenanceLines(state: GameState, data: GameData): ReportLine[] {
  return state.properties.map((p) => {
    const type = data.properties.find((t) => t.id === p.typeId);
    return line(data, 'maintenance', -(type?.maintenancePerUnit ?? 0) * p.units.length, { property: p.name });
  });
}

/** The year's property tax for one property: an annual rate on its current value. */
export function propertyTax(property: Property, data: GameData): number {
  return roundMoney(property.currentValue * data.balance.economy.propertyTaxRateAnnual);
}

/** Year-end tax bill lines, one per property. */
export function taxLines(state: GameState, data: GameData): ReportLine[] {
  return state.properties.map((p) => line(data, 'propertyTax', -propertyTax(p, data), { property: p.name }));
}

export function totalPropertyTax(state: GameState, data: GameData): number {
  return roundMoney(state.properties.reduce((sum, p) => sum + propertyTax(p, data), 0));
}

/** Phase 2, loans: returns report lines and the loans with this turn's principal paid down. */
export function payLoans(state: GameState, data: GameData): { lines: ReportLine[]; loans: Loan[] } {
  const lines: ReportLine[] = [];
  const loans = state.player.loans.map((loan) => {
    const { interest, principal } = loanStep(loan);
    if (interest === 0 && principal === 0) return loan;
    const vars = { property: propertyName(state, loan.propertyId) };
    lines.push(line(data, 'mortgageInterest', -interest, vars), line(data, 'mortgagePrincipal', -principal, vars));
    return { ...loan, balance: roundMoney(loan.balance - principal) };
  });
  return { lines, loans };
}

/** Cash + property values − loan balances. */
export function netWorth(state: GameState): number {
  const assets = state.properties.reduce((sum, p) => sum + p.currentValue, 0);
  const debt = state.player.loans.reduce((sum, l) => sum + l.balance, 0);
  return roundMoney(state.player.cash + assets - debt);
}

export interface PayoffProjection {
  turns: number; // turns left at the scheduled payment
  interest: number; // total interest still to pay
}

/** Turns and interest left on a loan if `extra` were paid down today. */
export function projectPayoff(loan: Loan, extra = 0): PayoffProjection {
  let balance = Math.max(0, loan.balance - extra);
  let turns = 0;
  let interest = 0;
  const limit = loan.termTurns * 2; // guards against a payment that never covers interest
  while (balance > 0 && turns < limit) {
    const step = loanStep({ ...loan, balance });
    interest += step.interest;
    balance = roundMoney(balance - step.principal);
    turns++;
  }
  return { turns, interest: roundMoney(interest) };
}
