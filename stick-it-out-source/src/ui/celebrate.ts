// A congratulations pop-up with confetti when you're hired or promoted, so a
// new role never slips by in the log. Purely cosmetic: it reads the job
// before and after an action and shows what changed.
import { currentRank, findCareer } from '../engine/careers';
import type { GameData } from '../engine/dataTypes';
import { findItem, hasItem, itemName } from '../engine/items';
import { money } from '../engine/text';
import type { GameState } from '../engine/types';
import { escapeHtml } from './widgets';

export interface Celebration {
  kind: 'hired' | 'promoted';
  title: string;
  lines: string[];
}

const CONFETTI_COLORS = ['#e0592a', '#e8b04a', '#5d7fb8', '#4f9d69', '#d0574b', '#6b3f6e'];
const CONFETTI_PIECES = 70;

/** What to celebrate after an action, if anything. */
export function celebrationFor(before: GameState, after: GameState, data: GameData): Celebration | null {
  const job = after.job;
  if (!job) return null;
  const career = findCareer(data, job.career);
  const rank = currentRank(data, job);
  if (!career || !rank) return null;
  const hired = before.job?.career !== job.career;
  const promoted = !hired && before.job !== null && job.rank > before.job.rank;
  if (!hired && !promoted) return null;

  const place = data.places.find((p) => p.id === career.place)?.name ?? career.name;
  const lines = [`${rank.title} at ${place}`, `$${money(rank.pay)} a shift`];
  const next = career.ranks[job.rank + 1];
  if (next) {
    const needs = Object.entries(next.requires).map(([s, n]) => `${data.messages.statNames[s as keyof typeof next.requires]} ${n}`);
    const tool = next.needsItem && !hasItem(after, data, next.needsItem) ? findItem(data, next.needsItem) : undefined;
    if (tool) needs.push(`the ${itemName(tool)}`);
    lines.push(`Next up: ${next.title} · ${[`${rank.shiftsToPromote} shifts`, ...needs].join(' · ')}`);
  } else {
    lines.push("That's the top of the ladder. Nice work.");
  }
  return { kind: hired ? 'hired' : 'promoted', title: hired ? "You're hired!" : 'Promoted!', lines };
}

/** Shows the pop-up over `host`; calls onClose when confirmed. */
export function showCelebration(host: HTMLElement, c: Celebration, onClose: () => void): void {
  const overlay = document.createElement('div');
  overlay.className = 'celebrate';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', c.title);
  overlay.innerHTML = `
    <div class="confetti" aria-hidden="true"></div>
    <div class="celebrate-card">
      <p class="celebrate-icon" aria-hidden="true">${c.kind === 'hired' ? '🤝' : '🎉'}</p>
      <h2>${escapeHtml(c.title)}</h2>
      <p class="celebrate-role">${escapeHtml(c.lines[0] ?? '')}</p>
      ${c.lines.slice(1).map((l) => `<p>${escapeHtml(l)}</p>`).join('')}
      <button type="button" class="start celebrate-ok">${c.kind === 'hired' ? "Let's get to work" : 'Awesome!'}</button>
    </div>`;
  if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) addConfetti(overlay.querySelector('.confetti')!);
  host.append(overlay);
  const ok = overlay.querySelector<HTMLButtonElement>('.celebrate-ok')!;
  const close = (): void => {
    overlay.remove();
    onClose();
  };
  ok.addEventListener('click', close);
  overlay.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') close();
    e.stopPropagation();
  });
  ok.focus();
}

function addConfetti(box: HTMLElement): void {
  for (let i = 0; i < CONFETTI_PIECES; i++) {
    const piece = document.createElement('span');
    piece.style.left = `${Math.random() * 100}%`;
    piece.style.background = CONFETTI_COLORS[i % CONFETTI_COLORS.length]!;
    piece.style.animationDelay = `${Math.random() * 0.6}s`;
    piece.style.animationDuration = `${1.8 + Math.random() * 1.4}s`;
    piece.style.setProperty('--drift', `${(Math.random() - 0.5) * 160}px`);
    piece.style.setProperty('--spin', `${(Math.random() - 0.5) * 1440}deg`);
    box.append(piece);
  }
}
