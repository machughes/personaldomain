// Doing things: every activity costs time and energy, may cost or pay cash,
// and may raise stats. You have to be standing at the place's door.
import { effortBlocker, placeBlocker } from './blockers';
import type { Activity, GameData } from './dataTypes';
import { applyEffects, missingStat } from './effects';
import { itemBlocker } from './items';
import { formatClock } from './calendar';
import { Rng } from './rng';
import { message, money } from './text';
import type { ActionResult, GameState } from './types';

export { clamp } from './effects';
export { effortBlocker, placeBlocker } from './blockers';

export function findActivity(data: GameData, id: string): Activity | undefined {
  return data.activities.find((a) => a.id === id);
}

export function activitiesAt(data: GameData, placeId: string): Activity[] {
  return data.activities.filter((a) => a.place === placeId);
}

/** Why the activity can't be done right now, or null if it can. */
export function activityBlocker(state: GameState, data: GameData, activity: Activity): string | null {
  const where = placeBlocker(state, data, activity.place);
  if (where) return where;
  const missing = missingStat(state, activity.requires ?? {});
  if (missing) return message(data, 'needStat', { amount: missing.amount, stat: data.messages.statNames[missing.stat] });
  const item = itemBlocker(state, data, activity.needsItem);
  if (item) return item;
  if (activity.coffee && state.coffeeCups >= data.balance.coffee.maxCupsPerDay) return message(data, 'tooJittery');
  if (activity.gig) {
    const opens = data.balance.gigs.startHour * 60;
    if (state.minute < opens) return message(data, 'gigTooEarly', { time: formatClock(opens) });
    if (state.gigDay === state.day) return message(data, 'gigDone');
  }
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
  let next = result.state;
  const messages = [activity.doneText, ...result.messages];
  if (activity.coffee) {
    if (state.coffeeCups === 0) messages.push(message(data, 'buzzed'));
    next = { ...next, coffeeCups: state.coffeeCups + 1 };
  }
  if (activity.gig) next = { ...next, gigDay: state.day };
  if (activity.outcomes) {
    const rng = new Rng(state.rngState);
    const outcome = rng.weightedPick(activity.outcomes, (o) => o.weight);
    messages.push(outcome.text);
    if (outcome.cash > 0) messages.push(message(data, 'paid', { amount: money(outcome.cash) }));
    next = { ...next, cash: next.cash + outcome.cash, rngState: rng.getState() };
  }
  return { ok: true, state: next, messages };
}

