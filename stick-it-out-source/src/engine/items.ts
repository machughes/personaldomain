// Things you can buy: vehicles, beds, home gear and computers. Each item fills
// a slot; owning a better item in a slot counts as owning the lesser ones.
import { effortBlocker, placeBlocker } from './blockers';
import { STAT_IDS, type Effects, type GameData, type Item, type ItemSlot } from './dataTypes';
import { needsText } from './requirements';
import { message, money } from './text';
import type { ActionResult, GameState } from './types';

export function findItem(data: GameData, id: string): Item | undefined {
  return data.items.find((i) => i.id === id);
}

export function itemsAt(data: GameData, placeId: string): Item[] {
  return data.items.filter((i) => i.place === placeId);
}

/** Lower-case item name for use mid-sentence. */
export function itemName(item: Item): string {
  return item.name.charAt(0).toLowerCase() + item.name.slice(1);
}

/** The item you own in a slot, if any. */
export function ownedInSlot(state: GameState, data: GameData, slot: ItemSlot): Item | undefined {
  return state.owned.map((id) => findItem(data, id)).find((i) => i?.slot === slot);
}

/** True if you own this item or a better one in its slot. */
export function hasItem(state: GameState, data: GameData, id: string): boolean {
  const item = findItem(data, id);
  if (!item) return false;
  const mine = ownedInSlot(state, data, item.slot);
  return mine !== undefined && mine.tier >= item.tier;
}

/** The "you'll need the laptop" message, or null if there's nothing needed or you have it. */
export function itemBlocker(state: GameState, data: GameData, needs: string | undefined): string | null {
  if (!needs || hasItem(state, data, needs)) return null;
  const item = findItem(data, needs);
  return message(data, 'needItem', { item: item ? itemName(item) : needs });
}

/** Shopkeepers like nice people: good karma knocks up to balance.karmaPrices off, bad karma adds it. */
export function itemPrice(state: GameState, data: GameData, item: Item): number {
  const { karma, karmaPrices } = data.balance;
  const lean = state.karma >= 0 ? state.karma / karma.max : -state.karma / karma.min;
  return Math.max(1, Math.round(item.price * (1 - lean * karmaPrices)));
}

export function buyBlocker(state: GameState, data: GameData, item: Item): string | null {
  const where = placeBlocker(state, data, item.place);
  if (where) return where;
  if (hasItem(state, data, item.id)) {
    const mine = ownedInSlot(state, data, item.slot) ?? item;
    return message(data, 'alreadyOwn', { item: itemName(mine) });
  }
  const need = needsText(state, data, item.requires);
  if (need) return message(data, 'needStat', { need });
  const price = itemPrice(state, data, item);
  if (state.cash < price) return message(data, 'needCash', { amount: money(price), cash: money(state.cash) });
  return effortBlocker(state, data, data.balance.shopping.buyMinutes, 0);
}

export function buyItem(state: GameState, data: GameData, itemId: string): ActionResult {
  const item = findItem(data, itemId);
  if (!item) return { ok: false, error: message(data, 'unknownItem') };
  const blocker = buyBlocker(state, data, item);
  if (blocker) return { ok: false, error: blocker };

  const old = ownedInSlot(state, data, item.slot);
  const price = itemPrice(state, data, item);
  const messages = [message(data, 'bought', { item: itemName(item), amount: money(price) })];
  if (old) messages.push(message(data, 'replaced', { item: itemName(old) }));
  const bonus = (item.maxEnergy ?? 0) - (old?.maxEnergy ?? 0);
  const next: GameState = {
    ...state,
    cash: state.cash - price,
    minute: state.minute + data.balance.shopping.buyMinutes,
    owned: [...state.owned.filter((id) => id !== old?.id), item.id],
    maxEnergy: state.maxEnergy + bonus,
    energy: state.energy + Math.max(0, bonus),
  };
  return { ok: true, state: next, messages };
}

/** XP from everything at home that trains you overnight. */
export function overnightXp(state: GameState, data: GameData): Effects {
  const fx: Effects = {};
  for (const id of state.owned) {
    const gear = findItem(data, id)?.sleepXp;
    if (!gear) continue;
    for (const stat of STAT_IDS) if (gear[stat]) fx[stat] = (fx[stat] ?? 0) + gear[stat]!;
  }
  return fx;
}
