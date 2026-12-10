// The fight pop-up: both health bars, what just happened, punch / block / run.
import type { Action } from '../engine/actions';
import type { GameData } from '../engine/dataTypes';
import { findOpponent } from '../engine/fights';
import type { GameState } from '../engine/types';
import { escapeHtml } from './widgets';

function bar(label: string, value: number, max: number, cls: string): string {
  const pct = Math.max(0, Math.min(100, Math.round((value / max) * 100)));
  return `<div class="fight-side ${cls}"><span>${escapeHtml(label)}</span>
    <span class="meter-bar"><span style="width:${pct}%"></span></span><small>${value}/${max}</small></div>`;
}

/** Fills `el` with the fight when one is on; returns false when there is none. */
export function renderFightDialog(el: HTMLElement, state: GameState, data: GameData, run: (a: Action) => void): boolean {
  const fight = state.fight;
  const opponent = fight ? findOpponent(data, fight.opponent) : undefined;
  if (!fight || !opponent) return false;
  el.hidden = false;
  el.setAttribute('aria-label', 'Fight');
  const kicker = fight.source === 'vic' ? '🎩 Boss fight' : fight.source === 'street' ? '🌃 Trouble on the street' : '👊 Fight';
  el.innerHTML = `<p class="event-kicker">${kicker} · round ${fight.round + 1}</p>
    <div class="event-text fight-card">
      <div class="fight-bars">
        ${bar('You', state.health, state.maxHealth, 'you')}
        ${bar(opponent.name, fight.health, opponent.health, 'them')}
      </div>
      <div class="fight-log">${fight.last.map((l) => `<p>${escapeHtml(l)}</p>`).join('')}</div>
    </div>`;
  const moves = document.createElement('div');
  moves.className = 'event-choices fight-moves';
  const b = data.balance.fights;
  const runChance = Math.round(Math.max(0.05, Math.min(0.95, b.runBase + (state.stats.strength - opponent.strength) * b.runPerLevel)) * 100);
  for (const [move, label, hint] of [
    ['punch', '👊 Punch', 'hit them, take a hit back'],
    ['block', '🛡️ Block', `take ${Math.round(b.blockTaken * 100)}% damage, maybe counter`],
    ['run', '🏃 Run', `${runChance}% chance to get away`],
  ] as const) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'action';
    btn.innerHTML = `${label} <small>${hint}</small>`;
    btn.addEventListener('click', () => run({ type: 'fight', move }));
    moves.append(btn);
  }
  el.append(moves);
  moves.querySelector<HTMLButtonElement>('button')?.focus();
  return true;
}
