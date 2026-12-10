// Short notes that pop up over the town for a few seconds: level-ups (with
// what they unlocked) and finished goals (with the reward and what's next).
import type { GameData } from '../engine/dataTypes';
import { activeGoals } from '../engine/goals';
import type { GameState } from '../engine/types';
import { rewardText } from './goalsPanel';
import { STAT_ICONS, type LevelUp } from './rewards';
import { escapeHtml } from './widgets';

const SHOW_MS = 3200;
const FADE_MS = 500;

export function showNote(container: HTMLElement, html: string, kind = ''): void {
  const el = document.createElement('div');
  el.className = `toast ${kind}`.trim();
  el.innerHTML = html;
  container.append(el);
  window.setTimeout(() => el.classList.add('gone'), SHOW_MS);
  window.setTimeout(() => el.parentNode?.removeChild(el), SHOW_MS + FADE_MS);
}

export function levelUpNote(up: LevelUp, data: GameData): string {
  const name = escapeHtml(data.messages.statNames[up.stat]);
  const opens = up.opens.length > 0 ? `<small>Unlocked: ${escapeHtml(up.opens.join(', '))}</small>` : '';
  return `<b>${STAT_ICONS[up.stat]} ${name} is now level ${up.level}!</b>${opens}`;
}

/** One note per goal finished between the two states. */
export function goalNotes(before: GameState, after: GameState, data: GameData): string[] {
  const next = activeGoals(after, data, 1)[0];
  return after.goals
    .filter((id) => !before.goals.includes(id))
    .map((id) => data.goals.find((g) => g.id === id))
    .filter((g) => g !== undefined)
    .map((goal) => {
      const reward = rewardText(goal.reward, data);
      return `<b>🎯 Goal done: ${escapeHtml(goal.title)}</b>${reward ? `<small>🎁 ${escapeHtml(reward)}</small>` : ''}${next ? `<small>Next: ${escapeHtml(next.title)}</small>` : ''}`;
    });
}
