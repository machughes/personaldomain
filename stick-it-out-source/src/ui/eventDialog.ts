// A work event waiting for a choice. Shown over the town until answered.
import type { Action } from '../engine/actions';
import type { GameData } from '../engine/dataTypes';
import type { GameState } from '../engine/types';
import { findWorkEvent } from '../engine/workEvents';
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
    b.textContent = choice.label;
    b.addEventListener('click', () => run({ type: 'choose', index }));
    choices.append(b);
  });
  el.append(choices);
  choices.querySelector('button')?.focus();
}
