// Doing things: every activity costs time and energy, may cost or pay cash,
// and may raise stats. You have to be standing at the place's door.
import { formatClock, minutesLeft } from './calendar';
import type { Activity, GameData } from './dataTypes';
import { applyEffects, missingStat } from './effects';
import { message, money } from './text';
import { placeAtDoor } from './town';
import type { ActionResult, GameState } from './types';

export { clamp } from './effects';

export function findActivity(data: GameData, id: string): Activity | undefined {
  return data.activities.find((a) => a.id === id);
}

export function activitiesAt(data: GameData, placeId: string): Activity[] {
  return data.activities.filter((a) => a.place === placeId);
}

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

/** Why the activity can't be done right now, or null if it can. */
export function activityBlocker(state: GameState, data: GameData, activity: Activity): string | null {
  const where = placeBlocker(state, data, activity.place);
  if (where) return where;
  const missing = missingStat(state, activity.requires ?? {});
  if (missing) return message(data, 'needStat', { amount: missing.amount, stat: data.messages.statNames[missing.stat] });
  if (activity.cash < 0 && state.cash < -activity.cash) {
    return message(data, 'needCash', { amount: money(-activity.cash), cash: money(state.cash) });
  }
  return effortBlocker(state, data, activity.minutes, activity.energy);
}

export function doActivity(state: GameState, data: GameData, activityId: string): ActionResult {
  const activity = findActivity(data, activityId);
  if (!activity) return { ok: false, error: message(data, 'unknownActivity') };
  const blocker = activityBlocker(state, data, activity);
  if (blocker) return { ok: false, error: blocker };

  const timed = { ...state, minute: state.minute + activity.minutes };
  const result = applyEffects(timed, data, { ...activity.gains, cash: activity.cash, energy: -activity.energy });
  return { ok: true, state: result.state, messages: [activity.doneText, ...result.messages] };
}
