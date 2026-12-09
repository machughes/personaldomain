// Title / new game screen. Load and Continue arrive with saving in Milestone 3.
import type { Controller } from '../app';
import { el } from '../dom';

export function renderNewGame(controller: Controller): HTMLElement {
  const { data } = controller;

  const input = el('input', 'text-input');
  input.id = 'player-name';
  input.placeholder = data.balance.start.playerName;
  input.maxLength = 40;
  input.autocomplete = 'off';

  const form = el(
    'form',
    'new-game-form',
    el('label', 'field-label', 'Your name'),
    input,
    el('button', 'primary big', 'Go house hunting'),
  );
  (form.querySelector('label') as HTMLLabelElement).htmlFor = input.id;
  (form.querySelector('button') as HTMLButtonElement).type = 'submit';
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    controller.chooseProperty(input.value);
  });

  const city = data.neighborhoods.city;
  return el(
    'main',
    'title-screen',
    el('h1', 'title', 'Landlord Tycoon'),
    el('p', 'tagline', `${city.name}. ${city.description}`),
    el('p', 'intro', data.reports.story.newGameIntro),
    form,
  );
}
