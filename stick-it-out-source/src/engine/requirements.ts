// Everything you still lack for something, spelled out in one go:
// "Smarts 6/8, Charm 3/6 and the laptop".
import { STAT_IDS, type GameData, type Stats } from './dataTypes';
import { findItem, hasItem, itemName } from './items';
import type { GameState } from './types';

/** Each unmet requirement as a short label, stats first, then the item. */
export function missingList(state: GameState, data: GameData, requires: Partial<Stats> | undefined, needsItem?: string): string[] {
  const out: string[] = [];
  for (const stat of STAT_IDS) {
    const need = requires?.[stat];
    if (need !== undefined && state.stats[stat] < need) {
      out.push(`${data.messages.statNames[stat]} ${state.stats[stat]}/${need}`);
    }
  }
  if (needsItem && !hasItem(state, data, needsItem)) {
    const item = findItem(data, needsItem);
    out.push(`the ${item ? itemName(item) : needsItem}`);
  }
  return out;
}

/** The list joined into a phrase, or null when nothing is missing. */
export function needsText(state: GameState, data: GameData, requires: Partial<Stats> | undefined, needsItem?: string): string | null {
  return joinList(missingList(state, data, requires, needsItem));
}

export function joinList(parts: string[]): string | null {
  if (parts.length === 0) return null;
  if (parts.length === 1) return parts[0]!;
  return `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`;
}
