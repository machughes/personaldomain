// Properties: buy a house, rent piles up in its mailbox each month, walk
// over to collect it, renovate once for more rent, or hire a manager who
// deposits rent for you minus a cut. No tenants, no evictions.
import { effortBlocker, placeBlocker } from './blockers';
import type { GameData, Property } from './dataTypes';
import { message, money } from './text';
import type { ActionResult, GameState, Holding } from './types';

export const REALTY = 'realty';

export function findProperty(data: GameData, id: string): Property | undefined {
  return data.properties.find((p) => p.id === id);
}

export function propertyName(data: GameData, id: string): string {
  return data.places.find((p) => p.id === id)?.name ?? id;
}

/** On the market: your cash has at some point reached its listAt, and Vic isn't sitting on it. */
export function isListed(state: GameState, data: GameData, property: Property): boolean {
  if (state.peakCash < property.listAt) return false;
  const vicDay = state.vic.houses[property.id];
  return vicDay === undefined || state.day - vicDay >= data.balance.vic.resaleDays;
}

/** The asking price: Vic resells at a markup. */
export function propertyPrice(state: GameState, data: GameData, property: Property): number {
  return state.vic.houses[property.id] === undefined ? property.price : Math.round(property.price * data.balance.vic.markup);
}

/** Monthly rent, including a renovation. */
export function rentOf(property: Property, holding: Holding | undefined): number {
  return property.rent + (holding?.renovated ? property.renovation.rent : 0);
}

/** Buy at the property's door or at the realty office. */
export function buyPropertyBlocker(state: GameState, data: GameData, property: Property): string | null {
  const name = propertyName(data, property.id);
  if (state.properties[property.id]) return message(data, 'propertyOwned', { name });
  const atRealty = placeBlocker(state, data, REALTY) === null;
  if (!atRealty) {
    const where = placeBlocker(state, data, property.id);
    if (where) return where;
  }
  const vicDay = state.vic.houses[property.id];
  if (vicDay !== undefined && !isListed(state, data, property)) {
    return message(data, 'vicHolding', { name, days: data.balance.vic.resaleDays - (state.day - vicDay) });
  }
  if (!isListed(state, data, property)) return message(data, 'propertyNotListed', { name });
  const price = propertyPrice(state, data, property);
  if (state.cash < price) return message(data, 'needCash', { amount: money(price), cash: money(state.cash) });
  return effortBlocker(state, data, data.balance.properties.buyMinutes, 0);
}

export function buyProperty(state: GameState, data: GameData, id: string): ActionResult {
  const property = findProperty(data, id);
  if (!property) return { ok: false, error: message(data, 'unknownItem') };
  const blocker = buyPropertyBlocker(state, data, property);
  if (blocker) return { ok: false, error: blocker };
  const holding: Holding = { mailbox: 0, renovated: false };
  const price = propertyPrice(state, data, property);
  const { [id]: _fromVic, ...vicHouses } = state.vic.houses;
  const messages = [message(data, 'propertyBought', { name: propertyName(data, id), amount: money(price) })];
  if (_fromVic !== undefined) messages.push(message(data, 'boughtFromVic'));
  // Your first house gets you noticed by Vic Rentmore.
  if (!state.vic.active) messages.push(message(data, 'vicArrives'));
  return {
    ok: true,
    state: {
      ...state,
      vic: { ...state.vic, active: true, houses: vicHouses },
      cash: state.cash - price,
      minute: state.minute + data.balance.properties.buyMinutes,
      properties: { ...state.properties, [id]: holding },
    },
    messages,
  };
}

/** Owned and standing at its door, or why not. */
function ownerBlocker(state: GameState, data: GameData, id: string): string | null {
  const where = placeBlocker(state, data, id);
  if (where) return where;
  if (!state.properties[id]) return message(data, 'notYourProperty', { name: propertyName(data, id) });
  return null;
}

export function collectBlocker(state: GameState, data: GameData, id: string): string | null {
  const owner = ownerBlocker(state, data, id);
  if (owner) return owner;
  if ((state.properties[id]?.mailbox ?? 0) <= 0) return message(data, 'mailboxEmpty', { name: propertyName(data, id) });
  return effortBlocker(state, data, data.balance.properties.collectMinutes, 0);
}

export function collectRent(state: GameState, data: GameData, id: string): ActionResult {
  const blocker = collectBlocker(state, data, id);
  if (blocker) return { ok: false, error: blocker };
  const holding = state.properties[id]!;
  return {
    ok: true,
    state: {
      ...state,
      cash: state.cash + holding.mailbox,
      minute: state.minute + data.balance.properties.collectMinutes,
      properties: { ...state.properties, [id]: { ...holding, mailbox: 0 } },
    },
    messages: [message(data, 'rentCollected', { name: propertyName(data, id), amount: money(holding.mailbox) })],
  };
}

export function renovateBlocker(state: GameState, data: GameData, property: Property): string | null {
  const owner = ownerBlocker(state, data, property.id);
  if (owner) return owner;
  if (state.properties[property.id]?.renovated) return message(data, 'alreadyRenovated', { name: propertyName(data, property.id) });
  const cost = property.renovation.cost;
  if (state.cash < cost) return message(data, 'needCash', { amount: money(cost), cash: money(state.cash) });
  return effortBlocker(state, data, data.balance.properties.renovateMinutes, 0);
}

export function renovate(state: GameState, data: GameData, id: string): ActionResult {
  const property = findProperty(data, id);
  if (!property) return { ok: false, error: message(data, 'unknownItem') };
  const blocker = renovateBlocker(state, data, property);
  if (blocker) return { ok: false, error: blocker };
  const holding = state.properties[id]!;
  const { renovation } = property;
  return {
    ok: true,
    state: {
      ...state,
      cash: state.cash - renovation.cost,
      minute: state.minute + data.balance.properties.renovateMinutes,
      properties: { ...state.properties, [id]: { ...holding, renovated: true } },
    },
    messages: [message(data, 'renovated', { text: renovation.text, name: propertyName(data, id), amount: money(renovation.rent) })],
  };
}

export function managerBlocker(state: GameState, data: GameData): string | null {
  const where = placeBlocker(state, data, REALTY);
  if (where) return where;
  if (state.manager) return message(data, 'managerAlready');
  if (Object.keys(state.properties).length === 0) return message(data, 'needProperty');
  const { fee, hireMinutes } = data.balance.properties.manager;
  if (state.cash < fee) return message(data, 'needCash', { amount: money(fee), cash: money(state.cash) });
  return effortBlocker(state, data, hireMinutes, 0);
}

export function hireManager(state: GameState, data: GameData): ActionResult {
  const blocker = managerBlocker(state, data);
  if (blocker) return { ok: false, error: blocker };
  const { fee, hireMinutes, cut } = data.balance.properties.manager;
  return {
    ok: true,
    state: { ...state, cash: state.cash - fee, minute: state.minute + hireMinutes, manager: true },
    messages: [message(data, 'managerHired', { percent: Math.round(cut * 100) })],
  };
}

/** Rent day (the 1st of each month): into the mailboxes, or straight to you through the manager. */
export function payRent(state: GameState, data: GameData): { state: GameState; messages: string[] } {
  const ids = Object.keys(state.properties);
  if (ids.length === 0) return { state, messages: [] };
  let total = 0;
  const properties = { ...state.properties };
  for (const id of ids) {
    const property = findProperty(data, id);
    const holding = properties[id]!;
    if (!property) continue;
    const rent = rentOf(property, holding);
    total += rent;
    if (!state.manager) properties[id] = { ...holding, mailbox: holding.mailbox + rent };
  }
  if (!state.manager) {
    return { state: { ...state, properties }, messages: [message(data, 'rentToMailboxes', { amount: money(total) })] };
  }
  const { cut } = data.balance.properties.manager;
  const paid = Math.round(total * (1 - cut));
  return {
    state: { ...state, cash: state.cash + paid },
    messages: [message(data, 'rentFromManager', { amount: money(paid), percent: Math.round(cut * 100) })],
  };
}
