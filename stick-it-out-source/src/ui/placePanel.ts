// The panel that opens when you stand at a building's door: what the place
// is, and what you can do there.
import type { Action } from '../engine/actions';
import { activitiesAt, activityBlocker } from '../engine/activities';
import { STAT_IDS, type GameData } from '../engine/dataTypes';
import { missingList } from '../engine/requirements';
import { HOME } from '../engine/sleep';
import { ownedInSlot } from '../engine/items';
import { jobSection } from './jobPanel';
import { homeStuff, shopSection } from './shopPanel';
import { propertySection } from './propertyPanel';
import { streetSection } from './streetPanel';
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

  // A new place opens unfolded; re-renders of the same place keep the fold.
  if (el.dataset.place !== place.id) el.classList.remove('folded');
  el.dataset.place = place.id;
  const folded = el.classList.contains('folded');
  el.innerHTML = `
    <div class="panel-head">
      <h2>${escapeHtml(place.name)}</h2>
      <button type="button" class="panel-fold" aria-expanded="${!folded}" aria-label="${folded ? 'Show' : 'Hide'} options">${folded ? '▴' : '▾'}</button>
      <button type="button" class="panel-close" aria-label="Close">✕</button>
    </div>
    <p class="panel-blurb">${escapeHtml(place.blurb)}</p>`;
  el.querySelector('.panel-close')?.addEventListener('click', close);
  el.querySelector('.panel-fold')?.addEventListener('click', () => {
    el.classList.toggle('folded');
    renderPlacePanel(el, placeId, state, data, run, close);
  });

  const actions = document.createElement('div');
  actions.className = 'panel-actions';
  if (!place.open) {
    actions.innerHTML = '<p class="panel-note">Opening soon.</p>';
  }
  if (place.id === HOME && place.open) {
    const sleep = actionButton('Go to sleep', 'ends the day', null, () => run({ type: 'sleep' }));
    sleep.classList.add('primary');
    actions.append(sleep);
  }
  if (place.open) el.append(...jobSection(place.id, state, data, run));
  if (place.open) actions.append(...shopSection(place.id, state, data, run));
  if (place.open) actions.append(...propertySection(place.id, state, data, run));
  if (place.open) actions.append(...streetSection(place.id, state, data, run));
  const locked: HTMLElement[] = [];
  const riding = ownedInSlot(state, data, 'vehicle') !== undefined;
  for (const a of place.open ? activitiesAt(data, place.id) : []) {
    const blocker = activityBlocker(state, data, a);
    const hours = duration(a.minutes);
    const money = a.cash < 0 ? `$${-a.cash}` : a.cash > 0 ? `earn $${a.cash}` : 'free';
    const energy = a.energy > 0 ? `−${a.energy} energy` : a.energy < 0 ? `+${-a.energy} energy` : '';
    const xp = STAT_IDS.filter((s) => a.gains[s]).map((s) => `+${a.gains[s]} ${data.messages.statNames[s]} XP`);
    if (a.gains.health) xp.push(`+${a.gains.health} health`);
    const missing = missingList(state, data, a.requires, a.needsItem);
    const lock = missing.length > 0 ? `🔒 needs ${missing.join(' · ')}` : '';
    const coffee = a.coffee ? (riding ? '☕ faster on foot (not on wheels)' : '☕ faster walking today') : '';
    const gig = a.gig ? '🌙 after your shift or evening, one a day' : '';
    const detail = [lock, gig, hours, money, energy, ...xp, coffee].filter(Boolean).join(' · ');
    const button = actionButton(a.name, detail, blocker, () => run({ type: 'activity', id: a.id }));
    if (missing.length > 0) locked.push(button);
    else actions.append(button);
  }
  if (locked.length > 0) {
    const later = document.createElement('details');
    later.className = 'panel-later';
    later.innerHTML = `<summary>🔒 ${locked.length} more for later</summary>`;
    later.append(...locked);
    actions.append(later);
  }
  el.append(actions);
  if (place.id === HOME) {
    const stuff = homeStuff(state, data);
    if (stuff) el.append(stuff);
  }
}
