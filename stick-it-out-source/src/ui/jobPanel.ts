// The jobs part of a place panel: apply, or work a shift and see how close
// the next promotion is.
import type { Action } from '../engine/actions';
import { STAT_IDS, type Career, type GameData, type Stats } from '../engine/dataTypes';
import { missingStat } from '../engine/effects';
import { findItem, hasItem, itemName } from '../engine/items';
import { applyBlocker, careersAt, shiftBlocker, shiftPay } from '../engine/jobs';
import type { GameState } from '../engine/types';
import { actionButton, duration, escapeHtml } from './widgets';

export function jobSection(placeId: string, state: GameState, data: GameData, run: (a: Action) => void): HTMLElement[] {
  return careersAt(data, placeId).map((career) => {
    const box = document.createElement('div');
    box.className = 'job';
    if (state.job?.career === career.id) renderEmployed(box, career, state, data, run);
    else renderOpening(box, career, state, data, run);
    return box;
  });
}

function renderEmployed(box: HTMLElement, career: Career, state: GameState, data: GameData, run: (a: Action) => void): void {
  const job = state.job!;
  const rank = career.ranks[job.rank]!;
  const next = career.ranks[job.rank + 1];
  const tips = career.tipsPerCharm ? ' + tips' : '';
  const doneToday = job.lastShiftDay === state.day;
  const detail = doneToday
    ? 'done for today · back tomorrow'
    : [duration(career.minutes), `$${shiftPay(rank, job)}${tips}`, `−${career.energy} energy`, ...xpLabels(rank.xp, data)].join(' · ');
  let progress = 'Top of the ladder.';
  if (next) {
    const done = Math.min(job.shiftsAtRank, rank.shiftsToPromote);
    const missing = missingStat(state, next.requires);
    const item = next.needsItem && !hasItem(state, data, next.needsItem) ? findItem(data, next.needsItem) : undefined;
    const need = missing
      ? ` · needs ${missing.amount} ${data.messages.statNames[missing.stat]}`
      : item ? ` · needs the ${itemName(item)}` : '';
    progress = `Next: ${next.title} ($${next.pay}) · ${done}/${rank.shiftsToPromote} shifts${need}`;
  }
  const warn = job.warnings > 0 ? ` · ⚠ ${job.warnings}/${data.balance.jobs.maxWarnings} warnings` : '';
  box.innerHTML = `<p class="job-title">👔 ${escapeHtml(rank.title)}</p>
    <p class="job-progress">${escapeHtml(progress + warn)}</p>`;
  const work = actionButton('Work a shift', detail, shiftBlocker(state, data, career), () => run({ type: 'work' }));
  work.classList.add('primary');
  box.append(work);
}

function xpLabels(xp: Partial<Stats>, data: GameData): string[] {
  return STAT_IDS.filter((s) => xp[s]).map((s) => `+${xp[s]} ${data.messages.statNames[s]} XP`);
}

function renderOpening(box: HTMLElement, career: Career, state: GameState, data: GameData, run: (a: Action) => void): void {
  const first = career.ranks[0]!;
  const needs = Object.entries(first.requires)
    .map(([stat, amount]) => `${amount} ${data.messages.statNames[stat as keyof typeof first.requires]}`)
    .join(', ');
  const tips = career.tipsPerCharm ? ' + tips' : '';
  const tool = career.needsItem ? findItem(data, career.needsItem) : undefined;
  const all = [needs, tool ? `the ${itemName(tool)}` : ''].filter(Boolean).join(', ');
  const detail = `$${first.pay}${tips} a shift · ${all ? `needs ${all}` : 'no experience needed'}`;
  const switching = state.job ? ' (quits your job)' : '';
  box.append(
    actionButton(`Apply: ${first.title}${switching}`, detail, applyBlocker(state, data, career), () =>
      run({ type: 'apply', career: career.id }),
    ),
  );
}
