// UI entry. Milestone 1 only shows that data loaded; the game screens arrive in Milestone 2.
import { DATA_FILES, type GameData } from '../engine/dataTypes';

function el<K extends keyof HTMLElementTagNameMap>(tag: K, text?: string, className?: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}

/** How many entries each file holds, for the checklist. */
function fileCounts(data: GameData): Record<keyof GameData, string> {
  return {
    balance: 'starting values and limits',
    properties: `${data.properties.length} property types`,
    neighborhoods: `${data.neighborhoods.neighborhoods.length} neighborhoods in ${data.neighborhoods.city.name}`,
    traits: `${data.traits.length} traits`,
    archetypes: `${data.archetypes.length} tenant archetypes`,
    events: `${data.events.length} events`,
    services: `${data.services.length} services`,
    names: `${data.names.first.length} first names, ${data.names.last.length} last names, ${data.names.streets.length} streets`,
  };
}

export function renderBootScreen(root: HTMLElement, data: GameData): void {
  const main = el('main', undefined, 'boot');
  main.append(el('h1', 'Landlord Tycoon'), el('p', 'Foundation build: data check', 'subtitle'));

  const list = el('ul', undefined, 'checklist');
  list.dataset.testid = 'data-checklist';
  const counts = fileCounts(data);
  for (const key of Object.keys(DATA_FILES) as (keyof GameData)[]) {
    const item = el('li', undefined, 'ok');
    item.append(el('span', '✓', 'mark'), el('code', DATA_FILES[key]), el('span', counts[key], 'detail'));
    list.append(item);
  }
  main.append(list);
  root.replaceChildren(main);
}

export function renderDataErrors(root: HTMLElement, errors: string[]): void {
  const main = el('main', undefined, 'boot');
  main.append(el('h1', 'Landlord Tycoon'), el('p', `The game data has ${errors.length} problem(s):`, 'subtitle'));
  const list = el('ul', undefined, 'errors');
  for (const message of errors) list.append(el('li', message));
  main.append(list);
  root.replaceChildren(main);
}
