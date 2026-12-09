// UI entry. Holds the current GameState and replaces it only with what
// engine functions return; the UI never edits state itself.
import { buyProperty, payExtraOnMortgage, type ActionResult } from '../engine/actions';
import type { GameData } from '../engine/dataTypes';
import { createNewGame } from '../engine/state';
import { fillTemplate } from '../engine/text';
import { endTurn } from '../engine/turn';
import type { GameState, Property, TurnReport } from '../engine/types';
import { showMoment } from './components/moment';
import { showReport } from './components/reportPanel';
import { renderTopBar } from './components/topBar';
import { el } from './dom';
import { type SceneHandle, createScene } from './scene/houseScene';
import { renderDashboard } from './screens/dashboard';
import { renderNewGame } from './screens/newGame';

/** What screens and components may ask the app to do. */
export interface Controller {
  data: GameData;
  newGame(playerName: string): void;
  endTurn(): void;
  payExtra(loanId: string, amount: number): ActionResult;
  buy(listingId: string): ActionResult;
  /** The persistent animated scene for a property (kept between renders so seasons can transition). */
  scene(property: Property): SceneHandle;
}

export function startApp(root: HTMLElement, data: GameData): void {
  let state: GameState | null = null;
  const scenes = new Map<string, SceneHandle>();

  const focusUnit = (unitId: string) => {
    const card = root.querySelector<HTMLElement>(`[data-unit-card="${unitId}"]`);
    if (!card) return;
    card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    card.classList.remove('flash');
    void card.offsetWidth; // restart the highlight animation
    card.classList.add('flash');
  };

  const controller: Controller = {
    data,
    newGame(playerName) {
      scenes.clear();
      state = createNewGame(data, { seed: randomSeed(), playerName });
      render();
    },
    endTurn() {
      if (!state) return;
      const result = endTurn(state, data);
      state = result.state;
      render();
      openReport(result.report);
    },
    payExtra(loanId, amount) {
      if (!state) return { ok: false, error: 'unknownLoan' };
      const result = payExtraOnMortgage(state, loanId, amount);
      if (result.ok) {
        state = result.state;
        render();
      }
      return result;
    },
    buy(listingId) {
      if (!state) return { ok: false, error: 'unknownListing' };
      const result = buyProperty(state, data, listingId);
      if (result.ok) {
        state = result.state;
        render();
        const property = state.properties.at(-1)!;
        const tenantId = property.units[0]?.tenantId;
        const tenant = tenantId ? state.tenants[tenantId]?.name ?? '' : '';
        showMoment(root, 'Keys in hand', fillTemplate(data.reports.story.purchased, { property: property.name, tenant }));
      }
      return result;
    },
    scene(property) {
      let handle = scenes.get(property.id);
      if (!handle) {
        handle = createScene(property, focusUnit);
        scenes.set(property.id, handle);
      }
      if (state) handle.update(state, data);
      return handle;
    },
  };

  function openReport(report: TurnReport): void {
    const endButton = root.querySelector<HTMLButtonElement>('[data-action=end-turn]');
    if (endButton) endButton.disabled = true;
    showReport(root, report, data, () => {
      if (endButton) endButton.disabled = false;
      endButton?.focus();
    });
  }

  function render(): void {
    if (!state) {
      root.replaceChildren(renderNewGame(controller));
      return;
    }
    root.replaceChildren(renderTopBar(state, controller), el('main', 'dashboard', renderDashboard(state, controller)));
  }

  render();
}

/** Seeds come from the UI layer so the engine stays free of outside randomness. */
function randomSeed(): number {
  return crypto.getRandomValues(new Uint32Array(1))[0] ?? Date.now() >>> 0;
}

export function renderDataErrors(root: HTMLElement, errors: string[]): void {
  const main = el('main', 'boot', el('h1', '', 'Landlord Tycoon'), el('p', 'subtitle', `The game data has ${errors.length} problem(s):`));
  const list = el('ul', 'errors');
  for (const message of errors) list.append(el('li', '', message));
  main.append(list);
  root.replaceChildren(main);
}
