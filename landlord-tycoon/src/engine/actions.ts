// Player actions. The UI changes state only through these; each returns a new state.
import { roundMoney } from './finance';
import type { GameState } from './types';

export type ActionError = 'invalidAmount' | 'notEnoughCash' | 'moreThanOwed' | 'unknownLoan';
export type ActionResult = { ok: true; state: GameState } | { ok: false; error: ActionError };

/** Pays `amount` straight off a loan's balance. Shortens the loan; the monthly payment stays the same. */
export function payExtraOnMortgage(state: GameState, loanId: string, amount: number): ActionResult {
  const loan = state.player.loans.find((l) => l.id === loanId);
  if (!loan) return { ok: false, error: 'unknownLoan' };
  const pay = roundMoney(amount);
  if (!Number.isFinite(pay) || pay <= 0) return { ok: false, error: 'invalidAmount' };
  if (pay > state.player.cash) return { ok: false, error: 'notEnoughCash' };
  if (pay > loan.balance) return { ok: false, error: 'moreThanOwed' };

  return {
    ok: true,
    state: {
      ...state,
      player: {
        ...state.player,
        cash: roundMoney(state.player.cash - pay),
        loans: state.player.loans.map((l) => (l.id === loanId ? { ...l, balance: roundMoney(l.balance - pay) } : l)),
      },
    },
  };
}
