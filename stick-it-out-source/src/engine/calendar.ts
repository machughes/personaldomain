// Dates and clock times. A year is calendar.months.length months of
// calendar.daysPerMonth days; never assume 12 or 10.
import type { Balance } from './dataTypes';

export interface GameDate {
  /** 1-based. */
  year: number;
  monthIndex: number;
  month: string;
  /** 1-based day within the month. */
  dayOfMonth: number;
}

export function daysPerYear(cal: Balance['calendar']): number {
  return cal.months.length * cal.daysPerMonth;
}

export function dateOf(day: number, cal: Balance['calendar']): GameDate {
  const year = Math.floor(day / daysPerYear(cal)) + 1;
  const inYear = day % daysPerYear(cal);
  const monthIndex = Math.floor(inYear / cal.daysPerMonth);
  return {
    year,
    monthIndex,
    month: cal.months[monthIndex] ?? '?',
    dayOfMonth: (inYear % cal.daysPerMonth) + 1,
  };
}

/** "Spring 3, Year 1" */
export function formatDate(day: number, cal: Balance['calendar']): string {
  const d = dateOf(day, cal);
  return `${d.month} ${d.dayOfMonth}, Year ${d.year}`;
}

/** Minutes past midnight → "6:00am", "12:30pm", "1:15am" (1515 wraps past midnight). */
export function formatClock(minute: number): string {
  const total = ((Math.floor(minute) % 1440) + 1440) % 1440;
  const h24 = Math.floor(total / 60);
  const m = total % 60;
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(m).padStart(2, '0')}${h24 < 12 ? 'am' : 'pm'}`;
}

/** Minutes until bedtime (clock.dayEndHour). */
export function minutesLeft(minute: number, clock: Balance['clock']): number {
  return clock.dayEndHour * 60 - minute;
}
