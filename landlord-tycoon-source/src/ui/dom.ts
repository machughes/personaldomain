// Tiny DOM helpers and display formatting for the UI layer.
import { seasonOf } from '../engine/calendar';
import type { GameData } from '../engine/dataTypes';
import type { GameDate } from '../engine/types';

type Child = Node | string | null | undefined | false;

/** Creates an element with an optional class and children. Falsy children are skipped. */
export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  for (const child of children) if (child) node.append(child);
  return node;
}

export function button(label: string, className: string, onClick: () => void): HTMLButtonElement {
  const b = el('button', className, label);
  b.type = 'button';
  b.addEventListener('click', onClick);
  return b;
}

/** "Spring 2027" */
export function formatDate(date: GameDate, data: GameData): string {
  return `${seasonOf(date, data).name} ${date.year}`;
}

/** Stable avatar color slot (0-5) from a name, so a tenant keeps their color. */
export function avatarSlot(name: string): number {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h % 6;
}

export function prefersReducedMotion(): boolean {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}
