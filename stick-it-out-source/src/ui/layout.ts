// Screen layout. Wide screens (1000px+): the map on the left, the place panel
// and log in a column beside it. Narrower screens (phones): the map fills the
// whole screen, and the HUD, the controls and the panel float over it.
// --top-h and --bottom-h tell the CSS how much of the map the overlays cover.

export const WIDE = '(min-width: 1000px)';

export interface LayoutParts {
  game: HTMLElement;
  top: HTMLElement;
  controls: HTMLElement;
  stage: HTMLElement;
  side: HTMLElement;
  panel: HTMLElement;
  log: HTMLElement;
}

export function setupLayout(p: LayoutParts, onInsets: (top: number, bottom: number) => void): void {
  const wide = window.matchMedia(WIDE);
  const place = (): void => {
    p.game.classList.toggle('fullscreen', !wide.matches);
    if (wide.matches) p.side.append(p.panel, p.log);
    else {
      p.stage.append(p.panel);
      p.game.append(p.log);
    }
  };
  place();
  const measure = (): void => {
    p.game.style.setProperty('--top-h', `${p.top.offsetHeight}px`);
    p.game.style.setProperty('--bottom-h', `${p.controls.offsetHeight}px`);
    const full = !wide.matches;
    onInsets(full ? p.top.offsetHeight : 0, full ? p.controls.offsetHeight : 0);
  };
  const watch = new ResizeObserver(measure);
  watch.observe(p.top);
  watch.observe(p.controls);
  wide.addEventListener('change', () => {
    place();
    measure();
  });
  measure();
}
