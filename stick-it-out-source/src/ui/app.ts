// The game screen: holds the current GameState, turns input into engine
// actions, and keeps the town view, HUD, place panel and log in step.
import { act, type Action } from '../engine/actions';
import type { GameData, MoveMode, Point } from '../engine/dataTypes';
import type { GameState } from '../engine/state';
import { message } from '../engine/text';
import { findPath, placeAtDoor, tapTarget, type Direction } from '../engine/town';
import { moveCost } from '../engine/travel';
import { renderHud } from './hud';
import { bindKeyboard, buildDpad } from './input';
import { renderEventDialog } from './eventDialog';
import { formatDate } from '../engine/calendar';
import { celebrationFor, showCelebration } from './celebrate';
import { showNightfall } from './nightfall';
import { daylight } from './town/lighting';
import { propertyMarks } from './town/marks';
import { renderPlacePanel } from './placePanel';
import { writeSave } from './storage';
import { escapeHtml } from './widgets';
import { TownView } from './town/view';

/** Cosmetic pacing: real milliseconds per step, from the game minutes a tile costs (walking 3 min ≈ 225ms). */
const stepMs = (minutesPerTile: number): number => Math.max(50, Math.round(75 * minutesPerTile));
const LOG_LENGTH = 6;

/** Runs the game screen from a new or loaded state, saving after every action. */
export function startGame(root: HTMLElement, data: GameData, initial: GameState, greeting: string[]): void {
  let state = initial;
  let saveWarned = false;
  /** A pop-up or the night fade is showing: input waits until it's done. */
  let celebrating = false;
  let heldDir: Direction | null = null;
  let path: Point[] = [];
  let timer = 0;
  let sprintToggle = false;
  let shiftHeld = false;
  let panelPlace: string | null = null;
  let log: { text: string; fresh: boolean }[] = [];

  root.innerHTML = `
    <div class="game">
      <header class="hud"></header>
      <div class="stage">
        <section class="panel" hidden aria-live="polite"></section>
        <section class="event" hidden role="dialog" aria-modal="true" aria-label="Work event"></section>
      </div>
      <div class="controls">
        <button type="button" class="sprint" aria-pressed="false">🏃 Sprint</button>
        <p class="hint">Arrow keys or WASD to walk · Shift to sprint · Click a building to go there</p>
      </div>
      <ul class="log" aria-live="polite"></ul>
    </div>`;
  const hud = root.querySelector<HTMLElement>('.hud')!;
  const stage = root.querySelector<HTMLElement>('.stage')!;
  const panel = root.querySelector<HTMLElement>('.panel')!;
  const eventEl = root.querySelector<HTMLElement>('.event')!;
  const controls = root.querySelector<HTMLElement>('.controls')!;
  const sprintButton = root.querySelector<HTMLButtonElement>('.sprint')!;
  const logEl = root.querySelector<HTMLUListElement>('.log')!;

  const ride = (): string | undefined => moveCost(state, data, 'walk').vehicle?.id;

  const view = new TownView(stage, data, onTap);
  stage.prepend(view.canvas);
  view.place(state.x, state.y, ride());
  controls.prepend(buildDpad(setDirection));

  const mode = (): MoveMode => (sprintToggle || shiftHeld ? 'sprint' : 'walk');

  function addLog(lines: string[]): void {
    log = [...lines.map((text) => ({ text, fresh: true })), ...log.map((l) => ({ ...l, fresh: false }))];
    log = log.slice(0, LOG_LENGTH);
    logEl.innerHTML = log.map((l) => `<li${l.fresh ? ' class="fresh"' : ''}>${escapeHtml(l.text)}</li>`).join('');
  }

  function save(): void {
    if (writeSave(state) || saveWarned) return;
    saveWarned = true;
    addLog(["Your browser won't let the game save, so progress will be lost when you leave."]);
  }

  function render(): void {
    renderHud(hud, state, data);
    renderPlacePanel(panel, panelPlace, state, data, run, closePanel);
    renderEventDialog(eventEl, state, data, run);
    sprintButton.setAttribute('aria-pressed', String(sprintToggle));
    view.setRide(ride());
    view.setTime(state.minute);
    view.setMarks(propertyMarks(state, data));
    const light = daylight(state.minute);
    stage.style.setProperty('--tint', `rgba(${light.rgb.join(', ')}, ${light.alpha.toFixed(3)})`);
  }

  function run(action: Action): void {
    if (celebrating) return;
    const before = state;
    const result = act(state, data, action);
    if (!result.ok) {
      addLog([result.error]);
      return;
    }
    state = result.state;
    save();
    if (result.messages.length > 0) addLog(result.messages);
    render();
    if (state.day !== before.day) nightfall(action.type === 'sleep');
    const party = celebrationFor(before, state, data);
    if (party) {
      celebrating = true;
      stopWalking();
      showCelebration(root, party, () => {
        celebrating = false;
        render();
      });
    }
  }

  /** Fade to night and back; input waits until morning. */
  function nightfall(slept: boolean): void {
    celebrating = true;
    stopWalking();
    showNightfall(root, {
      title: slept ? 'Good night…' : 'Everything goes dark…',
      date: formatDate(state.day, data.balance.calendar),
    }, () => {
      celebrating = false;
      render();
    });
  }

  function closePanel(): void {
    panelPlace = null;
    render();
  }

  function openPanelHere(): void {
    panelPlace = placeAtDoor(data.town, state.x, state.y) ?? null;
    render();
  }

  function stopWalking(): void {
    heldDir = null;
    path = [];
    clearTimeout(timer);
    timer = 0;
  }

  function step(): void {
    timer = 0;
    const next = path[0];
    const dir = heldDir ?? (next ? directionTo(state, next) : null);
    if (!dir) return;

    const day = state.day;
    let result = act(state, data, { type: 'move', dir, mode: mode() });
    if (!result.ok && mode() === 'sprint' && result.error === message(data, 'tooTiredToSprint')) {
      sprintToggle = false;
      addLog([result.error]);
      result = act(state, data, { type: 'move', dir, mode: 'walk' });
    }
    if (!result.ok) {
      path = []; // Bumping into a wall with a held key stays quiet.
      return;
    }
    if (!heldDir) path.shift();
    state = result.state;
    save();
    if (result.messages.length > 0) addLog(result.messages);

    if (state.day !== day) {
      // Passed out: wake up at home.
      stopWalking();
      view.place(state.x, state.y, ride());
      panelPlace = null;
      render();
      nightfall(false);
      return;
    }
    const cost = moveCost(state, data, mode());
    const ms = stepMs(cost.minutesPerTile);
    view.walkTo(state.x, state.y, ms, mode() === 'sprint' && !cost.vehicle, cost.vehicle?.id);
    panelPlace = null;
    if (heldDir || path.length > 0) {
      timer = window.setTimeout(step, ms);
      render();
    } else {
      openPanelHere();
    }
  }

  function setDirection(dir: Direction | null): void {
    if (celebrating) return;
    heldDir = dir;
    if (dir) {
      path = [];
      if (!timer) step();
    } else if (!timer || path.length === 0) {
      openPanelHere();
    }
  }

  function onTap(x: number, y: number): void {
    if (celebrating) return;
    const target = tapTarget(data.town, x, y);
    if (!target) return;
    if (target.x === state.x && target.y === state.y) {
      openPanelHere();
      return;
    }
    const route = findPath(data.town, state, target);
    if (!route) return;
    heldDir = null;
    path = route;
    if (!timer) step();
  }

  bindKeyboard({
    onDirection: setDirection,
    onSprintKey: (held) => (shiftHeld = held),
    onInteract: openPanelHere,
  });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closePanel();
  });
  sprintButton.addEventListener('click', () => {
    sprintToggle = !sprintToggle;
    render();
  });

  save();
  addLog(greeting);
  openPanelHere();
}

function directionTo(from: Point, to: Point): Direction | null {
  if (to.x > from.x) return 'right';
  if (to.x < from.x) return 'left';
  if (to.y > from.y) return 'down';
  if (to.y < from.y) return 'up';
  return null;
}
