import { describe, expect, it } from 'vitest';
import { payExtraOnMortgage } from '../../src/engine/actions';
import { createNewGame } from '../../src/engine/state';
import { data } from './fixtures';

describe('payExtraOnMortgage', () => {
  const state = createNewGame(data, { seed: 1 });
  const loan = state.player.loans[0]!;

  it('lowers cash and the loan balance by the same amount', () => {
    const r = payExtraOnMortgage(state, loan.id, 2500);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.state.player.cash).toBe(state.player.cash - 2500);
    expect(r.state.player.loans[0]!.balance).toBeCloseTo(loan.balance - 2500, 2);
    expect(r.state.player.loans[0]!.monthlyPayment).toBe(loan.monthlyPayment);
  });

  it('never mutates the input state', () => {
    const copy = structuredClone(state);
    payExtraOnMortgage(state, loan.id, 1000);
    expect(state).toEqual(copy);
  });

  it('refuses bad amounts', () => {
    expect(payExtraOnMortgage(state, loan.id, 0)).toEqual({ ok: false, error: 'invalidAmount' });
    expect(payExtraOnMortgage(state, loan.id, -5)).toEqual({ ok: false, error: 'invalidAmount' });
    expect(payExtraOnMortgage(state, loan.id, Number.NaN)).toEqual({ ok: false, error: 'invalidAmount' });
    expect(payExtraOnMortgage(state, loan.id, state.player.cash + 1)).toEqual({ ok: false, error: 'notEnoughCash' });
    expect(payExtraOnMortgage(state, 'nope', 100)).toEqual({ ok: false, error: 'unknownLoan' });
    const rich = { ...state, player: { ...state.player, cash: 1e7 } };
    expect(payExtraOnMortgage(rich, loan.id, loan.balance + 1)).toEqual({ ok: false, error: 'moreThanOwed' });
  });

  it('can pay the loan off entirely', () => {
    const rich = { ...state, player: { ...state.player, cash: 1e7 } };
    const r = payExtraOnMortgage(rich, loan.id, loan.balance);
    expect(r.ok && r.state.player.loans[0]!.balance).toBe(0);
  });
});
