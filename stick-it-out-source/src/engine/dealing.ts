// The dealer path, cartoon-style: buy candy-ish contraband from Nickels in the
// alley after dark, sell it at spots around town for whatever the day's price is.
// Every sale adds heat and costs karma; heat brings busts, and a sale can go
// wrong and turn into a street fight.
import { effortBlocker, placeBlocker } from './blockers';
import { formatClock } from './calendar';
import type { GameData } from './dataTypes';
import { clamp } from './effects';
import { beginFight, pickOpponent } from './fights';
import { Rng } from './rng';
import { wakeAtHome } from './sleep';
import { placeAtDoor } from './town';
import type { Product, Spot } from './streetTypes';
import { message, money } from './text';
import type { ActionResult, GameState } from './types';

export function findProduct(data: GameData, id: string): Product | undefined {
  return data.dealing.products.find((p) => p.id === id);
}

export function spotAt(data: GameData, place: string): Spot | undefined {
  return data.dealing.spots.find((s) => s.place === place);
}

export function carrying(state: GameState): number {
  return Object.values(state.stash).reduce((sum, n) => sum + n, 0);
}

/** Why Nickels won't sell to you right now, or null. */
export function contactBlocker(state: GameState, data: GameData): string | null {
  const where = placeBlocker(state, data, data.dealing.contact);
  if (where) return where;
  const d = data.balance.dealing;
  if (state.minute < d.contactHour * 60) return message(data, 'contactNotYet', { time: formatClock(d.contactHour * 60) });
  if (state.karma > d.maxKarma) return message(data, 'contactRefuses');
  return null;
}

export function buyStashBlocker(state: GameState, data: GameData, product: Product, qty: number): string | null {
  const contact = contactBlocker(state, data);
  if (contact) return contact;
  const room = data.balance.dealing.carry - carrying(state);
  if (room <= 0 || qty > room) return message(data, 'pocketsFull', { carry: data.balance.dealing.carry });
  const cost = product.cost * qty;
  if (state.cash < cost) return message(data, 'needCash', { amount: money(cost), cash: money(state.cash) });
  return effortBlocker(state, data, data.balance.dealing.buyMinutes, 0);
}

export function buyStash(state: GameState, data: GameData, id: string, qty: number): ActionResult {
  const product = findProduct(data, id);
  if (!product || !Number.isInteger(qty) || qty < 1) return { ok: false, error: message(data, 'unknownItem') };
  const blocker = buyStashBlocker(state, data, product, qty);
  if (blocker) return { ok: false, error: blocker };
  const cost = product.cost * qty;
  return {
    ok: true,
    state: {
      ...state,
      cash: state.cash - cost,
      minute: state.minute + data.balance.dealing.buyMinutes,
      stash: { ...state.stash, [id]: (state.stash[id] ?? 0) + qty },
    },
    messages: [message(data, 'stashBought', { qty, name: product.name, amount: money(cost) })],
  };
}

/** What one unit sells for here today: street price × the spot's taste × today's market × your Charm. */
export function sellPrice(state: GameState, data: GameData, spot: Spot, product: Product): number {
  const d = data.balance.dealing;
  const today = state.market[spot.place]?.[product.id] ?? 1;
  const charm = 1 + Math.min(d.charmCap, state.stats.charm * d.charmPerLevel);
  return Math.round(product.street * (spot.bias[product.id] ?? 1) * today * charm);
}

export function sellBlocker(state: GameState, data: GameData, place: string, product: Product): string | null {
  const where = placeBlocker(state, data, place);
  if (where) return where;
  if (!spotAt(data, place)) return message(data, 'notASpot');
  if ((state.stash[product.id] ?? 0) <= 0) return message(data, 'nothingToSell', { name: product.name });
  return effortBlocker(state, data, data.balance.dealing.sellMinutes, 0);
}

/** Sells everything of one product at this spot, then rolls for trouble. */
export function sellStash(state: GameState, data: GameData, id: string): ActionResult {
  const product = findProduct(data, id);
  const place = placeAtDoor(data.town, state.x, state.y) ?? '';
  const spot = spotAt(data, place);
  if (!product) return { ok: false, error: message(data, 'unknownItem') };
  const blocker = sellBlocker(state, data, place, product);
  if (blocker || !spot) return { ok: false, error: blocker ?? message(data, 'notASpot') };
  const d = data.balance.dealing;
  const { karma } = data.balance;
  const qty = state.stash[id]!;
  const earned = sellPrice(state, data, spot, product) * qty;
  const { [id]: _sold, ...stash } = state.stash;
  const heat = state.heat + product.heat * qty;
  const rng = new Rng(state.rngState);
  let next: GameState = {
    ...state,
    stash,
    heat,
    cash: state.cash + earned,
    karma: clamp(state.karma + d.karmaPerSale, karma.min, karma.max),
    minute: state.minute + d.sellMinutes,
  };
  const messages = [message(data, 'stashSold', { qty, name: product.name, amount: money(earned) })];

  if (rng.chance(heat * d.bustPerHeat)) {
    const fine = d.fineBase + heat * d.finePerHeat;
    const jailed = heat >= d.jailHeat;
    messages.push(message(data, 'busted', { amount: money(fine) }));
    if (carrying(next) > 0) messages.push(message(data, 'stashSeized'));
    next = { ...next, rngState: rng.getState(), cash: next.cash - fine, stash: {}, heat: d.heatAfterBust };
    if (jailed) return wakeAtHome(next, data, [...messages, message(data, 'jailed')]);
    return { ok: true, state: next, messages };
  }
  if (rng.chance(d.muggingChance)) {
    const opponent = pickOpponent(data, rng, 'street', state.stats.strength);
    next = beginFight({ ...next, rngState: rng.getState() }, opponent, 'street');
    return { ok: true, state: next, messages: [...messages, opponent.intro] };
  }
  return { ok: true, state: { ...next, rngState: rng.getState() }, messages };
}

/** Overnight: heat cools off and each spot's prices move. Uses the caller's rng. */
export function overnightStreet(state: GameState, data: GameData, rng: Rng): GameState {
  const swing = data.balance.dealing.marketSwing;
  const market: GameState['market'] = {};
  for (const spot of data.dealing.spots) {
    market[spot.place] = {};
    for (const p of data.dealing.products) market[spot.place]![p.id] = Math.round(rng.range(1 - swing, 1 + swing) * 100) / 100;
  }
  return { ...state, market, heat: Math.max(0, state.heat - data.balance.dealing.heatDecay) };
}
