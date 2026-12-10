// Vic Rentmore, rival landlord. Once you own a house he starts watching the
// market: each month he may snap up listed houses you haven't bought, then
// flips them back after a while at a markup. Beat him at the bar and he lies
// low for a month.
import type { GameData } from './dataTypes';
import { isListed, propertyName } from './properties';
import type { Rng } from './rng';
import { message } from './text';
import type { GameState } from './types';

/** On the 1st of the month: Vic shops for houses. Uses the caller's rng. */
export function vicBuys(state: GameState, data: GameData, rng: Rng): { state: GameState; messages: string[] } {
  if (!state.vic.active) return { state, messages: [] };
  const humbled = state.vic.lastFight >= 0 && state.day - state.vic.lastFight < data.balance.calendar.daysPerMonth;
  if (humbled) return { state, messages: [message(data, 'vicLyingLow')] };
  const houses = { ...state.vic.houses };
  const messages: string[] = [];
  for (const property of data.properties) {
    if (state.properties[property.id] || houses[property.id] !== undefined) continue;
    if (!isListed(state, data, property)) continue;
    if (!rng.chance(data.balance.vic.buyChance)) continue;
    houses[property.id] = state.day;
    messages.push(message(data, 'vicBought', { name: propertyName(data, property.id), days: data.balance.vic.resaleDays }));
  }
  return { state: { ...state, vic: { ...state.vic, houses } }, messages };
}
