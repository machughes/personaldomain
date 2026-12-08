// Money: rent, expenses, mortgages, net worth. Pure functions over state + data.
import type { GameData, ReportLineKind } from './dataTypes';
import { fillTemplate } from './text';
import type { GameState, Loan, ReportLine } from './types';

const CENTS = 100; // money is tracked to the cent

export function roundMoney(amount: number): number {
  return Math.round(amount * CENTS) / CENTS;
}

/** Rounds up to the next cent (ignoring float noise), as lenders do so a loan finishes within its term. */
function ceilMoney(amount: number): number {
  return Math.ceil(amount * CENTS - 1e-6) / CENTS;
}

/** Standard amortized monthly payment, rounded up to the cent. */
export function mortgagePayment(principal: number, annualRate: number, termMonths: number): number {
  if (termMonths <= 0) return roundMoney(principal);
  const r = annualRate / 12;
  if (r === 0) return ceilMoney(principal / termMonths);
  return ceilMoney((principal * r) / (1 - (1 + r) ** -termMonths));
}

/** Interest and principal for one month's scheduled payment (capped at what's owed). */
export function loanMonth(loan: Loan): { interest: number; principal: number } {
  if (loan.balance <= 0) return { interest: 0, principal: 0 };
  const interest = roundMoney(loan.balance * (loan.annualRate / 12));
  const principal = roundMoney(Math.min(loan.balance, loan.monthlyPayment - interest));
  return { interest, principal: Math.max(0, principal) };
}

/** Percent of a loan paid off, 0-100. */
export function percentPaid(loan: Loan): number {
  return loan.principal > 0 ? (1 - loan.balance / loan.principal) * 100 : 100;
}

function line(data: GameData, kind: ReportLineKind, amount: number, vars: Record<string, string> = {}): ReportLine {
  return { kind, label: fillTemplate(data.reports.lines[kind], vars), amount: roundMoney(amount) };
}

/** Phase 1. Milestone 2: every tenant pays in full. Late, partial and missed rolls arrive in Milestone 4. */
export function rentLines(state: GameState, data: GameData): ReportLine[] {
  const lines: ReportLine[] = [];
  for (const property of state.properties) {
    for (const unit of property.units) {
      const tenant = unit.tenantId ? state.tenants[unit.tenantId] : undefined;
      if (!tenant) continue;
      lines.push(line(data, 'rent', unit.rent, { unit: unit.label, tenant: tenant.name }));
    }
  }
  return lines;
}

/** Phase 2, property costs: tax and insurance as annual rates on current value, upkeep per unit. */
export function propertyExpenseLines(state: GameState, data: GameData): ReportLine[] {
  const { propertyTaxRateAnnual, insuranceRateAnnual } = data.balance.economy;
  const lines: ReportLine[] = [];
  for (const p of state.properties) {
    const type = data.properties.find((t) => t.id === p.typeId);
    const vars = { property: p.name };
    lines.push(line(data, 'propertyTax', -(p.currentValue * propertyTaxRateAnnual) / 12, vars));
    lines.push(line(data, 'insurance', -(p.currentValue * insuranceRateAnnual) / 12, vars));
    lines.push(line(data, 'upkeep', -(type?.upkeepPerUnitMonthly ?? 0) * p.units.length, vars));
  }
  return lines;
}

/** Phase 2, loans: returns report lines and the loans with this month's principal paid down. */
export function payLoans(loans: Loan[], data: GameData): { lines: ReportLine[]; loans: Loan[] } {
  const lines: ReportLine[] = [];
  const updated = loans.map((loan) => {
    const { interest, principal } = loanMonth(loan);
    if (interest === 0 && principal === 0) return loan;
    lines.push(line(data, 'mortgageInterest', -interest), line(data, 'mortgagePrincipal', -principal));
    return { ...loan, balance: roundMoney(loan.balance - principal) };
  });
  return { lines, loans: updated };
}

/** Cash + property values − loan balances. */
export function netWorth(state: GameState): number {
  const assets = state.properties.reduce((sum, p) => sum + p.currentValue, 0);
  const debt = state.player.loans.reduce((sum, l) => sum + l.balance, 0);
  return roundMoney(state.player.cash + assets - debt);
}

export interface PayoffProjection {
  months: number; // months left at the scheduled payment
  interest: number; // total interest still to pay
}

/** Months and interest left on a loan if `extra` were paid down today. */
export function projectPayoff(loan: Loan, extra = 0): PayoffProjection {
  let balance = Math.max(0, loan.balance - extra);
  let months = 0;
  let interest = 0;
  const limit = loan.termMonths * 2; // guards against a payment that never covers interest
  while (balance > 0 && months < limit) {
    const step = loanMonth({ ...loan, balance });
    interest += step.interest;
    balance = roundMoney(balance - step.principal);
    months++;
  }
  return { months, interest: roundMoney(interest) };
}
