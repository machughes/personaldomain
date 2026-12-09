// UI entry. Holds the current GameState and replaces it only with what
// engine functions return; the UI never edits state itself.
import {
  type ActionResult,
  acceptApplicant,
  buyProperty,
  evictTenant,
  payExtraOnMortgage,
  setRentLevel,
  startGame,
} from '../engine/actions';
import type { GameData } from '../engine/dataTypes';
import { createNewGame } from '../engine/state';
import { fillTemplate, formatMoney } from '../engine/text';
import { endTurn } from '../engine/turn';
import type { GameState, Property, TurnReport } from '../engine/types';
import { confirmDialog, showMoment } from './components/moment';
import { showReport } from './components/reportPanel';
import { renderTopBar } from './components/topBar';
import { el } from './dom';
import { ACTION_ERRORS } from './errors';
import { type SceneHandle, createScene } from './scene/houseScene';
import { renderDashboard } from './screens/dashboard';
import { renderChooseProperty } from './screens/chooseProperty';
import { renderNewGame } from './screens/newGame';

/** What screens and components may ask the app to do. */
export interface Controller {
  data: GameData;
  /** Title screen → choose a property. */
  chooseProperty(playerName: string): void;
  /** Choose a property → move-in day. */
  newGame(startId: string): void;
  backToTitle(): void;
  setRent(unitId: string, levelId: string): ActionResult;
  accept(applicantId: string): ActionResult;
  start(): ActionResult;
  /** Shows the eviction confirmation; evicts if the player confirms. */
  evict(tenantId: string): void;
  /** Waiting is the default; this only records that the player chose it this season. */
  wait(tenantId: string): void;
  waiting(tenantId: string): boolean;
  endTurn(): void;
  payExtra(loanId: string, amount: number): ActionResult;
  buy(listingId: string): ActionResult;
  /** The persistent animated scene for a property (kept between renders so seasons can transition). */
  scene(property: Property): SceneHandle;
}

export function startApp(root: HTMLElement, data: GameData): void {
  let state: GameState | null = null;
  let playerName: string | null = null; // set once the title screen is done
  const scenes = new Map<string, SceneHandle>();
  const waited = new Set<string>(); // `${tenantId}@${turn}`: "wait a season" chosen this season (UI only)

  const focusUnit = (unitId: string) => {
    const card = root.querySelector<HTMLElement>(`[data-unit-card="${unitId}"]`);
    if (!card) return;
    card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    card.classList.remove('flash');
    void card.offsetWidth; // restart the highlight animation
    card.classList.add('flash');
  };

  /** Applies an action result: keeps the new state and redraws. */
  const apply = (result: ActionResult): ActionResult => {
    if (result.ok) {
      state = result.state;
      render();
    }
    return result;
  };
  const refused = { ok: false, error: 'unknownUnit' } as const;

  const controller: Controller = {
    data,
    chooseProperty(name) {
      playerName = name;
      render();
    },
    newGame(startId) {
      scenes.clear();
      waited.clear();
      state = createNewGame(data, { seed: randomSeed(), startId, playerName: playerName ?? '' });
      render();
      window.scrollTo({ top: 0 });
    },
    backToTitle() {
      playerName = null;
      render();
    },
    setRent: (unitId, levelId) => (state ? apply(setRentLevel(state, data, unitId, levelId)) : refused),
    accept: (applicantId) => (state ? apply(acceptApplicant(state, data, applicantId)) : refused),
    start: () => (state ? apply(startGame(state)) : refused),
    evict(tenantId) {
      if (!state) return;
      const tenant = state.tenants[tenantId];
      if (!tenant) return;
      const { legalFee, reputationLoss } = data.balance.eviction;
      const text =
        `You pay ${formatMoney(legalFee)} in legal fees now, lose ${reputationLoss} reputation, and never see the ${formatMoney(tenant.owed)} they owe. ` +
        'The unit stays empty until a new tenant moves in next season.';
      confirmDialog(root, `Evict ${tenant.name}?`, text, 'Evict', () => {
        if (!state) return;
        const unit = state.properties.flatMap((p) => p.units).find((u) => u.tenantId === tenantId);
        const result = apply(evictTenant(state, data, tenantId));
        if (!result.ok) return void showMoment(root, "Can't evict", ACTION_ERRORS[result.error], undefined, '⚠️');
        const vars = { tenant: tenant.name, owed: formatMoney(tenant.owed), fee: formatMoney(legalFee) };
        showMoment(root, 'Eviction', fillTemplate(data.reports.story.evicted, vars), () => unit && focusUnit(unit.id), '📦');
      });
    },
    wait(tenantId) {
      if (!state) return;
      waited.add(`${tenantId}@${state.turn}`);
      render();
    },
    waiting: (tenantId) => (state ? waited.has(`${tenantId}@${state.turn}`) : false),
    endTurn() {
      if (!state || state.phase !== 'playing') return;
      const result = endTurn(state, data);
      state = result.state;
      render();
      openReport(result.report);
    },
    payExtra: (loanId, amount) => (state ? apply(payExtraOnMortgage(state, loanId, amount)) : { ok: false, error: 'unknownLoan' }),
    buy(listingId) {
      if (!state) return { ok: false, error: 'unknownListing' };
      const result = apply(buyProperty(state, data, listingId));
      if (result.ok) {
        const property = result.state.properties.at(-1)!;
        showMoment(root, 'Keys in hand', fillTemplate(data.reports.story.purchased, { property: property.name }), () =>
          focusUnit(property.units[0]?.id ?? ''),
        );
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
      root.replaceChildren(playerName === null ? renderNewGame(controller) : renderChooseProperty(controller));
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
