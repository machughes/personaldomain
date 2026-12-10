import { describe, expect, it } from 'vitest';
import { payExtraOnMortgage } from '../../src/engine/actions';
import { nextDate } from '../../src/engine/calendar';
import { netWorth, totalPropertyTax } from '../../src/engine/finance';
import { endTurn, previewTurn } from '../../src/engine/turn';
import type { GameState, TurnReport } from '../../src/engine/types';
import { data, reliableTenants, startedGame } from './fixtures';

/** Plays n seasons, paying `extra` toward the mortgage at the start of the seasons listed. */
function play(seed: number, turns: number, extras: Record<number, number> = {}, reliable = false) {
  let state = reliable ? reliableTenants(startedGame(seed)) : startedGame(seed);
  const reports: TurnReport[] = [];
  const states: GameState[] = [state];
  for (let t = 0; t < turns; t++) {
    const extra = extras[t];
    if (extra) {
      const r = payExtraOnMortgage(state, state.player.loans[0]!.id, extra);
      if (!r.ok) throw new Error(r.error);
      state = r.state;
    }
    const result = endTurn(state, data);
    reports.push(result.report);
    state = result.state;
    states.push(state);
  }
  return { state, reports, states };
}

const withCash = (s: GameState, cash: number): GameState => ({ ...s, player: { ...s.player, cash } });
const winter = (s: GameState): GameState => ({ ...s, turn: 3, date: { ...s.date, season: data.seasons.length } });

describe('endTurn', () => {
  it('is deterministic: same seed and actions give an identical state after 50 seasons', () => {
    const extras = { 3: 1000, 20: 2500 };
    expect(play(123, 50, extras).state).toEqual(play(123, 50, extras).state);
  });

  it('different seeds give different games', () => {
    expect(play(1, 8).state).not.toEqual(play(2, 8).state);
  });

  it('does not mutate the state it was given', () => {
    const state = startedGame(5);
    const copy = structuredClone(state);
    endTurn(state, data);
    expect(state).toEqual(copy);
  });

  it('cash changes by exactly each report net over 16 seasons, extra payments included', () => {
    const extras = { 2: 1000, 6: 3000 };
    const { reports, states } = play(42, 16, extras);
    let expected = data.balance.start.cash;
    reports.forEach((report, t) => {
      expected -= extras[t as keyof typeof extras] ?? 0;
      expected += report.net;
      expect(report.net).toBeCloseTo(report.income - report.expenses, 2);
      expect(report.cashAfter).toBeCloseTo(expected, 2);
      expect(states[t + 1]!.player.cash).toBeCloseTo(expected, 2);
      const lineSum = report.lines.reduce((s, l) => s + l.amount, 0);
      expect(lineSum).toBeCloseTo(report.net, 2);
    });
  });

  it('the mortgage balance falls every season and the player stays solvent for 3 years', () => {
    const { states } = play(7, 12, {}, true);
    for (let t = 1; t < states.length; t++) {
      expect(states[t]!.player.loans[0]!.balance).toBeLessThan(states[t - 1]!.player.loans[0]!.balance);
      expect(states[t]!.player.cash).toBeGreaterThan(0);
    }
  });

  it('advances through the seasons, rolling Winter into next year\'s Spring', () => {
    expect(nextDate({ year: 2027, season: 4 }, data)).toEqual({ year: 2028, season: 1 });
    expect(nextDate({ year: 2027, season: 2 }, data)).toEqual({ year: 2027, season: 3 });
    const { state } = play(1, 5);
    expect(state.turn).toBe(5);
    expect(state.date).toEqual({ year: data.balance.start.year + 1, season: data.balance.start.season + 1 });
  });

  it('charges property tax and raises values only at the end of the year', () => {
    const { reports, states } = play(1, 8);
    reports.forEach((r, t) => {
      const isWinter = r.date.season === data.seasons.length;
      expect(r.yearEnd).toBe(isWinter);
      expect(r.lines.some((l) => l.kind === 'propertyTax')).toBe(isWinter);
      const before = states[t]!.properties[0]!.currentValue;
      const after = states[t + 1]!.properties[0]!.currentValue;
      if (isWinter) {
        expect(after).toBe(Math.round(before * (1 + data.balance.economy.appreciationRateAnnual)));
        const tax = r.lines.find((l) => l.kind === 'propertyTax')!;
        expect(tax.amount).toBe(-totalPropertyTax(states[t]!, data)); // taxed on last year's value
        expect(data.reports.headlines.taxDay).toContain(r.headline);
      } else {
        expect(after).toBe(before);
      }
    });
  });

  it('adds a late fee only when the tax bill pushes cash below zero', () => {
    const base = winter(startedGame(1));
    const rich = endTurn(withCash(reliableTenants(base), 50000), data).report;
    expect(rich.lines.some((l) => l.kind === 'lateFee')).toBe(false);

    const broke = endTurn(withCash(reliableTenants(base), -10000), data).report;
    const fee = broke.lines.find((l) => l.kind === 'lateFee')!;
    expect(fee.amount).toBeCloseTo(-totalPropertyTax(base, data) * data.balance.tax.lateFeeFraction, 2);
    expect(data.reports.headlines.lateTax).toContain(broke.headline);
    expect(broke.notes.some((n) => n.includes('late fee'))).toBe(true);

    const notWinter = endTurn(withCash(startedGame(1), -100000), data).report;
    expect(notWinter.lines.some((l) => l.kind === 'lateFee' || l.kind === 'propertyTax')).toBe(false);
  });

  it('keeps only the last historyTurns reports', () => {
    const keep = data.balance.limits.historyTurns;
    const { state, reports } = play(1, keep + 6);
    expect(state.history).toHaveLength(keep);
    expect(state.history.at(-1)).toEqual(reports.at(-1));
    expect(state.history[0]!.turn).toBe(6);
  });

  it('headlines come from seasons.json and reports.json', () => {
    const { reports } = play(11, 12);
    const h = data.reports.headlines;
    for (const r of reports) {
      const season = data.seasons[r.date.season - 1]!;
      const pool = [...season.headlines, ...h.quiet, ...h.loss, ...h.taxDay, ...h.lateTax];
      expect(pool).toContain(r.headline);
    }
  });

  it('renews leases that run out, with a note, and counts renewals', () => {
    const { state, reports } = play(1, 12, {}, true);
    const firstLease = data.balance.lease.defaultTurns;
    expect(reports[firstLease - 1]!.notes.some((n) => n.includes('renew') || n.includes('signed on'))).toBe(true);
    expect(state.stats.renewals).toBeGreaterThanOrEqual(2);
    for (const u of state.properties[0]!.units) expect(u.leaseEndsTurn!).toBeGreaterThan(state.turn);
  });

  it('gives an early mortgage milestone within the first two years of normal play', () => {
    const { reports } = play(1, 8, {}, true);
    const first = Math.min(...data.balance.mortgage.progressMilestones);
    expect(reports.some((r) => r.notes.some((n) => n.includes(`${first}%`)))).toBe(true);
  });

  it('announces a mortgage milestone once when crossed by an extra payment', () => {
    const state = startedGame(1);
    const loan = state.player.loans[0]!;
    const paid = payExtraOnMortgage(withCash(state, 1e6), loan.id, loan.principal * 0.06);
    if (!paid.ok) throw new Error(paid.error);
    const first = endTurn(paid.state, data);
    expect(first.report.notes.some((n) => n.includes('5%'))).toBe(true);
    expect(first.state.player.loans[0]!.milestoneReached).toBe(5);
    const second = endTurn(first.state, data);
    expect(second.report.notes.some((n) => n.includes('% of') || n.includes('% paid'))).toBe(false);
  });

  it('previews the coming season: payment, rent, leases, and the tax bill from Fall on', () => {
    const state = startedGame(1);
    const preview = previewTurn(state, data);
    expect(preview.some((t) => t.startsWith('Mortgage payments'))).toBe(true);
    expect(preview.some((t) => t.startsWith('Expected rent'))).toBe(true);
    expect(preview.some((t) => t.startsWith('Property tax'))).toBe(false);
    const { states } = play(1, 3, {}, true);
    expect(previewTurn(states[2]!, data).some((t) => t.startsWith('Property tax'))).toBe(true);
    expect(previewTurn(states[3]!, data).some((t) => t.includes('lease is up for renewal this winter'))).toBe(true);
    expect(previewTurn(winter(state), data).some((t) => t.includes('end of Winter'))).toBe(true);
  });
});

describe('unlocks and the market', () => {
  const condo = data.properties.find((p) => p.tier === 2)!;
  const nextTier = data.properties.find((p) => p.tier === 3)!;

  /** A spring-start game with just enough cash to cross the condo threshold this season. */
  function nearCondo(): GameState {
    const s = reliableTenants(startedGame(4));
    const cash = condo.unlock.netWorth - (netWorth(s) - s.player.cash) + 100;
    expect(cash + 100000).toBeLessThan(nextTier.unlock.netWorth);
    return withCash(s, cash);
  }

  it('unlocks Condos at the threshold with a banner and exactly one listing', () => {
    const { state, report } = endTurn(nearCondo(), data);
    expect(state.player.unlockedTiers).toEqual([1, 2]);
    expect(report.banner).toBe(condo.unlockText);
    expect(state.market).toHaveLength(1);
    const listing = state.market[0]!;
    expect(listing.typeId).toBe(condo.id);
    expect(listing.units).toHaveLength(1);
    expect(report.notes.some((n) => n.includes(listing.name))).toBe(true);

    const later = endTurn(state, data);
    expect(later.report.banner).toBeNull();
    expect(later.state.market).toEqual(state.market);
  });

  it('does not unlock below the threshold', () => {
    const { state, reports } = play(1, 1, {}, true);
    expect(state.player.unlockedTiers).toEqual([1]);
    expect(reports[0]!.banner).toBeNull();
    expect(state.market).toEqual([]);
  });

  it('unlocks within 8–12 seasons when every tenant pays', () => {
    const { states } = play(3, 12, {}, true);
    const at = states.findIndex((s) => s.player.unlockedTiers.includes(2));
    expect(at).toBeGreaterThanOrEqual(8);
    expect(at).toBeLessThanOrEqual(12);
  });
});
