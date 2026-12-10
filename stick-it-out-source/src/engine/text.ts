// Fills message templates from messages.json: fill("Hi {name}", { name: "Pat" }).
import type { GameData, MessageKey } from './dataTypes';

export function fill(template: string, vars: Record<string, string | number> = {}): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    key in vars ? String(vars[key]) : match,
  );
}

export function message(data: GameData, key: MessageKey, vars?: Record<string, string | number>): string {
  return fill(data.messages.text[key], vars);
}

/** Whole dollars with thousands separators: 1234 → "1,234". */
export function money(amount: number): string {
  return Math.round(amount).toLocaleString('en-US');
}
