// A work event waiting for a choice. Shown over the town until answered.
import type { Action } from '../engine/actions';
import type { GameData } from '../engine/dataTypes';
import type { GameState } from '../engine/types';
import { findWorkEvent } from '../engine/workEvents';
import { STAT_IDS } from '../engine/dataTypes';
import { missingList } from '../engine/requirements';
import { escapeHtml } from './widgets';

export function renderEventDialog(el: HTMLElement, state: GameState, data: GameData, run: (a: Action) => void): void {
  const event = state.pendingEvent ? findWorkEvent(data, state.pendingEvent) : undefined;
  el.hidden = !event;
  if (!event) {
    el.replaceChildren();
    return;
  }
  el.innerHTML = `<p class="event-kicker">At work</p><p class="event-text">${escapeHtml(event.text)}</p>`;
  const choices = document.createElement('div');
  choices.className = 'event-choices';
  (event.choices ?? []).forEach((choice, index) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'action';
    const missing = missingList(state, data, choice.requires);
    const check = STAT_IDS.filter((s) => choice.requires?.[s]).map((s) => `${data.messages.statNames[s]} ${choice.requires![s]}`).join(', ');
    b.textContent = choice.label;
    if (check) {
      const tag = document.createElement('small');
      tag.className = missing.length > 0 ? 'check locked' : 'check passed';
      tag.textContent = missing.length > 0 ? ` 🔒 needs ${missing.join(' · ')}` : ` ✓ ${check}`;
      b.append(tag);
    }
    if (choice.fight) {
      const tag = document.createElement('small');
      tag.className = 'check';
      tag.textContent = ' ⚔️ starts a fight';
      b.append(tag);
    }
    b.disabled = missing.length > 0;
    b.addEventListener('click', () => run({ type: 'choose', index }));
    choices.append(b);
  });
  el.append(choices);
  choices.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus();
}
