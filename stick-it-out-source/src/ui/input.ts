// Movement input: arrow keys / WASD (Shift to sprint) and an on-screen D-pad.
// Reports which direction is held; the app decides when to take each step.
import type { Direction } from '../engine/town';

const KEYS: Record<string, Direction> = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  w: 'up',
  s: 'down',
  a: 'left',
  d: 'right',
};

export interface InputHandlers {
  /** A direction was pressed (or released, with null). */
  onDirection(dir: Direction | null): void;
  onSprintKey(held: boolean): void;
  /** Enter or Space: open the place you're standing at. */
  onInteract(): void;
}

export function bindKeyboard(handlers: InputHandlers): void {
  const held: Direction[] = [];
  const update = (): void => handlers.onDirection(held.at(-1) ?? null);

  window.addEventListener('keydown', (e) => {
    if (e.target instanceof HTMLInputElement || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'Shift') handlers.onSprintKey(true);
    const dir = KEYS[e.key.length === 1 ? e.key.toLowerCase() : e.key];
    if (dir) {
      e.preventDefault();
      if (!held.includes(dir)) held.push(dir);
      update();
    } else if ((e.key === 'Enter' || e.key === ' ') && !(e.target instanceof HTMLButtonElement)) {
      e.preventDefault();
      handlers.onInteract();
    }
  });
  window.addEventListener('keyup', (e) => {
    if (e.key === 'Shift') handlers.onSprintKey(false);
    const dir = KEYS[e.key.length === 1 ? e.key.toLowerCase() : e.key];
    if (!dir) return;
    held.splice(held.indexOf(dir), 1);
    update();
  });
  window.addEventListener('blur', () => {
    held.length = 0;
    update();
    handlers.onSprintKey(false);
  });
}

/** An on-screen D-pad; hold a button to keep walking. */
export function buildDpad(onDirection: (dir: Direction | null) => void): HTMLElement {
  const pad = document.createElement('div');
  pad.className = 'dpad';
  const arrows: Record<Direction, string> = { up: '▲', left: '◀', right: '▶', down: '▼' };
  for (const dir of ['up', 'left', 'right', 'down'] as const) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `dpad-${dir}`;
    b.textContent = arrows[dir];
    b.setAttribute('aria-label', `Walk ${dir}`);
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      b.setPointerCapture(e.pointerId);
      onDirection(dir);
    });
    const release = (): void => onDirection(null);
    b.addEventListener('pointerup', release);
    b.addEventListener('pointercancel', release);
    b.addEventListener('contextmenu', (e) => e.preventDefault());
    pad.append(b);
  }
  return pad;
}
