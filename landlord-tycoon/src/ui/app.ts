// UI entry. Holds the current GameState and replaces it only with what
// engine functions return; the UI never edits state itself.
import { payExtraOnMortgage, type ActionResult } from '../engine/actions';
import type { GameData } from '../engine/dataTypes';
import { createNewGame } from '../engine/state';
import { endTurn } from '../engine/turn';
import type { GameState, MonthlyReport } from '../engine/types';
import { showReport } from './components/reportPanel';
import { renderTopBar } from './components/topBar';
import { el } from './dom';
import { renderDashboard } from './screens/dashboard';
import { renderNewGame } from './screens/newGame';

/** What screens and components may ask the app to do. */
export interface Controller {
  data: GameData;
  newGame(playerName: string): void;
  endMonth(): void;
  payExtra(loanId: string, amount: number): ActionResult;
}

export function startApp(root: HTMLElement, data: GameData): void {
  let state: GameState | null = null;

  const controller: Controller = {
    data,
    newGame(playerName) {
      state = createNewGame(data, { seed: randomSeed(), playerName });
      render();
    },
    endMonth() {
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
  };

  function openReport(report: MonthlyReport): void {
    const endButton = root.querySelector<HTMLButtonElement>('[data-action=end-month]');
    if (endButton) endButton.disabled = true;
    showReport(root, report, () => {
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
