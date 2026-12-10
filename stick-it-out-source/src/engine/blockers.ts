// Shared "why not?" checks for activities, jobs and shops.
import { formatClock, minutesLeft } from './calendar';
import type { GameData } from './dataTypes';
import { message } from './text';
import { placeAtDoor } from './town';
import type { GameState } from './types';

/** Why you can't be at work or play at this place right now, or null. Shared with jobs. */
export function placeBlocker(state: GameState, data: GameData, placeId: string): string | null {
  const place = data.places.find((p) => p.id === placeId);
  if (!place) return message(data, 'unknownActivity');
  if (placeAtDoor(data.town, state.x, state.y) !== place.id) return message(data, 'notHere', { place: place.name });
  if (!place.open) return message(data, 'closed', { place: place.name });
  return null;
}

/** Why there isn't time or energy for something, or null. Shared with jobs. */
export function effortBlocker(state: GameState, data: GameData, minutes: number, energy: number): string | null {
  if (energy > 0 && state.energy < energy) return message(data, 'tooTired');
  if (minutesLeft(state.minute, data.balance.clock) < minutes) {
    return message(data, 'tooLate', { time: formatClock(data.balance.clock.dayEndHour * 60) });
  }
  return null;
}
