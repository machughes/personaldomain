// Small shared UI helpers.

export function duration(minutes: number): string {
  if (minutes % 60 === 0) return `${minutes / 60}h`;
  return minutes > 60 ? `${(minutes / 60).toFixed(1)}h` : `${minutes} min`;
}

export function actionButton(name: string, detail: string, blocker: string | null, onClick: () => void): HTMLButtonElement {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'action';
  b.innerHTML = `<span class="action-name">${escapeHtml(name)}</span><span class="action-detail">${escapeHtml(detail)}</span>`;
  if (blocker) {
    // Still clickable: the engine explains why in the log.
    b.classList.add('blocked');
    b.title = blocker;
  }
  b.addEventListener('click', onClick);
  return b;
}

export function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}
