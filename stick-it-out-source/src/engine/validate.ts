// Checks the data files. Milestone 1 grows this as new files and keys arrive.
import { Checker } from './validateSchema';

export interface Balance {
  start: {
    cash: number;
    strength: number;
    smarts: number;
    charm: number;
    karma: number;
    maxEnergy: number;
    maxHealth: number;
  };
  clock: { dayStartHour: number; dayEndHour: number; daysPerMonth: number };
  karma: { min: number; max: number };
}

export function validateBalance(raw: unknown): string[] {
  const c = new Checker('balance.json');
  const root = c.obj(raw, '');
  if (!root) return c.errors;
  c.onlyKeys(root, '', ['start', 'clock', 'karma'], 'section');

  const karma = c.range(root.karma, 'karma', { integer: true });

  const start = c.obj(root.start, 'start');
  if (start) {
    c.num(start.cash, 'start.cash', { min: 0 });
    for (const stat of ['strength', 'smarts', 'charm'] as const) {
      c.num(start[stat], `start.${stat}`, { min: 0, integer: true });
    }
    c.num(start.maxEnergy, 'start.maxEnergy', { min: 1, integer: true });
    c.num(start.maxHealth, 'start.maxHealth', { min: 1, integer: true });
    const k = c.num(start.karma, 'start.karma', { integer: true });
    if (k !== null && karma && (k < karma.min || k > karma.max)) {
      c.fail('start.karma', `${k} is outside karma.min–karma.max`);
    }
  }

  const clock = c.obj(root.clock, 'clock');
  if (clock) {
    const from = c.num(clock.dayStartHour, 'clock.dayStartHour', { min: 0, max: 23, integer: true });
    const to = c.num(clock.dayEndHour, 'clock.dayEndHour', { min: 1, max: 30, integer: true });
    if (from !== null && to !== null && to <= from) {
      c.fail('clock', 'dayEndHour must be after dayStartHour (hours past midnight count up: 2am is 26)');
    }
    c.num(clock.daysPerMonth, 'clock.daysPerMonth', { min: 1, integer: true });
  }
  return c.errors;
}
