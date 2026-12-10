// Unlocks, tiers and the property market. Reputation arrives in Milestone 6.
import type { GameData, PropertyTypeData } from './dataTypes';
import { netWorth } from './finance';
import { findNeighborhood, findType, generateListing } from './properties';
import type { Rng } from './rng';
import { fillTemplate, formatMoney } from './text';
import type { GameState } from './types';

/** The lowest locked tier's property type (its unlock rule is the next goal), or null if all are open. */
export function nextTierGoal(state: GameState, data: GameData): PropertyTypeData | null {
  const locked = data.properties
    .filter((p) => !state.player.unlockedTiers.includes(p.tier))
    .sort((a, b) => a.tier - b.tier);
  return locked[0] ?? null;
}

/** Tiers whose types can be bought on the market: everything unlocked above the starting tier (1). */
function marketTypes(state: GameState, data: GameData): PropertyTypeData[] {
  const startTier = Math.min(...data.balance.startOptions.map((o) => findType(data, o.propertyTypeId).tier));
  return data.properties.filter((p) => p.tier > startTier && state.player.unlockedTiers.includes(p.tier));
}

export interface ProgressResult {
  state: GameState;
  notes: string[];
  banner: string | null;
}

/** Puts one listing up for each market type that has none, with a note per new listing. */
export function stockMarket(state: GameState, data: GameData, rng: Rng): ProgressResult {
  let next = state;
  const notes: string[] = [];
  for (const type of marketTypes(state, data)) {
    if (next.market.some((l) => l.typeId === type.id)) continue;
    const listing = generateListing(rng, data, next, type.id);
    next = {
      ...next,
      market: [...next.market, listing],
      counters: { ...next.counters, listing: next.counters.listing + 1 },
    };
    notes.push(
      fillTemplate(rng.pick(data.reports.notes.newListing), {
        typeName: type.name.toLowerCase(),
        neighborhood: findNeighborhood(data, listing.location).name,
        property: listing.name,
        price: formatMoney(listing.price),
      }),
    );
  }
  return { state: next, notes, banner: null };
}

/** Phase 8: unlocks every tier whose net worth and reputation thresholds are met, then lists what unlocked. */
export function checkUnlocks(state: GameState, data: GameData, rng: Rng): ProgressResult {
  const worth = netWorth(state);
  const newly = data.properties
    .filter((p) => !state.player.unlockedTiers.includes(p.tier))
    .filter((p) => worth >= p.unlock.netWorth && state.player.reputation >= p.unlock.reputation)
    .sort((a, b) => a.tier - b.tier);
  if (newly.length === 0) return { state, notes: [], banner: null };

  const tiers = [...new Set([...state.player.unlockedTiers, ...newly.map((p) => p.tier)])].sort((a, b) => a - b);
  const unlocked: GameState = { ...state, player: { ...state.player, unlockedTiers: tiers } };
  const stocked = stockMarket(unlocked, data, rng);
  return { ...stocked, banner: newly.at(-1)?.unlockText ?? null };
}
