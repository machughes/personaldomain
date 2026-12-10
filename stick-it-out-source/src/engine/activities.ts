// Doing things: every activity costs time and energy, may cost or pay cash,
// and may raise stats. You have to be standing at the place's door.
import { formatClock, minutesLeft } from './calendar';
import { NAMED_STATS, STAT_IDS, type Activity, type GameData } from './dataTypes';
import { message, money } from './text';
import { placeAtDoor } from './town';
import type { ActionResult, GameState } from './types';

export function findActivity(data: GameData, id: string): Activity | undefined {
  return data.activities.find((a) => a.id === id);
}

export function activitiesAt(data: GameData, placeId: string): Activity[] {
  return data.activities.filter((a) => a.place === placeId);
}

/** Why the activity can't be done right now, or null if it can. */
export function activityBlocker(state: GameState, data: GameData, activity: Activity): string | null {
  const place = data.places.find((p) => p.id === activity.place);
  if (place && placeAtDoor(data.town, state.x, state.y) !== place.id) {
    return message(data, 'notHere', { place: place.name });
  }
  if (place && !place.open) return message(data, 'closed', { place: place.name });
  for (const stat of STAT_IDS) {
    const need = activity.requires?.[stat];
    if (need !== undefined && state.stats[stat] < need) {
      return message(data, 'needStat', { amount: need, stat: data.messages.statNames[stat] });
    }
  }
  if (activity.cash < 0 && state.cash < -activity.cash) {
    return message(data, 'needCash', { amount: money(-activity.cash), cash: money(state.cash) });
  }
  if (activity.energy > 0 && state.energy < activity.energy) return message(data, 'tooTired');
  if (minutesLeft(state.minute, data.balance.clock) < activity.minutes) {
    return message(data, 'tooLate', { time: formatClock(data.balance.clock.dayEndHour * 60) });
  }
  return null;
}

export function doActivity(state: GameState, data: GameData, activityId: string): ActionResult {
  const activity = findActivity(data, activityId);
  if (!activity) return { ok: false, error: message(data, 'unknownActivity') };
  const blocker = activityBlocker(state, data, activity);
  if (blocker) return { ok: false, error: blocker };

  const { karma } = data.balance;
  const g = activity.gains;
  const next: GameState = {
    ...state,
    minute: state.minute + activity.minutes,
    energy: clamp(state.energy - activity.energy, 0, state.maxEnergy),
    cash: state.cash + activity.cash,
    stats: { ...state.stats },
    karma: clamp(state.karma + (g.karma ?? 0), karma.min, karma.max),
    health: clamp(state.health + (g.health ?? 0), 0, state.maxHealth),
  };
  for (const stat of STAT_IDS) next.stats[stat] = Math.max(0, state.stats[stat] + (g[stat] ?? 0));

  const messages = [activity.doneText];
  if (activity.cash > 0) messages.push(message(data, 'paid', { amount: money(activity.cash) }));
  if (activity.cash < 0) messages.push(message(data, 'spent', { amount: money(-activity.cash) }));
  for (const stat of NAMED_STATS) {
    const amount = g[stat];
    if (!amount) continue;
    const key = amount > 0 ? 'gain' : 'loss';
    messages.push(message(data, key, { amount, stat: data.messages.statNames[stat] }));
  }
  return { ok: true, state: next, messages };
}

export function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}
