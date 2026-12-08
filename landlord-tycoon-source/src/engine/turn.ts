// endTurn(): resolves one month, running the plan's phases in a fixed order.
import type { GameData } from './dataTypes';
import { payLoans, percentPaid, propertyExpenseLines, rentLines, roundMoney } from './finance';
import { Rng } from './rng';
import { fillTemplate, formatMoney } from './text';
import type { GameDate, GameState, Loan, MonthlyReport, Property } from './types';

export interface TurnResult {
  state: GameState;
  report: MonthlyReport;
}

export function endTurn(state: GameState, data: GameData): TurnResult {
  const rng = new Rng(state.rngState);
  const notes: string[] = [];

  // 1. Collect rent.
  const rent = rentLines(state, data);
  // 2. Pay expenses: loans, then property costs.
  const paid = payLoans(state.player.loans, data);
  const costs = propertyExpenseLines(state, data);
  // 3. Wear and tear, maintenance rolls ............ Milestone 4
  // 4. Tenant mood ................................. Milestone 4
  // 5. Random events ............................... Milestone 5
  // 6. Lease timers (auto-renew until negotiation arrives in Milestone 6).
  const leases = renewLeases(state, data, rng);
  notes.push(...leases.notes);
  // 7. Fill vacancies .............................. Milestone 4
  // 8. Reputation, credit score, unlocks ........... Milestones 6-7
  const loans = announceMilestones(paid.loans, data, rng, notes);

  // 9. Monthly report and next month's preview.
  const lines = [...rent, ...paid.lines, ...costs];
  const income = roundMoney(lines.filter((l) => l.amount > 0).reduce((s, l) => s + l.amount, 0));
  const expenses = roundMoney(-lines.filter((l) => l.amount < 0).reduce((s, l) => s + l.amount, 0));
  const net = roundMoney(income - expenses);
  const cashAfter = roundMoney(state.player.cash + net);
  const headlines = net < 0 ? data.reports.headlines.loss : data.reports.headlines.quiet;

  const next: GameState = {
    ...state,
    month: state.month + 1,
    date: nextDate(state.date),
    player: { ...state.player, cash: cashAfter, loans },
    properties: leases.properties,
    stats: {
      ...state.stats,
      totalEarned: roundMoney(state.stats.totalEarned + income),
      renewals: state.stats.renewals + leases.renewals,
    },
  };

  const report: MonthlyReport = {
    month: state.month,
    date: state.date,
    lines,
    income,
    expenses,
    net,
    cashAfter,
    headline: rng.pick(headlines),
    notes,
    teaser: previewMonth(next, data),
  };

  // 10. Autosave happens in the UI layer after this returns (Milestone 3).
  const keep = data.balance.limits.historyMonths;
  return {
    state: { ...next, rngState: rng.getState(), history: [...state.history, report].slice(-keep) },
    report,
  };
}

export function nextDate(date: GameDate): GameDate {
  return date.month === 12 ? { year: date.year + 1, month: 1 } : { year: date.year, month: date.month + 1 };
}

/** Leases that run out at the end of this month renew for balance.lease.defaultMonths. */
function renewLeases(state: GameState, data: GameData, rng: Rng) {
  const endOfMonth = state.month + 1;
  const months = data.balance.lease.defaultMonths;
  const notes: string[] = [];
  let renewals = 0;
  const properties: Property[] = state.properties.map((p) => ({
    ...p,
    units: p.units.map((u) => {
      const tenant = u.tenantId ? state.tenants[u.tenantId] : undefined;
      if (!tenant || u.leaseEndsMonth === null || u.leaseEndsMonth > endOfMonth) return u;
      renewals++;
      notes.push(fillTemplate(rng.pick(data.reports.notes.leaseRenewed), { tenant: tenant.name, months }));
      return { ...u, leaseEndsMonth: endOfMonth + months };
    }),
  }));
  return { properties, notes, renewals };
}

/** Adds a note the first time a mortgage passes each progress milestone (only the highest, if several). */
function announceMilestones(loans: Loan[], data: GameData, rng: Rng, notes: string[]): Loan[] {
  const milestones = data.balance.mortgage.progressMilestones;
  return loans.map((loan) => {
    const pct = percentPaid(loan);
    const reached = Math.max(loan.milestoneReached, ...milestones.filter((m) => pct >= m));
    if (reached <= loan.milestoneReached) return loan;
    const pool = loan.balance <= 0 ? data.reports.notes.mortgagePaidOff : data.reports.notes.mortgageMilestone;
    notes.push(fillTemplate(rng.pick(pool), { percent: reached }));
    return { ...loan, milestoneReached: reached };
  });
}

/** What the coming month holds: payments due, rent expected, leases ending soon. */
export function previewMonth(state: GameState, data: GameData): string[] {
  const t = data.reports.teaser;
  const out: string[] = [];
  const due = state.player.loans.reduce((s, l) => s + Math.min(l.monthlyPayment, Math.max(0, l.balance)), 0);
  if (due > 0) out.push(fillTemplate(t.payment, { amount: formatMoney(due) }));
  const rent = rentLines(state, data).reduce((s, l) => s + l.amount, 0);
  if (rent > 0) out.push(fillTemplate(t.rent, { amount: formatMoney(rent) }));
  for (const p of state.properties) {
    for (const u of p.units) {
      const tenant = u.tenantId ? state.tenants[u.tenantId] : undefined;
      if (!tenant || u.leaseEndsMonth === null) continue;
      const left = u.leaseEndsMonth - state.month;
      if (left === 1) out.push(fillTemplate(t.leaseEndingNextMonth, { tenant: tenant.name }));
      else if (left > 1 && left <= data.balance.lease.teaserMonths) {
        out.push(fillTemplate(t.leaseEndingSoon, { tenant: tenant.name, months: left }));
      }
    }
  }
  return out;
}
