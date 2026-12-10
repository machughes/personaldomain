// Shops in a place panel (things for sale), and the list of your stuff at home.
import type { Action } from '../engine/actions';
import { STAT_IDS, type GameData, type Item } from '../engine/dataTypes';
import { missingList } from '../engine/requirements';
import { buyBlocker, findItem, hasItem, itemPrice, itemsAt } from '../engine/items';
import { money } from '../engine/text';
import type { GameState } from '../engine/types';
import { actionButton, escapeHtml } from './widgets';

export function shopSection(placeId: string, state: GameState, data: GameData, run: (a: Action) => void): HTMLElement[] {
  return itemsAt(data, placeId).map((item) => {
    const owned = hasItem(state, data, item.id);
    const missing = owned ? [] : missingList(state, data, item.requires);
    const lock = missing.length > 0 ? `🔒 needs ${missing.join(' · ')}` : '';
    const price = owned ? (state.owned.includes(item.id) ? '✓ yours' : '✓ you have better') : priceLabel(state, data, item);
    const detail = [lock, price, itemEffect(item, data)].filter(Boolean).join(' · ');
    const b = actionButton(`Buy: ${item.name}`, detail, buyBlocker(state, data, item), () => run({ type: 'buy', item: item.id }));
    b.title = b.title || item.blurb;
    if (owned) b.classList.add('owned');
    return b;
  });
}

/** "$120", or "$108 (karma −10%)" when karma moves the price. */
function priceLabel(state: GameState, data: GameData, item: Item): string {
  const price = itemPrice(state, data, item);
  if (price === item.price) return `$${money(price)}`;
  const pct = Math.round(((price - item.price) / item.price) * 100);
  return `$${money(price)} (karma ${pct > 0 ? '+' : '−'}${Math.abs(pct)}%)`;
}

/** What owning the item does, in a few words. */
export function itemEffect(item: Item, data: GameData): string {
  if (item.minutesPerTile !== undefined) {
    const walk = data.balance.movement.walk.minutesPerTile;
    return `${Math.round((walk / item.minutesPerTile) * 10) / 10}× walking speed, no energy`;
  }
  if (item.maxEnergy !== undefined) return `+${item.maxEnergy} max energy`;
  if (item.sleepXp) {
    return STAT_IDS.filter((s) => item.sleepXp?.[s])
      .map((s) => `+${item.sleepXp![s]} ${data.messages.statNames[s]} XP each night`)
      .join(', ');
  }
  const unlocks = [
    ...data.careers.filter((c) => c.needsItem === item.id).map((c) => c.name),
    ...data.careers.flatMap((c) => c.ranks.filter((r) => r.needsItem === item.id).map((r) => `${r.title} rank`)),
    ...data.activities.filter((a) => a.needsItem === item.id).map((a) => a.name),
  ];
  return unlocks.length > 0 ? `unlocks ${unlocks.join(', ')}` : '';
}

/** "Your stuff" box for the home panel. */
export function homeStuff(state: GameState, data: GameData): HTMLElement | null {
  const items = state.owned.map((id) => findItem(data, id)).filter((i): i is Item => i !== undefined);
  if (items.length === 0) return null;
  const box = document.createElement('div');
  box.className = 'stuff';
  box.innerHTML = `<p class="stuff-title">Your stuff</p><ul>${items
    .map((i) => `<li><b>${escapeHtml(i.name)}</b> · ${escapeHtml(itemEffect(i, data))}</li>`)
    .join('')}</ul>`;
  return box;
}
