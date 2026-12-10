// Persistent status bar: season, cash, last season's net, reputation, End Season (Start, on move-in day).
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

  let end: HTMLButtonElement;
  if (state.phase === 'setup') {
    const empty = state.properties.flatMap((p) => p.units).filter((u) => !u.tenantId).length;
    end = button(`Start ${formatDate(state.date, controller.data)}`, 'primary end-month', () => controller.start());
    end.disabled = empty > 0;
    end.title = empty > 0 ? `Pick a tenant for every unit first (${empty} empty)` : '';
    end.dataset.action = 'start-game';
  } else {
    end = button('End Season', 'primary end-month', () => controller.endTurn());
    end.dataset.action = 'end-turn';
  }

  const cash = stat('Cash', formatMoney(state.player.cash), state.player.cash < 0 ? 'negative' : '');
  cash.dataset.testid = 'cash';
  const season = stat('Season', formatDate(state.date, controller.data));
  season.dataset.testid = 'season';

  return el(
    'header',
    'top-bar',
    el('div', 'stats', season, cash, stat('Last season', netText, netClass), stat('Reputation', String(state.player.reputation))),
    end,
  );
}
