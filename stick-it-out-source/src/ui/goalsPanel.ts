// The goals ledger: a HUD chip with the next goal, and a dialog listing the
// next few goals (later ones stay a mystery) and the ones already done.
import { STAT_IDS, type Effects, type GameData, type Goal } from '../engine/dataTypes';
import { activeGoals, goalStatus } from '../engine/goals';
import { money } from '../engine/text';
import type { GameState } from '../engine/types';
import { escapeHtml } from './widgets';

/** How many goals show at once; the rest read "???". */
export const SHOWN_GOALS = 3;

export function rewardText(reward: Effects, data: GameData): string {
  const parts: string[] = [];
  if (reward.cash) parts.push(`$${money(reward.cash)}`);
  for (const s of STAT_IDS) if (reward[s]) parts.push(`+${reward[s]} ${data.messages.statNames[s]} XP`);
  if (reward.karma) parts.push(`${reward.karma > 0 ? '+' : ''}${reward.karma} Karma`);
  return parts.join(', ');
}

/** The HUD chip: the first unfinished goal and its progress. */
export function goalChip(state: GameState, data: GameData): string {
  const next = activeGoals(state, data, 1)[0];
  if (!next) return '<button type="button" class="hud-goal" data-k="goal">🏆 All goals done</button>';
  const status = goalStatus(state, data, next.check);
  const progress = status.progress ? ` · ${status.progress}` : '';
  return `<button type="button" class="hud-goal" data-k="goal" title="Goals">🎯 ${escapeHtml(next.title)}${progress}</button>`;
}

export function renderGoals(el: HTMLElement, open: boolean, state: GameState, data: GameData, close: () => void): void {
  el.hidden = !open;
  if (!open) {
    el.replaceChildren();
    return;
  }
  const active = activeGoals(state, data, SHOWN_GOALS);
  const done = data.goals.filter((g) => state.goals.includes(g.id));
  const hidden = data.goals.length - done.length - active.length;
  el.innerHTML = `
    <div class="goals-card">
      <div class="panel-head">
        <h2>🎯 Goals</h2>
        <span class="goals-count">${done.length} of ${data.goals.length} done</span>
        <button type="button" class="panel-close" aria-label="Close">✕</button>
      </div>
      <ul class="goals-list">${active.map((g) => goalItem(g, state, data)).join('')}</ul>
      ${hidden > 0 ? `<p class="goals-more">❓ ${hidden} more goal${hidden === 1 ? '' : 's'} to discover</p>` : ''}
      ${done.length > 0 ? `<details class="goals-done"><summary>✓ Done (${done.length})</summary><ul>${done.map((g) => `<li>✓ ${escapeHtml(g.title)}</li>`).join('')}</ul></details>` : ''}
    </div>`;
  el.querySelector('.panel-close')?.addEventListener('click', close);
  el.onclick = (e) => {
    if (e.target === el) close();
  };
}

function goalItem(goal: Goal, state: GameState, data: GameData): string {
  const status = goalStatus(state, data, goal.check);
  const reward = rewardText(goal.reward, data);
  return `<li>
    <p class="goal-title">${escapeHtml(goal.title)}${status.progress ? ` <span class="goal-progress">${escapeHtml(status.progress)}</span>` : ''}</p>
    <p class="goal-hint">${escapeHtml(goal.hint)}</p>
    ${reward ? `<p class="goal-reward">🎁 ${escapeHtml(reward)}</p>` : ''}
  </li>`;
}
