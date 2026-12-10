// Jobs: apply at a place, work shifts for pay, climb the ranks.
// One job at a time; applying somewhere else means quitting.
import { effortBlocker, placeBlocker } from './blockers';
import { currentRank, findCareer, isLate, shiftPay } from './careers';
import { formatClock } from './calendar';
import type { Career, GameData } from './dataTypes';
import { applyEffects } from './effects';
import { needsText } from './requirements';
import { itemBlocker } from './items';
import { checkCareer } from './promotion';
import { Rng } from './rng';
import { message, money } from './text';
import type { ActionResult, GameState, Job } from './types';
import { maybeWorkEvent } from './workEvents';

/** Why you can't be hired here right now, or null. */
export function applyBlocker(state: GameState, data: GameData, career: Career): string | null {
  const where = placeBlocker(state, data, career.place);
  if (where) return where;
  if (state.job?.career === career.id) return message(data, 'alreadyHired');
  const first = career.ranks[0];
  if (!first) return message(data, 'unknownActivity');
  const need = needsText(state, data, first.requires, career.needsItem);
  if (need) return message(data, 'needForJob', { need, title: first.title });
  return effortBlocker(state, data, data.balance.jobs.interviewMinutes, 0);
}

export function applyForJob(state: GameState, data: GameData, careerId: string): ActionResult {
  const career = findCareer(data, careerId);
  if (!career) return { ok: false, error: message(data, 'unknownActivity') };
  const blocker = applyBlocker(state, data, career);
  if (blocker) return { ok: false, error: blocker };

  const messages: string[] = [];
  if (state.job) {
    const old = currentRank(data, state.job);
    if (old) messages.push(message(data, 'quit', { title: old.title }));
  }
  const first = career.ranks[0]!;
  const job: Job = {
    career: career.id,
    rank: 0,
    shiftsAtRank: 0,
    raise: 0,
    warnings: 0,
    cleanShifts: 0,
    lastShiftDay: -1,
    nudged: false,
    totalShifts: 0,
  };
  const place = career.place === 'home' ? 'home' : (data.places.find((p) => p.id === career.place)?.name ?? career.name);
  messages.push(message(data, 'hired', { title: first.title, place, pay: money(first.pay) }));
  const minute = state.minute + data.balance.jobs.interviewMinutes;
  return { ok: true, state: { ...state, minute, job }, messages };
}

/** Why you can't work a shift here right now, or null. */
export function shiftBlocker(state: GameState, data: GameData, career: Career): string | null {
  const where = placeBlocker(state, data, career.place);
  if (where) return where;
  if (state.job?.career !== career.id) return message(data, 'notHired');
  if (state.job.lastShiftDay === state.day) return message(data, 'shiftDone');
  const minHealth = data.balance.health.workMin;
  if (state.health < minHealth) return message(data, 'tooHurtToWork', { health: state.health, min: minHealth });
  if (state.minute < career.startHour * 60) {
    return message(data, 'shiftNotYet', { time: formatClock(career.startHour * 60) });
  }
  const item = itemBlocker(state, data, career.needsItem);
  if (item) return item;
  return effortBlocker(state, data, career.minutes, career.energy);
}

/** Why you can't wait here for your shift to start, or null. */
export function waitBlocker(state: GameState, data: GameData): string | null {
  const career = state.job ? findCareer(data, state.job.career) : undefined;
  if (!career) return message(data, 'notHired');
  const where = placeBlocker(state, data, career.place);
  if (where) return where;
  if (state.job!.lastShiftDay === state.day) return message(data, 'shiftDone');
  if (state.minute >= career.startHour * 60) return message(data, 'noNeedToWait');
  return null;
}

/** Hang around at work until the shift can start. Saves pacing back and forth. */
export function waitForShift(state: GameState, data: GameData): ActionResult {
  const blocker = waitBlocker(state, data);
  if (blocker) return { ok: false, error: blocker };
  const career = findCareer(data, state.job!.career)!;
  const minute = career.startHour * 60;
  return { ok: true, state: { ...state, minute }, messages: [message(data, 'waitedForShift', { time: formatClock(minute) })] };
}

export function workShift(state: GameState, data: GameData): ActionResult {
  const job = state.job;
  const career = job ? findCareer(data, job.career) : undefined;
  const rank = job && career ? career.ranks[job.rank] : undefined;
  if (!job || !career || !rank) return { ok: false, error: message(data, 'notHired') };
  const blocker = shiftBlocker(state, data, career);
  if (blocker) return { ok: false, error: blocker };

  const rng = new Rng(state.rngState);
  const pay = shiftPay(rank, job, state.stats, data);
  const tips = career.tipsPerCharm ? rollTips(rng, data, career.tipsPerCharm * state.stats.charm) : 0;
  const late = isLate(career, state.minute);
  const messages = [career.shiftText, message(data, 'paycheck', { amount: money(pay) })];
  if (tips > 0) messages.push(message(data, 'tips', { amount: money(tips) }));

  let next: GameState = {
    ...state,
    minute: state.minute + career.minutes,
    energy: Math.max(0, state.energy - career.energy),
    cash: state.cash + pay + tips,
    job: late ? lateShift(job, state, career.lateHour, data, messages) : countShift(job, state.day, data, messages),
  };
  // On-the-job experience comes before the promotion check, so a level-up can earn it.
  const trained = applyEffects(next, data, rank.xp);
  next = trained.state;
  messages.push(...trained.messages);
  const progressed = checkCareer(next, data);
  next = progressed.state;
  messages.push(...progressed.messages);

  const event = maybeWorkEvent(next, data, rng);
  next = { ...event.state, rngState: rng.getState() };
  messages.push(...event.messages);
  return { ok: true, state: next, messages };
}

/** One more shift on the record; a run of clean shifts wipes a warning. */
function countShift(job: Job, day: number, data: GameData, messages: string[]): Job {
  const next = { ...job, shiftsAtRank: job.shiftsAtRank + 1, totalShifts: job.totalShifts + 1, lastShiftDay: day };
  next.cleanShifts = job.cleanShifts + 1;
  if (next.warnings > 0 && next.cleanShifts >= data.balance.jobs.shiftsToClearWarning) {
    next.warnings -= 1;
    next.cleanShifts = 0;
    messages.push(message(data, 'warningCleared'));
  }
  return next;
}

/** Clocking in late: the shift counts, but it's a warning and no clean streak. */
function lateShift(job: Job, state: GameState, lateHour: number, data: GameData, messages: string[]): Job {
  const warnings = job.warnings + 1;
  messages.push(message(data, 'lateForShift', { time: formatClock(state.minute), due: formatClock(lateHour * 60) }));
  messages.push(message(data, 'warning', { count: warnings, max: data.balance.jobs.maxWarnings }));
  return { ...job, shiftsAtRank: job.shiftsAtRank + 1, totalShifts: job.totalShifts + 1, lastShiftDay: state.day, warnings, cleanShifts: 0 };
}

function rollTips(rng: Rng, data: GameData, base: number): number {
  const v = data.balance.jobs.tipsVariance;
  return Math.max(0, Math.round(base * rng.range(1 - v, 1 + v)));
}


export { careersAt, currentRank, findCareer, isLate, performanceBonus, shiftPay } from './careers';
