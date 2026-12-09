// createNewGame(). Types live in types.ts and are re-exported here.
import type { GameData } from './dataTypes';
import { makeMortgage, roundMoney } from './finance';
import { findNeighborhood, findType, marketValue, rollPropertyName, unitLabel, unitRent } from './properties';
import { Rng, seedToState } from './rng';
import { generateTenant } from './tenants';
import type { GameState, Property, Tenant, Unit } from './types';

export type * from './types';

/** Save format version. Bump it and add a step to save/migrate.ts on any shape change. */
export const SAVE_VERSION = 1;

export interface NewGameOptions {
  seed: number;
  playerName?: string;
}

/**
 * Builds the starting state from balance.json: the player's money and scores,
 * one tier-1 property in the starting neighborhood bought at market value with
 * a mortgage, and one reliable tenant per unit. Pure and deterministic: the
 * same seed and data always give the same state.
 */
export function createNewGame(data: GameData, options: NewGameOptions): GameState {
  const { start } = data.balance;
  const rng = new Rng(seedToState(options.seed));
  const type = findType(data, start.propertyTypeId);
  const hood = findNeighborhood(data, start.neighborhoodId);

  const propertyId = 'p1';
  const tenants: Record<string, Tenant> = {};
  const units: Unit[] = start.unitBedrooms.map((bedrooms, i) => {
    const tenant = generateTenant(rng, data, {
      id: `t${i + 1}`,
      archetypeId: start.tenantArchetypeIds[i] as string,
      moveInTurn: 0,
      usedNames: Object.values(tenants).map((t) => t.name),
    });
    tenants[tenant.id] = tenant;
    return {
      id: `${propertyId}-u${i + 1}`,
      label: unitLabel(type, i),
      bedrooms,
      condition: start.propertyCondition,
      rent: unitRent(type, hood, bedrooms),
      tenantId: tenant.id,
      listed: false,
      leaseEndsTurn: start.leaseTurns[i] ?? data.balance.lease.defaultTurns,
    };
  });

  const value = marketValue(type, hood);
  const property: Property = {
    id: propertyId,
    typeId: type.id,
    name: rollPropertyName(type, rng, data, []),
    location: hood.id,
    condition: start.propertyCondition,
    purchasePrice: value,
    currentValue: value,
    services: [],
    units,
  };
  const principal = roundMoney(value * (1 - start.mortgage.downPaymentFraction));
  const mortgage = makeMortgage('loan1', propertyId, principal, start.mortgage.termYears, data);

  return {
    version: SAVE_VERSION,
    seed: options.seed,
    rngState: rng.getState(),
    turn: 0,
    date: { year: start.year, season: start.season },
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
    tenants,
    applicants: [],
    inbox: [],
    activeEvents: [],
    evictions: [],
    history: [],
    stats: { totalEarned: 0, evictions: 0, renewals: 0 },
    counters: { property: 1, tenant: units.length, loan: 1, listing: 0 },
  };
}
