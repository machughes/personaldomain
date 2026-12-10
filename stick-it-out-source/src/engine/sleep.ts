// Sleeping ends the day: energy refills (less after a late night), health
// recovers a little, and the first morning of a month brings rent day.
import { clamp } from './activities';
import { dateOf, formatClock } from './calendar';
import type { GameData } from './dataTypes';
import { message, money } from './text';
import type { ActionResult, GameState } from './types';

export function sleep(state: GameState, data: GameData): ActionResult {
  const { clock, calendar, home } = data.balance;
  const late = state.minute >= clock.lateNightHour * 60;
  const day = state.day + 1;
  const minute = clock.dayStartHour * 60;
  const energy = late ? Math.round(state.maxEnergy * clock.lateSleepEnergy) : state.maxEnergy;

  let next: GameState = {
    ...state,
    day,
    minute,
    energy: Math.max(energy, state.energy),
    health: clamp(state.health + home.healthPerSleep, 0, state.maxHealth),
  };
  const messages = [message(data, late ? 'sleepLate' : 'sleepWell', { time: formatClock(minute) })];

  const date = dateOf(day, calendar);
  if (date.dayOfMonth === 1) {
    if (date.monthIndex === 0) messages.push(message(data, 'newYear', { year: date.year }));
    messages.push(message(data, 'newMonth', { month: date.month }));
    next = { ...next, cash: next.cash - home.rentPerMonth };
    messages.push(
      next.cash >= 0
        ? message(data, 'rentPaid', { amount: money(home.rentPerMonth), month: date.month })
        : message(data, 'rentShort', { amount: money(home.rentPerMonth), owed: money(-next.cash) }),
    );
  }
  return { ok: true, state: next, messages };
}
