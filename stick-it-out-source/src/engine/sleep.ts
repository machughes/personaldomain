// Sleeping ends the day: energy refills (less after a late night), health
// recovers a little, and the first morning of a month brings rent day.
// Staying out until bedtime makes you pass out and wake up at home.
import { clamp } from './activities';
import { dateOf, formatClock } from './calendar';
import type { GameData } from './dataTypes';
import { message, money } from './text';
import { doorOf, placeAtDoor } from './town';
import type { ActionResult, GameState } from './types';

export const HOME = 'home';

export function sleep(state: GameState, data: GameData): ActionResult {
  if (placeAtDoor(data.town, state.x, state.y) !== HOME) return { ok: false, error: message(data, 'mustBeHome') };
  return startNextDay(state, data, []);
}

/** Bedtime came while you were out: lose some cash, wake up at home, groggy. */
export function passOut(state: GameState, data: GameData, messages: string[]): ActionResult {
  const lost = Math.min(Math.max(0, state.cash), data.balance.passOut.cashLost);
  const home = doorOf(data.town, HOME) ?? data.town.start;
  const notes = [...messages, message(data, 'passedOut', { time: formatClock(state.minute) })];
  if (lost > 0) notes.push(message(data, 'passOutRobbed', { amount: money(lost) }));
  return startNextDay({ ...state, cash: state.cash - lost, x: home.x, y: home.y }, data, notes);
}

function startNextDay(state: GameState, data: GameData, before: string[]): ActionResult {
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
  const messages = [...before, message(data, late ? 'sleepLate' : 'sleepWell', { time: formatClock(minute) })];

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
