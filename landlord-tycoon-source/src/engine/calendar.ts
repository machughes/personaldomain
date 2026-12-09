// The calendar: one turn is one season, and a year is every season in seasons.json, in order.
import type { GameData, SeasonData } from './dataTypes';
import type { GameDate } from './types';

export function turnsPerYear(data: GameData): number {
  return data.seasons.length;
}

export function seasonOf(date: GameDate, data: GameData): SeasonData {
  const season = data.seasons[date.season - 1];
  if (!season) throw new Error(`No season ${date.season} in seasons.json`);
  return season;
}

/** The season after this one; the last season rolls over into the next year. */
export function nextDate(date: GameDate, data: GameData): GameDate {
  return date.season >= turnsPerYear(data)
    ? { year: date.year + 1, season: 1 }
    : { year: date.year, season: date.season + 1 };
}

/** True when this is the last season of the year: the one that ends with the tax bill. */
export function isYearEnd(date: GameDate, data: GameData): boolean {
  return date.season === turnsPerYear(data);
}

/** Turns until the end of the year's last season, counting this one (1 = this season). */
export function turnsUntilYearEnd(date: GameDate, data: GameData): number {
  return turnsPerYear(data) - date.season + 1;
}

/** Annual rate spread evenly over each turn of the year. */
export function ratePerTurn(annualRate: number, data: GameData): number {
  return annualRate / turnsPerYear(data);
}
