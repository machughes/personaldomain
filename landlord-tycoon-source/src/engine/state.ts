// createNewGame(). Types live in types.ts and are re-exported here.
import { emptyUnitIds, refreshApplicants } from './applicants';
import type { GameData } from './dataTypes';
import { makeMortgage } from './finance';
import { emptyUnits, rollPropertyName, startTerms } from './properties';
import { Rng, seedToState } from './rng';
import type { GameState, Property } from './types';

export type * from './types';

/** Save format version. Bump it and add a step to save/migrate.ts on any shape change. */
export const SAVE_VERSION = 1;

export interface NewGameOptions {
  seed: number;
  startId: string; // -> balance.startOptions id
  playerName?: string;
}

/**
 * Builds move-in day: the player's money and scores, the chosen start property
 * bought at market value with a mortgage, its units empty, and applicants
 * waiting for each. The game begins once every unit is filled (startGame).
 * Pure and deterministic: the same seed, start and data always give the same state.
 */
export function createNewGame(data: GameData, options: NewGameOptions): GameState {
  const { start } = data.balance;
  const rng = new Rng(seedToState(options.seed));
  const { option, type, hood, price, loan } = startTerms(data, options.startId);

  const propertyId = 'p1';
  const property: Property = {
    id: propertyId,
    typeId: type.id,
    name: rollPropertyName(type, rng, data, []),
    location: hood.id,
    condition: start.propertyCondition,
    purchasePrice: price,
    currentValue: price,
    services: [],
    units: emptyUnits(data, type, hood, propertyId, option.unitBedrooms),
  };
  const mortgage = makeMortgage('loan1', propertyId, loan, start.mortgageTermYears, data);

  const state: GameState = {
    version: SAVE_VERSION,
    seed: options.seed,
    rngState: 0,
    turn: 0,
    date: { year: start.year, season: start.season },
    phase: 'setup',
    player: {
      name: options.playerName?.trim() || start.playerName,
      cash: start.cash,
      creditScore: start.creditScore,
      reputation: start.reputation,
      loans: [mortgage],
      unlockedTiers: [type.tier],
    },
    properties: [property],
    market: [],
    tenants: {},
    applicants: [],
    inbox: [],
    activeEvents: [],
    evictions: [],
    history: [],
    stats: { totalEarned: 0, evictions: 0, renewals: 0 },
    counters: { property: 1, tenant: 0, loan: 1, listing: 0, applicant: 0 },
  };
  const withApplicants = refreshApplicants(state, data, rng, emptyUnitIds(state));
  return { ...withApplicants, rngState: rng.getState() };
}
