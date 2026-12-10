// Dates and clock times. A year is calendar.seasons.length seasons of
// calendar.daysPerSeason days; never assume 4 or 28.
import type { Balance } from './dataTypes';

export interface GameDate {
  /** 1-based. */
  year: number;
  seasonIndex: number;
  season: string;
  /** 1-based day within the season. */
  dayOfSeason: number;
}

export function daysPerYear(cal: Balance['calendar']): number {
  return cal.seasons.length * cal.daysPerSeason;
}

export function dateOf(day: number, cal: Balance['calendar']): GameDate {
  const year = Math.floor(day / daysPerYear(cal)) + 1;
  const inYear = day % daysPerYear(cal);
  const seasonIndex = Math.floor(inYear / cal.daysPerSeason);
  return {
    year,
    seasonIndex,
    season: cal.seasons[seasonIndex] ?? '?',
    dayOfSeason: (inYear % cal.daysPerSeason) + 1,
  };
}

/** "Spring 3, Year 1" */
export function formatDate(day: number, cal: Balance['calendar']): string {
  const d = dateOf(day, cal);
  return `${d.season} ${d.dayOfSeason}, Year ${d.year}`;
}

/** Minutes past midnight → "6:00am", "12:30pm", "1:15am" (1515 wraps past midnight). */
export function formatClock(minute: number): string {
  const total = ((minute % 1440) + 1440) % 1440;
  const h24 = Math.floor(total / 60);
  const m = total % 60;
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(m).padStart(2, '0')}${h24 < 12 ? 'am' : 'pm'}`;
}

/** Minutes until bedtime (clock.dayEndHour). */
export function minutesLeft(minute: number, clock: Balance['clock']): number {
  return clock.dayEndHour * 60 - minute;
}
