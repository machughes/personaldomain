// Validates every data file and hands out typed GameData.
import { DATA_FILES, type GameData } from './dataTypes';
import { rawData } from './rawData';
import { validateCareers, validateWorkEvents } from './validateJobs';
import { validateGoals } from './validateGoals';
import { validateItems } from './validateItems';
import { validateProperties } from './validateProperties';
import { validateTown } from './validateTown';
import { validateDealing, validateOpponents } from './validateStreet';
import { validateActivities, validateBalance, validateMessages, validatePlaces } from './validateFiles';

/** All errors across all files; empty means the data is good. */
export function validateGameData(raw: Record<string, unknown>): string[] {
  const placeIds = new Set<string>();
  const errors = [
    ...validateBalance(raw.balance),
    ...validateMessages(raw.messages),
    ...validatePlaces(raw.places, placeIds),
  ];
  const itemIds = new Set<string>();
  errors.push(...validateItems(raw.items, placeIds, itemIds));
  errors.push(...validateActivities(raw.activities, placeIds, itemIds));
  errors.push(...validateTown(raw.town, placeIds));
  const careerIds = new Set<string>();
  const dayEnd = (raw.balance as { clock?: { dayEndHour?: unknown } } | undefined)?.clock?.dayEndHour;
  const dayEndMinute = typeof dayEnd === 'number' ? dayEnd * 60 : undefined;
  errors.push(...validateCareers(raw.careers, placeIds, careerIds, itemIds, dayEndMinute));
  const opponentIds = new Set(Array.isArray(raw.opponents) ? raw.opponents.map((o) => String((o as { id?: unknown }).id)) : []);
  errors.push(...validateWorkEvents(raw.workEvents, careerIds, opponentIds));
  const town = raw.town as { buildings?: { place?: unknown }[] } | undefined;
  const buildingPlaces = new Set((town?.buildings ?? []).map((b) => String(b.place)));
  errors.push(...validateProperties(raw.properties, placeIds, buildingPlaces));
  errors.push(...validateGoals(raw.goals));
  errors.push(...validateOpponents(raw.opponents));
  errors.push(...validateDealing(raw.dealing, placeIds));
  return errors;
}

let cached: GameData | null = null;

/** The validated game data. Throws with every error listed if anything is wrong. */
export function loadGameData(raw: Record<string, unknown> = rawData): GameData {
  if (raw === rawData && cached) return cached;
  const errors = validateGameData(raw);
  if (errors.length > 0) {
    throw new Error(`Game data is invalid (${Object.values(DATA_FILES).join(', ')}):\n${errors.join('\n')}`);
  }
  const data = raw as unknown as GameData;
  if (raw === rawData) cached = data;
  return data;
}
