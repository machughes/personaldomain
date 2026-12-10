// After a shift or a work event: raises, warnings, promotions and firing.
import { findCareer } from './careers';
import type { GameData, WorkEffects } from './dataTypes';
import { applyEffects, missingStat } from './effects';
import { findItem, hasItem, itemName } from './items';
import { message, money } from './text';
import type { GameState, Job } from './types';

/**
 * Applies a work event's job effects (raise, warnings, extra progress) and
 * then promotes, nudges or fires as the job's numbers say.
 */
export function applyWorkEffects(
  state: GameState,
  data: GameData,
  fx: WorkEffects,
): { state: GameState; messages: string[] } {
  const base = applyEffects(state, data, fx);
  let next = base.state;
  const messages = [...base.messages];
  if (next.job) {
    const job = { ...next.job };
    if (fx.raise) {
      job.raise += fx.raise;
      messages.push(message(data, 'raise', { percent: Math.round(fx.raise * 100) }));
    }
    if (fx.promotionProgress) job.shiftsAtRank += fx.promotionProgress;
    if (fx.warning) {
      job.warnings += fx.warning;
      job.cleanShifts = 0;
      messages.push(message(data, 'warning', { count: job.warnings, max: data.balance.jobs.maxWarnings }));
    }
    next = { ...next, job };
  }
  const checked = checkCareer(next, data);
  return { state: checked.state, messages: [...messages, ...checked.messages] };
}

/** Fire after too many warnings; promote when enough shifts and stats; else nudge once. */
export function checkCareer(state: GameState, data: GameData): { state: GameState; messages: string[] } {
  const job = state.job;
  const career = job ? findCareer(data, job.career) : undefined;
  const rank = job && career ? career.ranks[job.rank] : undefined;
  if (!job || !career || !rank) return { state, messages: [] };

  if (job.warnings >= data.balance.jobs.maxWarnings) {
    return { state: { ...state, job: null }, messages: [message(data, 'fired')] };
  }
  const nextRank = career.ranks[job.rank + 1];
  if (!nextRank || rank.shiftsToPromote <= 0 || job.shiftsAtRank < rank.shiftsToPromote) return { state, messages: [] };

  const missing = missingStat(state, nextRank.requires);
  const item = nextRank.needsItem && !hasItem(state, data, nextRank.needsItem) ? findItem(data, nextRank.needsItem) : undefined;
  if (missing || item) {
    if (job.nudged) return { state, messages: [] };
    const nudge = missing
      ? message(data, 'promotionNudge', { title: nextRank.title, amount: missing.amount, stat: data.messages.statNames[missing.stat] })
      : message(data, 'promotionNeedsItem', { title: nextRank.title, item: itemName(item!) });
    return { state: { ...state, job: { ...job, nudged: true } }, messages: [nudge] };
  }
  const promoted: Job = { ...job, rank: job.rank + 1, shiftsAtRank: 0, raise: 0, warnings: 0, cleanShifts: 0, nudged: false };
  return {
    state: { ...state, job: promoted },
    messages: [message(data, 'promoted', { title: nextRank.title, pay: money(nextRank.pay) })],
  };
}
