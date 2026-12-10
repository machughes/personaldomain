// The title screen: Continue the saved game, or start a new one (asking first
// if that would replace a save).
import { formatClock, formatDate } from '../engine/calendar';
import { currentRank } from '../engine/careers';
import type { GameData } from '../engine/dataTypes';
import { createNewGame } from '../engine/state';
import { message, money } from '../engine/text';
import type { GameState } from '../engine/types';
import { startGame } from './app';
import { readSave, setAsideDamagedSave } from './storage';
import { escapeHtml } from './widgets';

export function showTitle(root: HTMLElement, data: GameData, scene: string): void {
  const saved = readSave(data);

  let buttons: string;
  if (saved?.ok) {
    buttons = `
      <p class="save-info">${escapeHtml(describeSave(saved.state, data))}</p>
      <button type="button" class="start" data-go="continue">Continue</button>
      <p><button type="button" class="link-button" data-go="ask">Start a new game</button></p>
      <div class="confirm" hidden>
        <p>Start over? Your saved game will be erased.</p>
        <button type="button" class="danger" data-go="new">Yes, start over</button>
        <button type="button" class="link-button" data-go="cancel">Keep my game</button>
      </div>`;
  } else {
    const damaged = saved && !saved.ok
      ? `<p class="save-error">Your saved game couldn't be loaded. ${escapeHtml(saved.error)}</p>`
      : '';
    buttons = `${damaged}<button type="button" class="start" data-go="new">Step off the bus</button>`;
  }

  root.innerHTML = `
    <main class="title">
      <h1>Stick It Out</h1>
      <p class="tagline">Step off the bus with $50 and a backpack. Work, train, hustle, and get rich.</p>
      ${scene}
      ${buttons}
      <p class="soon">Your game saves itself in this browser after every move.</p>
      <p class="back"><a href="../">← Back to mccaslinhughes.com</a></p>
    </main>`;

  const confirm = root.querySelector<HTMLElement>('.confirm');
  root.querySelector('.title')?.addEventListener('click', (e) => {
    const go = (e.target as HTMLElement).closest<HTMLElement>('[data-go]')?.dataset.go;
    if (go === 'continue' && saved?.ok) {
      const { state } = saved;
      startGame(root, data, state, [message(data, 'welcomeBack', {
        date: formatDate(state.day, data.balance.calendar),
        time: formatClock(state.minute),
      })]);
    } else if (go === 'ask' && confirm) {
      confirm.hidden = false;
      confirm.querySelector<HTMLButtonElement>('.danger')?.focus();
    } else if (go === 'cancel' && confirm) {
      confirm.hidden = true;
    } else if (go === 'new') {
      if (saved && !saved.ok) setAsideDamagedSave();
      const state = createNewGame(data, { seed: Date.now() % 1e9, playerName: 'You' });
      startGame(root, data, state, [message(data, 'arrival')]);
    }
  });
}

/** "March 4, Year 1 · $230 · Line Cook" */
function describeSave(state: GameState, data: GameData): string {
  const rank = state.job ? currentRank(data, state.job) : undefined;
  const cash = state.cash < 0 ? `-$${money(-state.cash)}` : `$${money(state.cash)}`;
  return [formatDate(state.day, data.balance.calendar), cash, rank?.title ?? 'Unemployed'].join(' · ');
}
