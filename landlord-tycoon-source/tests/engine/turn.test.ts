import { describe, expect, it } from 'vitest';
import { payExtraOnMortgage } from '../../src/engine/actions';
import { createNewGame } from '../../src/engine/state';
import { endTurn, nextDate, previewMonth } from '../../src/engine/turn';
import type { GameState, MonthlyReport } from '../../src/engine/types';
import { data } from './fixtures';

/** Plays n months, paying `extra` toward the mortgage at the start of the months listed. */
function play(seed: number, months: number, extras: Record<number, number> = {}) {
  let state = createNewGame(data, { seed });
  const reports: MonthlyReport[] = [];
  const states: GameState[] = [state];
  for (let m = 0; m < months; m++) {
    const extra = extras[m];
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

describe('endTurn', () => {
  it('is deterministic: same seed and actions give an identical state after 50 turns', () => {
    const extras = { 3: 1000, 20: 2500 };
    expect(play(123, 50, extras).state).toEqual(play(123, 50, extras).state);
  });

  it('different seeds give different games', () => {
    expect(play(1, 12).state).not.toEqual(play(2, 12).state);
  });

  it('does not mutate the state it was given', () => {
    const state = createNewGame(data, { seed: 5 });
    const copy = structuredClone(state);
    endTurn(state, data);
    expect(state).toEqual(copy);
  });

  it('cash changes by exactly each report net over 24 months, extra payments included', () => {
    const extras = { 2: 1000, 10: 3000 };
    const { reports, states } = play(42, 24, extras);
    let expected = data.balance.start.cash;
    reports.forEach((report, m) => {
      expected -= extras[m as keyof typeof extras] ?? 0;
      expected += report.net;
      expect(report.net).toBeCloseTo(report.income - report.expenses, 2);
      expect(report.cashAfter).toBeCloseTo(expected, 2);
      expect(states[m + 1]!.player.cash).toBeCloseTo(expected, 2);
      const lineSum = report.lines.reduce((s, l) => s + l.amount, 0);
      expect(lineSum).toBeCloseTo(report.net, 2);
    });
  });

  it('the mortgage balance falls every month and the player stays solvent for 24 months', () => {
    const { states } = play(7, 24);
    for (let m = 1; m < states.length; m++) {
      expect(states[m]!.player.loans[0]!.balance).toBeLessThan(states[m - 1]!.player.loans[0]!.balance);
      expect(states[m]!.player.cash).toBeGreaterThan(data.balance.start.cash);
    }
  });

  it('advances the calendar, rolling December into January', () => {
    expect(nextDate({ year: 2027, month: 12 })).toEqual({ year: 2028, month: 1 });
    expect(nextDate({ year: 2027, month: 4 })).toEqual({ year: 2027, month: 5 });
    const { state } = play(1, 13);
    expect(state.month).toBe(13);
    expect(state.date).toEqual({ year: data.balance.start.year + 1, month: data.balance.start.month + 1 });
  });

  it('keeps only the last historyMonths reports', () => {
    const keep = data.balance.limits.historyMonths;
    const { state, reports } = play(1, keep + 6);
    expect(state.history).toHaveLength(keep);
    expect(state.history.at(-1)).toEqual(reports.at(-1));
    expect(state.history[0]!.month).toBe(6);
  });

  it('headlines come from reports.json', () => {
    const { reports } = play(11, 24);
    for (const r of reports) expect(data.reports.headlines.quiet).toContain(r.headline);
  });

  it('renews leases that run out, with a note, and counts renewals', () => {
    const { state, reports } = play(1, 24);
    const firstLease = Math.min(...data.balance.start.leaseMonths);
    expect(reports[firstLease - 1]!.notes.length).toBeGreaterThan(0);
    expect(state.stats.renewals).toBeGreaterThanOrEqual(2);
    for (const u of state.properties[0]!.units) expect(u.leaseEndsMonth!).toBeGreaterThan(state.month);
  });

  it('gives an early mortgage milestone within the first two years of normal play', () => {
    const { reports } = play(1, 24);
    const first = Math.min(...data.balance.mortgage.progressMilestones);
    expect(reports.some((r) => r.notes.some((n) => n.includes(`${first}%`)))).toBe(true);
  });

  it('announces a mortgage milestone once when crossed by an extra payment', () => {
    const state = createNewGame(data, { seed: 1 });
    const loan = state.player.loans[0]!;
    const paid = payExtraOnMortgage(state, loan.id, loan.principal * 0.06);
    if (!paid.ok) throw new Error(paid.error);
    const first = endTurn({ ...paid.state, player: { ...paid.state.player, cash: 1e6 } }, data);
    expect(first.report.notes.some((n) => n.includes('5%'))).toBe(true);
    expect(first.state.player.loans[0]!.milestoneReached).toBe(5);
    const second = endTurn(first.state, data);
    expect(second.report.notes.some((n) => n.includes('%'))).toBe(false);
  });

  it('previews the coming month: payment, rent, and leases ending soon', () => {
    const state = createNewGame(data, { seed: 1 });
    const preview = previewMonth(state, data);
    expect(preview.some((t) => t.startsWith('Mortgage payment'))).toBe(true);
    expect(preview.some((t) => t.startsWith('Expected rent'))).toBe(true);
    const { states } = play(1, 6);
    expect(previewMonth(states[6]!, data).some((t) => t.includes('lease is up for renewal this month'))).toBe(true);
  });
});
