// Unlocks and tiers. Reputation and unlock processing arrive in Milestones 6-7.
import type { GameData, PropertyTypeData } from './dataTypes';
import type { GameState } from './types';

/** The lowest locked tier's property type (its unlock rule is the next goal), or null if all are open. */
export function nextTierGoal(state: GameState, data: GameData): PropertyTypeData | null {
  const locked = data.properties
    .filter((p) => !state.player.unlockedTiers.includes(p.tier))
    .sort((a, b) => a.tier - b.tier);
  return locked[0] ?? null;
}
