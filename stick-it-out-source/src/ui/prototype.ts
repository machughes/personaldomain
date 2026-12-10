// Milestone 1 text prototype: try the day loop with buttons until the
// walkable town (Milestone 2) replaces this.
import { act, type Action } from '../engine/actions';
import { activitiesAt, activityBlocker } from '../engine/activities';
import { formatClock, formatDate } from '../engine/calendar';
import type { GameData } from '../engine/dataTypes';
import { createNewGame, type GameState } from '../engine/state';
import { money } from '../engine/text';

const LOG_LENGTH = 12;

export function mountPrototype(root: HTMLElement, data: GameData): void {
  let state: GameState = createNewGame(data, { seed: Date.now() % 1e9, playerName: 'You' });
  let log: string[] = ['You step off the bus in Brickton with $50 and a backpack.'];

  const run = (action: Action): void => {
    const result = act(state, data, action);
    if (result.ok) {
      state = result.state;
      log = [...result.messages, ...log].slice(0, LOG_LENGTH);
    } else {
      log = [result.error, ...log].slice(0, LOG_LENGTH);
    }
    render();
  };

  const button = (label: string, action: Action, blocker: string | null = null): HTMLButtonElement => {
    const b = document.createElement('button');
    b.textContent = label;
    if (blocker) b.title = blocker;
    b.classList.toggle('blocked', blocker !== null);
    b.addEventListener('click', () => run(action));
    return b;
  };

  const render = (): void => {
    const { clock, calendar, home } = data.balance;
    const cash = state.cash < 0 ? `-$${money(-state.cash)}` : `$${money(state.cash)}`;
    root.innerHTML = `
      <div class="hud">
        <span><b>${formatDate(state.day, calendar)}</b> · ${formatClock(state.minute)}</span>
        <span>${cash}</span>
        <span>Energy ${state.energy}/${state.maxEnergy}</span>
        <span>Health ${state.health}/${state.maxHealth}</span>
        <span>STR ${state.stats.strength} · SMA ${state.stats.smarts} · CHA ${state.stats.charm}</span>
      </div>
      <div class="places"></div>
      <ul class="log">${log.map((l) => `<li>${escapeHtml(l)}</li>`).join('')}</ul>
      <p class="bedtime">Bed by ${formatClock(clock.dayEndHour * 60)}. Room rent: $${money(home.rentPerSeason)} each season.</p>`;

    const places = root.querySelector<HTMLDivElement>('.places');
    if (!places) return;
    for (const place of data.places) {
      const card = document.createElement('section');
      card.className = 'place';
      card.innerHTML = `<h3>${escapeHtml(place.name)}</h3><p>${escapeHtml(place.blurb)}</p>`;
      for (const a of activitiesAt(data, place.id)) {
        const cost = a.cash < 0 ? ` · $${-a.cash}` : a.cash > 0 ? ` · earn $${a.cash}` : '';
        const label = `${a.name} (${a.minutes / 60}h${cost})`;
        card.append(button(label, { type: 'activity', id: a.id }, activityBlocker(state, data, a)));
      }
      if (place.id === 'home') {
        const bed = button('Go to sleep', { type: 'sleep' });
        bed.classList.add('sleep');
        card.append(bed);
      }
      places.append(card);
    }
  };

  render();
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}
