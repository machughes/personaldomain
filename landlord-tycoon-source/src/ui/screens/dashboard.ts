// Home base: the building, its people, the mortgage, the next goal, and last month.
import { netWorth } from '../../engine/finance';
import { nextTierGoal } from '../../engine/progression';
import { formatMoney } from '../../engine/text';
import { previewMonth } from '../../engine/turn';
import type { GameState, Property } from '../../engine/types';
import type { Controller } from '../app';
import { figure, renderMortgagePanel } from '../components/mortgagePanel';
import { renderUnitCard } from '../components/tenantCard';
import { el } from '../dom';

function propertyPanel(state: GameState, property: Property, controller: Controller): HTMLElement {
  const { data } = controller;
  const hood = data.neighborhoods.neighborhoods.find((n) => n.id === property.location);
  const type = data.properties.find((t) => t.id === property.typeId);
  const units = el('div', 'unit-grid', ...property.units.map((u) => renderUnitCard(state, u, data)));
  return el(
    'section',
    'panel',
    el('h2', '', property.name),
    el('p', 'muted', `${type?.name ?? ''} in ${hood?.name ?? property.location} · worth ${formatMoney(property.currentValue)}`),
    hood && el('p', 'flavor', hood.description),
    units,
  );
}

function goalPanel(state: GameState, controller: Controller): HTMLElement | null {
  const goal = nextTierGoal(state, controller.data);
  if (!goal) return null;
  const worth = netWorth(state);
  const pct = Math.max(0, Math.min(100, (worth / goal.unlock.netWorth) * 100));
  const bar = el('div', 'progress goal', el('div', 'progress-fill'));
  (bar.firstChild as HTMLElement).style.width = `${pct.toFixed(2)}%`;
  const rep = goal.unlock.reputation > 0 ? ` and ${goal.unlock.reputation} reputation` : '';
  return el(
    'section',
    'panel',
    el('h2', '', `Next: ${goal.name}s`),
    el('div', 'figures', figure('Net worth', formatMoney(worth)), figure('Needed', formatMoney(goal.unlock.netWorth))),
    bar,
    el('p', 'muted small', `${goal.name}s unlock at ${formatMoney(goal.unlock.netWorth)} net worth${rep}. ${goal.description}`),
  );
}

function monthPanel(state: GameState, controller: Controller): HTMLElement {
  const last = state.history.at(-1);
  const coming = previewMonth(state, controller.data);
  return el(
    'section',
    'panel',
    el('h2', '', last ? 'Last month' : 'Your first month'),
    last
      ? el('div', '', el('p', 'headline', last.headline), el('div', 'figures',
          figure('In', formatMoney(last.income)),
          figure('Out', formatMoney(last.expenses)),
          figure('Net', `${last.net >= 0 ? '+' : ''}${formatMoney(last.net)}`),
        ))
      : el('p', 'muted', 'Nothing has happened yet. Press End Month when you are ready.'),
    coming.length > 0 && el('h3', '', 'Coming up'),
    coming.length > 0 && el('ul', 'teaser', ...coming.map((t) => el('li', '', t))),
  );
}

export function renderDashboard(state: GameState, controller: Controller): DocumentFragment {
  const frag = document.createDocumentFragment();
  frag.append(monthPanel(state, controller));
  for (const p of state.properties) frag.append(propertyPanel(state, p, controller));
  for (const loan of state.player.loans) frag.append(renderMortgagePanel(state, loan, controller));
  const goal = goalPanel(state, controller);
  if (goal) frag.append(goal);
  return frag;
}
