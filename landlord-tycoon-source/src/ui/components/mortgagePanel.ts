// Mortgage progress and the "pay extra" decision: payoff now vs. a cash cushion.
import type { ActionError } from '../../engine/actions';
import { turnsPerYear } from '../../engine/calendar';
import { percentPaid, projectPayoff } from '../../engine/finance';
import { formatMoney } from '../../engine/text';
import type { GameState, Loan } from '../../engine/types';
import type { Controller } from '../app';
import { button, el } from '../dom';

const QUICK_AMOUNTS = [1000, 2500, 5000];

const ERRORS: Record<ActionError, string> = {
  invalidAmount: 'Enter an amount above zero.',
  notEnoughCash: "You don't have that much cash.",
  moreThanOwed: "That's more than you owe.",
  unknownLoan: 'That loan no longer exists.',
  unknownListing: 'That listing is gone.',
};

/** "27 yr 3 seasons" */
function duration(turns: number, perYear: number): string {
  const y = Math.floor(turns / perYear);
  const s = turns % perYear;
  return [y > 0 && `${y} yr`, s > 0 && `${s} season${s === 1 ? '' : 's'}`].filter(Boolean).join(' ') || '0 seasons';
}

export function renderMortgagePanel(state: GameState, loan: Loan, controller: Controller): HTMLElement {
  const property = state.properties.find((p) => p.id === loan.propertyId);
  const pct = percentPaid(loan);
  const base = projectPayoff(loan);
  const perYear = turnsPerYear(controller.data);
  const years = (turns: number) => duration(turns, perYear);
  const title = `Mortgage: ${property?.name ?? ''}`;

  const bar = el('div', 'progress', el('div', 'progress-fill'));
  (bar.firstChild as HTMLElement).style.width = `${Math.min(100, pct).toFixed(2)}%`;
  bar.setAttribute('role', 'progressbar');
  bar.setAttribute('aria-valuenow', pct.toFixed(1));
  bar.setAttribute('aria-label', 'Mortgage paid off');

  if (loan.balance <= 0) {
    return el('section', 'panel', el('h2', '', title), bar, el('p', 'positive', 'Paid off.'));
  }

  const input = el('input', 'text-input amount');
  input.type = 'number';
  input.min = '0';
  input.step = 'any';
  input.inputMode = 'numeric';
  input.placeholder = 'Amount';
  input.setAttribute('aria-label', 'Extra payment amount');
  const hint = el('p', 'hint muted small', 'Extra payments go straight to the balance and shorten the loan.');
  hint.setAttribute('aria-live', 'polite');

  const updateHint = () => {
    const amount = Number(input.value);
    if (!amount || amount <= 0) {
      hint.textContent = 'Extra payments go straight to the balance and shorten the loan.';
      hint.className = 'hint muted small';
      return;
    }
    const after = projectPayoff(loan, Math.min(amount, loan.balance));
    const cushion = state.player.cash - amount;
    hint.className = `hint small ${cushion < 0 ? 'negative' : ''}`;
    hint.textContent =
      `Cuts ${years(base.turns - after.turns)} off the loan and saves ${formatMoney(base.interest - after.interest)} in interest. ` +
      `Leaves you ${formatMoney(cushion)} in cash.`;
  };
  input.addEventListener('input', updateHint);

  const quick = el('div', 'quick-amounts');
  for (const amount of QUICK_AMOUNTS) {
    quick.append(
      button(formatMoney(amount), 'chip', () => {
        input.value = String(amount);
        updateHint();
      }),
    );
  }

  const form = el('form', 'pay-extra', input, el('button', 'primary', 'Pay extra'));
  (form.lastChild as HTMLButtonElement).type = 'submit';
  form.noValidate = true; // the engine action validates amounts and the hint explains problems
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const result = controller.payExtra(loan.id, Number(input.value));
    if (!result.ok) {
      hint.className = 'hint small negative';
      hint.textContent = ERRORS[result.error];
    }
  });

  const equity = (property?.currentValue ?? 0) - loan.balance;
  return el(
    'section',
    'panel',
    el('h2', '', title),
    el('div', 'figures',
      figure('Owed', formatMoney(loan.balance)),
      figure('Paid off', `${pct.toFixed(1)}%`),
      figure('Your equity', formatMoney(equity)),
      figure('Payment', `${formatMoney(loan.paymentPerTurn)}/season`),
    ),
    bar,
    el('p', 'muted small', `At this pace: paid off in ${years(base.turns)}, with ${formatMoney(base.interest)} more in interest.`),
    quick,
    form,
    hint,
  );
}

export function figure(label: string, value: string): HTMLElement {
  return el('div', 'figure', el('span', 'figure-label', label), el('span', 'figure-value', value));
}
