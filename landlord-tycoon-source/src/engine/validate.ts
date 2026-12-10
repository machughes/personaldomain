// Schema checks for config data. Save validation joins this file in Milestone 3.
import { DATA_FILES, type GameData, type RawGameData } from './dataTypes';
import { Checker } from './validateSchema';
import { type PropertyTypeInfo, checkBalance, checkBalanceRefs, checkReports, checkSeasons } from './validateBalance';
import {
  type Refs,
  checkApplicants,
  checkArchetypes,
  checkEvents,
  checkNames,
  checkNeighborhoods,
  checkProperties,
  checkServices,
  checkTraits,
} from './validateFiles';

export type LoadResult = { ok: true; data: GameData } | { ok: false; errors: string[] };

/** Checks every config file and returns all problems found (empty list = valid). */
export function validateGameData(raw: RawGameData): string[] {
  const refs: Refs = { stat: {}, traitIds: [], neighborhoodIds: [], propertyTypeIds: [], archetypeIds: [], tiers: [], seasonCount: 0 };
  const checker = (key: keyof RawGameData) => new Checker(DATA_FILES[key]);
  const types = new Map<string, PropertyTypeInfo>();

  // Order matters: files that define ids come before files that refer to them.
  const seasons = checker('seasons');
  checkSeasons(seasons, raw.seasons, refs);
  const balance = checker('balance');
  checkBalance(balance, raw.balance, refs);
  const traits = checker('traits');
  checkTraits(traits, raw.traits, refs);
  const neighborhoods = checker('neighborhoods');
  checkNeighborhoods(neighborhoods, raw.neighborhoods, refs);
  const properties = checker('properties');
  checkProperties(properties, raw.properties, refs, types);
  const archetypes = checker('archetypes');
  checkArchetypes(archetypes, raw.archetypes, refs);
  checkBalanceRefs(balance, raw.balance, refs, types);
  const events = checker('events');
  checkEvents(events, raw.events, refs);
  const services = checker('services');
  checkServices(services, raw.services, refs);
  const names = checker('names');
  checkNames(names, raw.names);
  const reports = checker('reports');
  checkReports(reports, raw.reports);
  const applicants = checker('applicants');
  checkApplicants(applicants, raw.applicants);

  return [balance, traits, neighborhoods, properties, archetypes, events, services, names, reports, seasons, applicants].flatMap((c) => c.errors);
}

/** Validates raw config data and, if it passes, returns it typed as GameData. */
export function loadGameData(raw: RawGameData): LoadResult {
  const errors = validateGameData(raw);
  if (errors.length > 0) return { ok: false, errors };
  return { ok: true, data: raw as unknown as GameData };
}
