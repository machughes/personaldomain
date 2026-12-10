// Sleeping ends the day: energy refills (less after a late night), health
// recovers a little, and the first morning of a month brings rent day.
// Staying out until bedtime makes you pass out and wake up at home.
import { clamp } from './effects';
import { dateOf, formatClock } from './calendar';
import type { GameData } from './dataTypes';
import { applyEffects } from './effects';
import { overnightXp } from './items';
import { payRent } from './properties';
import { overnightStreet } from './dealing';
import { Rng } from './rng';
import { vicBuys } from './vic';
import { message, money } from './text';
import { doorOf, placeAtDoor } from './town';
import type { ActionResult, GameState } from './types';

export const HOME = 'home';

export function sleep(state: GameState, data: GameData): ActionResult {
  if (placeAtDoor(data.town, state.x, state.y) !== HOME) return { ok: false, error: message(data, 'mustBeHome') };
  const woke = startNextDay(state, data, [], false);
  if (!woke.ok) return woke;
  // Home gear only trains you when you actually go to bed, not when you pass out.
  const gear = overnightXp(state, data);
  if (Object.keys(gear).length === 0) return woke;
  const trained = applyEffects(woke.state, data, gear);
  return { ok: true, state: trained.state, messages: [...woke.messages, message(data, 'gearTrains'), ...trained.messages] };
}

/** Bedtime came while you were out: lose some cash, wake up at home, groggy. */
export function passOut(state: GameState, data: GameData, messages: string[]): ActionResult {
  const lost = Math.min(Math.max(0, state.cash), data.balance.passOut.cashLost);
  const notes = [...messages, message(data, 'passedOut', { time: formatClock(state.minute) })];
  if (lost > 0) notes.push(message(data, 'passOutRobbed', { amount: money(lost) }));
  return wakeAtHome({ ...state, cash: state.cash - lost }, data, notes);
}

/** The day ended somewhere other than your bed: wake up at home next morning. */
export function wakeAtHome(state: GameState, data: GameData, notes: string[]): ActionResult {
  const home = doorOf(data.town, HOME) ?? data.town.start;
  return startNextDay({ ...state, x: home.x, y: home.y }, data, notes, true);
}

function startNextDay(state: GameState, data: GameData, before: string[], passedOut: boolean): ActionResult {
  const { clock, calendar, home } = data.balance;
  const late = state.minute >= clock.lateNightHour * 60;
  const day = state.day + 1;
  const minute = clock.dayStartHour * 60;
  const energy = late ? Math.round(state.maxEnergy * clock.lateSleepEnergy) : state.maxEnergy;

  let next: GameState = {
    ...state,
    day,
    minute,
    coffeeCups: 0,
    doneToday: [],
    energy: Math.max(energy, state.energy),
    health: clamp(state.health + home.healthPerSleep, 0, state.maxHealth),
  };
  const wake = passedOut ? 'wakeAfterPassOut' : late ? 'sleepLate' : 'sleepWell';
  const messages = [...before, message(data, wake, { time: formatClock(minute) })];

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
    const rent = payRent(next, data);
    next = rent.state;
    messages.push(...rent.messages);
  }
  const rng = new Rng(next.rngState);
  next = overnightStreet(next, data, rng);
  if (date.dayOfMonth === 1) {
    const vic = vicBuys(next, data, rng);
    next = vic.state;
    messages.push(...vic.messages);
  }
  next = { ...next, rngState: rng.getState() };
  return { ok: true, state: next, messages };
}
