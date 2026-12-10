// The screen fades to night and back to morning when a day ends (sleeping or
// passing out), with the new date in the middle. Cosmetic only; the game
// state has already moved on.
const FADE_MS = 700;
const HOLD_MS = 900;
const QUICK_MS = 250;

/** Shows the fade over the whole page and calls onDone once it's bright again. */
export function showNightfall(host: HTMLElement, lines: { title: string; date: string }, onDone: () => void): void {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fade = reduced ? QUICK_MS : FADE_MS;
  const hold = reduced ? HOLD_MS / 2 : HOLD_MS;

  const overlay = document.createElement('div');
  overlay.className = 'nightfall';
  overlay.setAttribute('role', 'status');
  overlay.style.setProperty('--fade', `${fade}ms`);
  overlay.innerHTML = `
    <div class="nightfall-text">
      <p class="nightfall-moon" aria-hidden="true">🌙</p>
      <p class="nightfall-title"></p>
      <p class="nightfall-date"></p>
    </div>`;
  overlay.querySelector('.nightfall-title')!.textContent = lines.title;
  overlay.querySelector('.nightfall-date')!.textContent = `☀️ ${lines.date}`;
  host.append(overlay);

  // Next frame: fade in. Then hold, fade out, remove.
  requestAnimationFrame(() => overlay.classList.add('dark'));
  window.setTimeout(() => overlay.classList.add('dawn'), fade + hold);
  window.setTimeout(() => {
    overlay.remove();
    onDone();
  }, fade * 2 + hold);
}
