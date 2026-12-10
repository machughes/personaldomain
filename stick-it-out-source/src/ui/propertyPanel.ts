// Property panels: a house's own panel (buy, collect rent, renovate) and the
// realty office (every listing, plus hiring the property manager).
import type { Action } from '../engine/actions';
import type { GameData, Property } from '../engine/dataTypes';
import {
  buyPropertyBlocker, collectBlocker, findProperty, isListed, managerBlocker, propertyName, REALTY,
  renovateBlocker, rentOf,
} from '../engine/properties';
import { money } from '../engine/text';
import type { GameState } from '../engine/types';
import { actionButton, escapeHtml } from './widgets';

type Run = (a: Action) => void;

export function propertySection(placeId: string, state: GameState, data: GameData, run: Run): HTMLElement[] {
  if (placeId === REALTY) return realty(state, data, run);
  const property = findProperty(data, placeId);
  return property ? house(property, state, data, run) : [];
}

function note(text: string): HTMLElement {
  const p = document.createElement('p');
  p.className = 'panel-note';
  p.textContent = text;
  return p;
}

function house(property: Property, state: GameState, data: GameData, run: Run): HTMLElement[] {
  const id = property.id;
  const holding = state.properties[id];
  if (!holding) {
    if (!isListed(state, property)) return [note('Not for sale right now. Someone lives here, probably.')];
    const buy = actionButton(`Buy for $${money(property.price)}`, saleDetail(property), buyPropertyBlocker(state, data, property), () =>
      run({ type: 'buyProperty', property: id }),
    );
    buy.classList.add('primary');
    return [note('🪧 For sale.'), buy];
  }
  const rent = rentOf(property, holding);
  const out: HTMLElement[] = [note(`🔑 Yours · $${money(rent)} a month in rent${state.manager ? ' · managed by Marge' : ''}`)];
  const collect = actionButton(
    `Collect rent: $${money(holding.mailbox)}`,
    holding.mailbox > 0 ? '📬 empty the mailbox' : 'mailbox empty · rent arrives on the 1st',
    collectBlocker(state, data, id),
    () => run({ type: 'collectRent', property: id }),
  );
  if (holding.mailbox > 0) collect.classList.add('primary');
  out.push(collect);
  if (!holding.renovated) {
    const { cost, rent: extra } = property.renovation;
    out.push(actionButton(`Renovate for $${money(cost)}`, `+$${money(extra)} rent a month`, renovateBlocker(state, data, property), () =>
      run({ type: 'renovate', property: id }),
    ));
  } else {
    out.push(note('✨ Renovated.'));
  }
  return out;
}

/** "$110/month · pays for itself in about 16 months" */
function saleDetail(property: Property): string {
  return `$${money(property.rent)} a month in rent · pays for itself in about ${Math.round(property.price / property.rent)} months`;
}

function realty(state: GameState, data: GameData, run: Run): HTMLElement[] {
  const out: HTMLElement[] = [];
  const owned = Object.keys(state.properties);
  if (owned.length > 0) {
    const monthly = owned.reduce((sum, id) => {
      const p = findProperty(data, id);
      return sum + (p ? rentOf(p, state.properties[id]) : 0);
    }, 0);
    const waiting = owned.reduce((sum, id) => sum + (state.properties[id]?.mailbox ?? 0), 0);
    out.push(note(`You own ${owned.length} ${owned.length === 1 ? 'property' : 'properties'}: $${money(monthly)} a month` +
      (waiting > 0 ? ` · $${money(waiting)} waiting in mailboxes` : '')));
  }
  for (const property of data.properties) {
    const name = propertyName(data, property.id);
    const holding = state.properties[property.id];
    if (holding) {
      out.push(actionButton(name, `🔑 yours · 📬 $${money(holding.mailbox)} in the mailbox`, 'Already yours', () => {}));
      out.at(-1)!.classList.add('owned');
    } else if (!isListed(state, property)) {
      out.push(actionButton(name, `🔒 listed once you've had $${money(property.listAt)}`, 'Not on the market yet', () =>
        run({ type: 'buyProperty', property: property.id }),
      ));
    } else {
      out.push(actionButton(`Buy ${name}: $${money(property.price)}`, saleDetail(property), buyPropertyBlocker(state, data, property), () =>
        run({ type: 'buyProperty', property: property.id }),
      ));
    }
  }
  const { fee, cut } = data.balance.properties.manager;
  if (state.manager) {
    out.push(note(`🧾 Marge manages your properties and keeps ${Math.round(cut * 100)}% of the rent.`));
  } else {
    out.push(actionButton(
      `Hire a property manager: $${money(fee)}`,
      `rent comes straight to you, no walking · she keeps ${Math.round(cut * 100)}%`,
      managerBlocker(state, data),
      () => run({ type: 'hireManager' }),
    ));
  }
  return out;
}

/** A short HUD chip: "🏠 2 · 📬 $320". */
export function propertyChip(state: GameState): string {
  const owned = Object.values(state.properties);
  if (owned.length === 0) return '';
  const waiting = owned.reduce((sum, h) => sum + h.mailbox, 0);
  const mail = waiting > 0 ? ` · 📬 $${money(waiting)}` : '';
  return `<span class="hud-props" title="Properties you own${waiting > 0 ? ', and rent waiting in their mailboxes' : ''}">🏠 ${owned.length}${escapeHtml(mail)}</span>`;
}
