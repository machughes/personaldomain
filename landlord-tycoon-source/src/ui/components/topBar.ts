// Persistent status bar: date, cash, last month's net, reputation, End Month.
import { formatMoney } from '../../engine/text';
import type { GameState } from '../../engine/types';
import type { Controller } from '../app';
import { button, el, formatDate } from '../dom';

function stat(label: string, value: string, className = ''): HTMLElement {
  return el('div', `stat ${className}`.trim(), el('span', 'stat-label', label), el('span', 'stat-value', value));
}

export function renderTopBar(state: GameState, controller: Controller): HTMLElement {
  const last = state.history.at(-1);
  const netClass = !last ? '' : last.net >= 0 ? 'positive' : 'negative';
  const netText = last ? `${last.net >= 0 ? '+' : ''}${formatMoney(last.net)}` : '—';

  const end = button('End Month', 'primary end-month', () => controller.endMonth());
  end.dataset.action = 'end-month';

  const cash = stat('Cash', formatMoney(state.player.cash), state.player.cash < 0 ? 'negative' : '');
  cash.dataset.testid = 'cash';

  return el(
    'header',
    'top-bar',
    el('div', 'stats', stat('Month', formatDate(state.date)), cash, stat('Last month', netText, netClass), stat('Reputation', String(state.player.reputation))),
    end,
  );
}
