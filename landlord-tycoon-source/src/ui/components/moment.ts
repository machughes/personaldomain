// A full-screen moment for big events, such as buying a building.
// confirmDialog asks before an action that can't be undone, such as an eviction.
import { button, el } from '../dom';

export function showMoment(root: HTMLElement, title: string, text: string, onClose?: () => void, icon = '🔑'): void {
  const close = button('Continue', 'primary big', () => {
    overlay.remove();
    document.removeEventListener('keydown', onKey);
    onClose?.();
  });
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') close.click();
  };
  const dialog = el('section', 'report moment', el('p', 'moment-icon', icon), el('h2', 'report-headline', title), el('p', 'moment-text', text), close);
  dialog.setAttribute('role', 'dialog');
  dialog.setAttribute('aria-modal', 'true');
  dialog.setAttribute('aria-label', title);
  const overlay = el('div', 'overlay', dialog);
  overlay.dataset.testid = 'moment';
  root.append(overlay);
  document.addEventListener('keydown', onKey);
  close.focus();
}

/** A yes/no dialog. onConfirm runs only if the player picks the confirm button. */
export function confirmDialog(root: HTMLElement, title: string, text: string, confirmLabel: string, onConfirm: () => void): void {
  const close = () => {
    overlay.remove();
    document.removeEventListener('keydown', onKey);
  };
  const cancel = button('Cancel', 'secondary', close);
  const confirm = button(confirmLabel, 'danger', () => {
    close();
    onConfirm();
  });
  confirm.dataset.action = 'confirm';
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') close();
  };
  const dialog = el('section', 'report moment confirm', el('h2', 'report-headline', title), el('p', 'moment-text', text), el('div', 'confirm-buttons', cancel, confirm));
  dialog.setAttribute('role', 'alertdialog');
  dialog.setAttribute('aria-modal', 'true');
  dialog.setAttribute('aria-label', title);
  const overlay = el('div', 'overlay', dialog);
  overlay.dataset.testid = 'confirm';
  root.append(overlay);
  document.addEventListener('keydown', onKey);
  cancel.focus();
}
