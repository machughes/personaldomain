// endTurn(): resolves one season, running the plan's phases in a fixed order.
import { isYearEnd, nextDate, seasonOf, turnsUntilYearEnd } from './calendar';
import type { GameData } from './dataTypes';
import { emptyUnitIds, refreshApplicants } from './applicants';
import { line, maintenanceLines, payLoans, percentPaid, rentLines, roundMoney, taxLines, totalPropertyTax } from './finance';
import { checkUnlocks, stockMarket } from './progression';
import { findNeighborhood } from './properties';
import { collectRent } from './rentRoll';
import { Rng } from './rng';
import { fillTemplate, formatMoney } from './text';
import type { GameState, Loan, Property, ReportLine, TurnReport } from './types';

export interface TurnResult {
  state: GameState;
  report: TurnReport;
}

const sum = (lines: ReportLine[]) => roundMoney(lines.reduce((s, l) => s + l.amount, 0));

export function endTurn(state: GameState, data: GameData): TurnResult {
  if (state.phase === 'setup') throw new Error('endTurn: the game has not started (fill every unit, then startGame)');
  const rng = new Rng(state.rngState);
  const notes: string[] = [];
  const yearEnd = isYearEnd(state.date, data);

  // 1. Collect rent: each tenant who has moved in rolls to pay; some catch up on what they owe.
  const collected = collectRent(state, data, rng);
  const rent = collected.lines;
  notes.push(...collected.notes);
  // 2. Pay expenses: mortgages and maintenance every season; property tax at the end of the year.
  const paid = payLoans(state, data);
  const lines = [...rent, ...paid.lines, ...maintenanceLines(state, data)];
  let late = false;
  if (yearEnd) {
    lines.push(...taxLines(state, data));
    const cashAfterTax = state.player.cash + sum(lines);
    if (cashAfterTax < 0) {
      late = true;
      const fee = roundMoney(totalPropertyTax(state, data) * data.balance.tax.lateFeeFraction);
      lines.push(line(data, 'lateFee', -fee));
      notes.push(fillTemplate(rng.pick(data.reports.notes.lateFee), { shortfall: formatMoney(-cashAfterTax), fee: formatMoney(fee) }));
    }
  }
  // 3. Wear and tear, maintenance rolls ............ Milestone 4
  // 4. Tenant mood ................................. Milestone 4
  // 5. Random events ............................... Milestone 5
  // 6. Lease timers (auto-renew until negotiation arrives in Milestone 6).
  const leases = renewLeases(state, data, rng);
  notes.push(...leases.notes);
  // 7. Vacancies get a fresh set of applicants each season (after the new state is built, below).
  // Year end: property values rise (after the tax was charged on last year's value).
  const properties = yearEnd ? appreciate(leases.properties, data, rng, notes) : leases.properties;
  const loans = announceMilestones(paid.loans, properties, data, rng, notes);

  const income = roundMoney(lines.filter((l) => l.amount > 0).reduce((s, l) => s + l.amount, 0));
  const expenses = roundMoney(-lines.filter((l) => l.amount < 0).reduce((s, l) => s + l.amount, 0));
  const net = roundMoney(income - expenses);
  const cashAfter = roundMoney(state.player.cash + net);

  let next: GameState = {
    ...state,
    turn: state.turn + 1,
    date: nextDate(state.date, data),
    player: { ...state.player, cash: cashAfter, loans },
    properties,
    tenants: collected.tenants,
    stats: {
      ...state.stats,
      totalEarned: roundMoney(state.stats.totalEarned + income),
      renewals: state.stats.renewals + leases.renewals,
    },
  };

  next = refreshApplicants(next, data, rng, emptyUnitIds(next));

  // 8. Reputation, credit score ...................... Milestones 6-7. Unlocks and the market:
  const unlocks = checkUnlocks(next, data, rng);
  next = unlocks.state;
  notes.push(...unlocks.notes);
  if (next.date.season === 1) {
    const restock = stockMarket(next, data, rng); // a fresh listing each spring
    next = restock.state;
    notes.push(...restock.notes);
  }

  // 9. Report and next season's preview.
  const report: TurnReport = {
    turn: state.turn,
    date: state.date,
    yearEnd,
    lines,
    income,
    expenses,
    net,
    cashAfter,
    missedRent: collected.missed,
    headline: rng.pick(headlinePool(state, data, net, yearEnd, late, collected.missed > 0)),
    notes,
    banner: unlocks.banner,
    teaser: previewTurn(next, data),
  };

  // 10. Autosave happens in the UI layer after this returns (Milestone 3).
  const keep = data.balance.limits.historyTurns;
  return {
    state: { ...next, rngState: rng.getState(), history: [...state.history, report].slice(-keep) },
    report,
  };
}

function headlinePool(state: GameState, data: GameData, net: number, yearEnd: boolean, late: boolean, missed: boolean): string[] {
  const h = data.reports.headlines;
  if (late) return h.lateTax;
  if (yearEnd) return h.taxDay;
  if (missed) return h.missedRent;
  if (net < 0) return h.loss;
  return [...seasonOf(state.date, data).headlines, ...h.quiet];
}

/** Leases that run out at the end of this turn renew for balance.lease.defaultTurns. */
function renewLeases(state: GameState, data: GameData, rng: Rng) {
  const endOfTurn = state.turn + 1;
  const notes: string[] = [];
  let renewals = 0;
  const properties: Property[] = state.properties.map((p) => ({
    ...p,
    units: p.units.map((u) => {
      const tenant = u.tenantId ? state.tenants[u.tenantId] : undefined;
      if (!tenant || u.leaseEndsTurn === null || u.leaseEndsTurn > endOfTurn) return u;
      renewals++;
      notes.push(fillTemplate(rng.pick(data.reports.notes.leaseRenewed), { tenant: tenant.name }));
      return { ...u, leaseEndsTurn: endOfTurn + data.balance.lease.defaultTurns };
    }),
  }));
  return { properties, notes, renewals };
}

/** Year end: every property's value rises by balance.economy.appreciationRateAnnual. */
function appreciate(properties: Property[], data: GameData, rng: Rng, notes: string[]): Property[] {
  const rate = data.balance.economy.appreciationRateAnnual;
  return properties.map((p) => {
    const currentValue = Math.round(p.currentValue * (1 + rate));
    notes.push(
      fillTemplate(rng.pick(data.reports.notes.appreciation), {
        neighborhood: findNeighborhood(data, p.location).name,
        percent: Math.round(rate * 1000) / 10,
        property: p.name,
        value: formatMoney(currentValue),
      }),
    );
    return { ...p, currentValue };
  });
}

/** Adds a note the first time a mortgage passes each progress milestone (only the highest, if several). */
function announceMilestones(loans: Loan[], properties: Property[], data: GameData, rng: Rng, notes: string[]): Loan[] {
  const milestones = data.balance.mortgage.progressMilestones;
  return loans.map((loan) => {
    const pct = percentPaid(loan);
    const reached = Math.max(loan.milestoneReached, ...milestones.filter((m) => pct >= m));
    if (reached <= loan.milestoneReached) return loan;
    const pool = loan.balance <= 0 ? data.reports.notes.mortgagePaidOff : data.reports.notes.mortgageMilestone;
    const property = properties.find((p) => p.id === loan.propertyId)?.name ?? '';
    notes.push(fillTemplate(rng.pick(pool), { percent: reached, property }));
    return { ...loan, milestoneReached: reached };
  });
}

/** What the coming season holds: payments, rent, leases ending, and the tax bill when it's near. */
export function previewTurn(state: GameState, data: GameData): string[] {
  const t = data.reports.teaser;
  const season = seasonOf(state.date, data).name;
  const out: string[] = [];
  const due = state.player.loans.reduce((s, l) => s + Math.min(l.paymentPerTurn, Math.max(0, l.balance)), 0);
  if (due > 0) out.push(fillTemplate(t.payment, { amount: formatMoney(due) }));
  const rent = sum(rentLines(state, data));
  if (rent > 0) out.push(fillTemplate(t.rent, { amount: formatMoney(rent) }));
  for (const p of state.properties) {
    for (const u of p.units) {
      const tenant = u.tenantId ? state.tenants[u.tenantId] : undefined;
      if (!tenant) out.push(fillTemplate(t.vacant, { unit: u.label, property: p.name }));
      else if (tenant.owed > 0) out.push(fillTemplate(t.owes, { tenant: tenant.name, amount: formatMoney(tenant.owed) }));
      if (!tenant || u.leaseEndsTurn === null) continue;
      const left = u.leaseEndsTurn - state.turn;
      if (left === 1) out.push(fillTemplate(t.leaseEndingThisSeason, { tenant: tenant.name, season: season.toLowerCase() }));
      else if (left > 1 && left <= data.balance.lease.teaserTurns) {
        out.push(fillTemplate(t.leaseEndingSoon, { tenant: tenant.name, turns: left }));
      }
    }
  }
  if (turnsUntilYearEnd(state.date, data) <= data.balance.tax.warnTurnsAhead) {
    const lastSeason = data.seasons.at(-1)?.name ?? '';
    out.push(
      fillTemplate(t.propertyTax, {
        amount: formatMoney(totalPropertyTax(state, data)),
        season: lastSeason,
        cash: formatMoney(state.player.cash),
      }),
    );
  }
  return out;
}
