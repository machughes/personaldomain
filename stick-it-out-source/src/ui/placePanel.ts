// The panel that opens when you stand at a building's door: what the place
// is, and what you can do there.
import type { Action } from '../engine/actions';
import { activitiesAt, activityBlocker } from '../engine/activities';
import type { GameData } from '../engine/dataTypes';
import { HOME } from '../engine/sleep';
import type { GameState } from '../engine/types';

export function renderPlacePanel(
  el: HTMLElement,
  placeId: string | null,
  state: GameState,
  data: GameData,
  run: (action: Action) => void,
  close: () => void,
): void {
  const place = placeId ? data.places.find((p) => p.id === placeId) : undefined;
  el.hidden = !place;
  if (!place) {
    el.replaceChildren();
    return;
  }

  el.innerHTML = `
    <div class="panel-head">
      <h2>${escapeHtml(place.name)}</h2>
      <button type="button" class="panel-close" aria-label="Close">✕</button>
    </div>
    <p class="panel-blurb">${escapeHtml(place.blurb)}</p>`;
  el.querySelector('.panel-close')?.addEventListener('click', close);

  const actions = document.createElement('div');
  actions.className = 'panel-actions';
  if (!place.open) {
    actions.innerHTML = '<p class="panel-note">Opening soon.</p>';
  }
  for (const a of place.open ? activitiesAt(data, place.id) : []) {
    const blocker = activityBlocker(state, data, a);
    const hours = a.minutes % 60 === 0 ? `${a.minutes / 60}h` : `${a.minutes} min`;
    const money = a.cash < 0 ? `$${-a.cash}` : a.cash > 0 ? `earn $${a.cash}` : 'free';
    const energy = a.energy > 0 ? `−${a.energy} energy` : a.energy < 0 ? `+${-a.energy} energy` : '';
    const detail = [hours, money, energy].filter(Boolean).join(' · ');
    actions.append(actionButton(a.name, detail, blocker, () => run({ type: 'activity', id: a.id })));
  }
  if (place.id === HOME) {
    const sleep = actionButton('Go to sleep', 'ends the day', null, () => run({ type: 'sleep' }));
    sleep.classList.add('primary');
    actions.append(sleep);
  }
  el.append(actions);
}

function actionButton(name: string, detail: string, blocker: string | null, onClick: () => void): HTMLButtonElement {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'action';
  b.innerHTML = `<span class="action-name">${escapeHtml(name)}</span><span class="action-detail">${escapeHtml(detail)}</span>`;
  if (blocker) {
    // Still clickable: the engine explains why in the log.
    b.classList.add('blocked');
    b.title = blocker;
  }
  b.addEventListener('click', onClick);
  return b;
}

export function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}
