// The panel that opens when you stand at a building's door: what the place
// is, and what you can do there.
import type { Action } from '../engine/actions';
import { activitiesAt, activityBlocker } from '../engine/activities';
import { STAT_IDS, type GameData } from '../engine/dataTypes';
import { missingStat } from '../engine/effects';
import { HOME } from '../engine/sleep';
import { findItem, hasItem, itemName } from '../engine/items';
import { jobSection } from './jobPanel';
import { homeStuff, shopSection } from './shopPanel';
import { propertySection } from './propertyPanel';
import { actionButton, duration, escapeHtml } from './widgets';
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
  if (place.open) el.append(...jobSection(place.id, state, data, run));
  if (place.open) actions.append(...shopSection(place.id, state, data, run));
  if (place.open) actions.append(...propertySection(place.id, state, data, run));
  for (const a of place.open ? activitiesAt(data, place.id) : []) {
    const blocker = activityBlocker(state, data, a);
    const hours = duration(a.minutes);
    const money = a.cash < 0 ? `$${-a.cash}` : a.cash > 0 ? `earn $${a.cash}` : 'free';
    const energy = a.energy > 0 ? `−${a.energy} energy` : a.energy < 0 ? `+${-a.energy} energy` : '';
    const xp = STAT_IDS.filter((s) => a.gains[s]).map((s) => `+${a.gains[s]} ${data.messages.statNames[s]} XP`);
    const missing = missingStat(state, a.requires ?? {});
    const needed = a.needsItem && !hasItem(state, data, a.needsItem) ? findItem(data, a.needsItem) : undefined;
    const lock = missing
      ? `🔒 needs ${data.messages.statNames[missing.stat]} ${missing.amount}`
      : needed ? `🔒 needs the ${itemName(needed)}` : '';
    const coffee = a.coffee ? '☕ faster walking today' : '';
    const gig = a.gig ? `🌙 evenings, one a night` : '';
    const detail = [lock, gig, hours, money, energy, ...xp, coffee].filter(Boolean).join(' · ');
    actions.append(actionButton(a.name, detail, blocker, () => run({ type: 'activity', id: a.id })));
  }
  if (place.id === HOME) {
    const sleep = actionButton('Go to sleep', 'ends the day', null, () => run({ type: 'sleep' }));
    sleep.classList.add('primary');
    actions.append(sleep);
  }
  el.append(actions);
  if (place.id === HOME) {
    const stuff = homeStuff(state, data);
    if (stuff) el.append(stuff);
  }
}
