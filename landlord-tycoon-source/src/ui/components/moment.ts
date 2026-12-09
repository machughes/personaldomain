// A full-screen moment for big events, such as buying a building.
import { button, el } from '../dom';

export function showMoment(root: HTMLElement, title: string, text: string, onClose?: () => void): void {
  const close = button('Continue', 'primary big', () => {
    overlay.remove();
    document.removeEventListener('keydown', onKey);
    onClose?.();
  });
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') close.click();
  };
  const dialog = el('section', 'report moment', el('p', 'moment-icon', '🔑'), el('h2', 'report-headline', title), el('p', 'moment-text', text), close);
  dialog.setAttribute('role', 'dialog');
  dialog.setAttribute('aria-modal', 'true');
  dialog.setAttribute('aria-label', title);
  const overlay = el('div', 'overlay', dialog);
  overlay.dataset.testid = 'moment';
  root.append(overlay);
  document.addEventListener('keydown', onKey);
  close.focus();
}
