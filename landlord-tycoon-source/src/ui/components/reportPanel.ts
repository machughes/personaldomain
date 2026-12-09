// Season report: opens after End Season. Money in, money out, the net with a
// short count-up, the month's headline, notes, and what's coming next.
import type { GameData } from '../../engine/dataTypes';
import { formatMoney } from '../../engine/text';
import type { ReportLine, TurnReport } from '../../engine/types';
import { button, el, formatDate, prefersReducedMotion } from '../dom';

const COUNT_UP_MS = 700; // UI animation only; game time never passes on its own

function lineList(lines: ReportLine[]): HTMLElement {
  const list = el('ul', 'report-lines');
  for (const l of lines) {
    list.append(el('li', '', el('span', '', l.label), el('span', l.amount >= 0 ? 'positive' : 'negative', formatMoney(l.amount))));
  }
  return list;
}

function signed(amount: number): string {
  return `${amount >= 0 ? '+' : ''}${formatMoney(amount)}`;
}

function countUp(target: HTMLElement, to: number): void {
  if (prefersReducedMotion()) {
    target.textContent = signed(to);
    return;
  }
  const start = performance.now();
  const tick = (now: number) => {
    const t = Math.min(1, (now - start) / COUNT_UP_MS);
    const eased = 1 - (1 - t) ** 3;
    target.textContent = signed(to * eased);
    if (t < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

export function showReport(root: HTMLElement, report: TurnReport, data: GameData, onClose: () => void): void {
  const when = formatDate(report.date, data);
  const income = report.lines.filter((l) => l.amount > 0);
  const costs = report.lines.filter((l) => l.amount < 0);

  const net = el('span', `net-value ${report.net >= 0 ? 'positive' : 'negative'}`, signed(0));
  net.dataset.testid = 'report-net';

  const close = button('Continue', 'primary big', () => {
    overlay.remove();
    document.removeEventListener('keydown', onKey);
    onClose();
  });
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') close.click();
  };

  const dialog = el(
    'section',
    'report',
    report.banner && el('div', 'report-banner', el('span', 'banner-icon', '🏆'), el('span', '', report.banner)),
    el('p', 'report-kicker', `${when} report${report.yearEnd ? ' · end of the year' : ''}`),
    el('h2', 'report-headline', report.headline),
    el('div', 'report-cols', el('div', '', el('h3', '', 'Money in'), lineList(income)), el('div', '', el('h3', '', 'Money out'), lineList(costs))),
    el('div', 'report-net', el('span', '', 'Net this season'), net),
    report.notes.length > 0 && el('ul', 'report-notes', ...report.notes.map((n) => el('li', '', n))),
    report.teaser.length > 0 && el('div', 'report-teaser', el('h3', '', 'Coming up'), el('ul', '', ...report.teaser.map((t) => el('li', '', t)))),
    close,
  );
  dialog.setAttribute('role', 'dialog');
  dialog.setAttribute('aria-modal', 'true');
  dialog.setAttribute('aria-label', `${when} report`);

  const overlay = el('div', 'overlay', dialog);
  overlay.dataset.testid = 'report';
  root.append(overlay);
  document.addEventListener('keydown', onKey);
  close.focus();
  countUp(net, report.net);
}
