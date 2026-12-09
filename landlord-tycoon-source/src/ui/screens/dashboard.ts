// Home base: what's coming, each building (scene + people), the tax jar,
// the market or next goal, and the mortgages.
import { turnsUntilYearEnd } from '../../engine/calendar';
import { makeMortgage, netWorth, totalPropertyTax } from '../../engine/finance';
import { nextTierGoal } from '../../engine/progression';
import { findNeighborhood, findType, purchaseTerms } from '../../engine/properties';
import { formatMoney } from '../../engine/text';
import { previewTurn } from '../../engine/turn';
import type { GameState, Listing, Property } from '../../engine/types';
import type { Controller } from '../app';
import { figure, renderMortgagePanel } from '../components/mortgagePanel';
import { renderUnitCard } from '../components/tenantCard';
import { button, el } from '../dom';

function progress(pct: number, className = ''): HTMLElement {
  const bar = el('div', `progress ${className}`.trim(), el('div', 'progress-fill'));
  (bar.firstChild as HTMLElement).style.width = `${Math.max(0, Math.min(100, pct)).toFixed(2)}%`;
  return bar;
}

function propertyPanel(state: GameState, property: Property, controller: Controller): HTMLElement {
  const { data } = controller;
  const hood = findNeighborhood(data, property.location);
  const type = findType(data, property.typeId);
  const units = el('div', 'unit-grid', ...property.units.map((u) => renderUnitCard(state, property, u, controller)));
  const hasVacancy = property.units.some((u) => !u.tenantId);
  return el(
    'section',
    `panel property${hasVacancy ? ' wide' : ''}`,
    controller.scene(property).el,
    el('h2', '', property.name),
    el('p', 'muted', `${type.name} in ${hood.name} · worth ${formatMoney(property.currentValue)}`),
    el('p', 'flavor', hood.description),
    units,
  );
}

function comingUpPanel(state: GameState, controller: Controller): HTMLElement {
  const last = state.history.at(-1);
  const coming = previewTurn(state, controller.data);
  return el(
    'section',
    'panel',
    el('h2', '', last ? 'Last season' : 'Your first season'),
    last
      ? el('div', '', el('p', 'headline', last.headline), el('div', 'figures',
          figure('In', formatMoney(last.income)),
          figure('Out', formatMoney(last.expenses)),
          figure('Net', `${last.net >= 0 ? '+' : ''}${formatMoney(last.net)}`),
        ))
      : el('p', 'muted', 'Nothing has happened yet. Press End Season when you are ready.'),
    coming.length > 0 && el('h3', '', 'Coming up'),
    coming.length > 0 && el('ul', 'teaser', ...coming.map((t) => el('li', '', t))),
  );
}

function taxJarPanel(state: GameState, controller: Controller): HTMLElement {
  const { data } = controller;
  const bill = totalPropertyTax(state, data);
  const left = turnsUntilYearEnd(state.date, data);
  const lastSeason = data.seasons.at(-1)?.name ?? '';
  const cash = state.player.cash;
  const covered = bill > 0 ? (cash / bill) * 100 : 100;
  const when = left === 1 ? `Due at the end of this ${lastSeason.toLowerCase()}.` : `Due at the end of ${lastSeason} (${left} seasons from now).`;
  const status =
    cash >= bill
      ? el('p', 'positive small', 'Your cash covers it. Try to keep it that way.')
      : el('p', 'negative small', `You're ${formatMoney(bill - cash)} short. Coming up short adds a late fee.`);
  return el(
    'section',
    'panel tax-jar',
    el('h2', '', '🫙 Property tax jar'),
    el('div', 'figures', figure('Yearly bill', formatMoney(bill)), figure('Your cash', formatMoney(cash))),
    progress(covered, cash >= bill ? 'tax ok' : 'tax short'),
    el('p', 'muted small', when),
    status,
  );
}

function listingCard(state: GameState, listing: Listing, controller: Controller): HTMLElement {
  const { data } = controller;
  const type = findType(data, listing.typeId);
  const hood = findNeighborhood(data, listing.location);
  const { downPayment, loan } = purchaseTerms(listing, data);
  const payment = makeMortgage('preview', '', loan, data.balance.purchase.termYears, data).paymentPerTurn;
  const rent = listing.units.reduce((s, u) => s + u.rent, 0);
  const maintenance = type.maintenancePerUnit * listing.units.length;
  const net = rent - payment - maintenance;
  const short = downPayment - state.player.cash;

  const buy = button(short > 0 ? `You need ${formatMoney(short)} more` : `Buy for ${formatMoney(downPayment)} down`, 'primary', () => {
    const result = controller.buy(listing.id);
    if (!result.ok) buy.textContent = "You can't afford it yet";
  });
  buy.disabled = short > 0;
  buy.dataset.action = 'buy';
  const beds = listing.units.map((u) => `${u.bedrooms} bed`).join(', ');

  return el(
    'article',
    'listing',
    el('div', 'listing-head', el('strong', '', listing.name), el('span', 'tag', type.name)),
    el('p', 'muted small', `${hood.name} · ${beds} · ${type.description}`),
    el('div', 'figures',
      figure('Price', formatMoney(listing.price)),
      figure('Down payment', formatMoney(downPayment)),
      figure('Rent', `${formatMoney(rent)}/season`),
      figure('Mortgage', `${formatMoney(payment)}/season`),
    ),
    el('p', `small ${net >= 0 ? 'positive' : 'negative'}`, `After mortgage and maintenance (${formatMoney(maintenance)}): about ${net >= 0 ? '+' : ''}${formatMoney(net)} a season, plus it gains value every year.`),
    buy,
  );
}

function marketPanel(state: GameState, controller: Controller): HTMLElement | null {
  if (state.market.length === 0) return null;
  return el('section', 'panel market', el('h2', '', '🏷️ For sale'), ...state.market.map((l) => listingCard(state, l, controller)));
}

function goalPanel(state: GameState, controller: Controller): HTMLElement | null {
  const goal = nextTierGoal(state, controller.data);
  if (!goal) return null;
  const worth = netWorth(state);
  const rep = goal.unlock.reputation > 0 ? ` and ${goal.unlock.reputation} reputation` : '';
  return el(
    'section',
    'panel',
    el('h2', '', `🎯 Next: ${goal.name}s`),
    el('div', 'figures', figure('Net worth', formatMoney(worth)), figure('Needed', formatMoney(goal.unlock.netWorth))),
    progress((worth / goal.unlock.netWorth) * 100, 'goal'),
    el('p', 'muted small', `${goal.name}s unlock at ${formatMoney(goal.unlock.netWorth)} net worth${rep}. ${goal.description}`),
  );
}

/** Move-in day: what to do, and how many units still need someone. */
function moveInPanel(state: GameState, controller: Controller): HTMLElement {
  const units = state.properties.flatMap((p) => p.units);
  const filled = units.filter((u) => u.tenantId).length;
  const ready = filled === units.length;
  return el(
    'section',
    'panel move-in',
    el('h2', '', '📋 Move-in day'),
    el('p', '', controller.data.reports.story.moveInDay),
    el('div', 'figures', figure('Units filled', `${filled} of ${units.length}`)),
    progress((filled / units.length) * 100, 'goal'),
    el('p', ready ? 'positive small' : 'muted small', ready ? 'Everyone is in. Press Start when you are ready.' : 'Rent that is a smaller share of someone\'s income is more likely to be paid on time.'),
  );
}

export function renderDashboard(state: GameState, controller: Controller): DocumentFragment {
  const frag = document.createDocumentFragment();
  if (state.phase === 'setup') frag.append(moveInPanel(state, controller));
  for (const p of state.properties) frag.append(propertyPanel(state, p, controller));
  frag.append(...(state.phase === 'setup' ? [] : [comingUpPanel(state, controller)]), taxJarPanel(state, controller));
  const market = marketPanel(state, controller);
  if (market) frag.append(market);
  const goal = goalPanel(state, controller);
  if (goal) frag.append(goal);
  for (const loan of state.player.loans) frag.append(renderMortgagePanel(state, loan, controller));
  return frag;
}
