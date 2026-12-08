// createNewGame(). Types live in types.ts and are re-exported here.
import type { GameData, PropertyTypeData } from './dataTypes';
import { mortgagePayment, roundMoney } from './finance';
import { Rng, seedToState } from './rng';
import { generateTenant } from './tenants';
import type { GameState, Loan, Property, Tenant, Unit } from './types';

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

  const type = data.properties.find((p) => p.id === start.propertyTypeId);
  const hood = data.neighborhoods.neighborhoods.find((n) => n.id === start.neighborhoodId);
  if (!type || !hood) throw new Error('createNewGame: balance.start refers to unknown data (run validate-data)');

  const propertyId = 'p1';
  const tenants: Record<string, Tenant> = {};
  const units: Unit[] = start.unitBedrooms.map((bedrooms, i) => {
    const tenant = generateTenant(rng, data, {
      id: `t${i + 1}`,
      archetypeId: start.tenantArchetypeIds[i] as string,
      moveInMonth: 0,
      usedNames: Object.values(tenants).map((t) => t.name),
    });
    tenants[tenant.id] = tenant;
    return {
      id: `${propertyId}-u${i + 1}`,
      label: unitLabel(type, i),
      bedrooms,
      condition: start.propertyCondition,
      rent: Math.round(bedrooms * type.rentPerBedroom * hood.rentMultiplier),
      tenantId: tenant.id,
      listed: false,
      leaseEndsMonth: start.leaseMonths[i] ?? data.balance.lease.defaultMonths,
    };
  });

  const value = Math.round(type.basePrice * hood.valueMultiplier);
  const property: Property = {
    id: propertyId,
    typeId: type.id,
    name: propertyName(type, rng, data),
    location: hood.id,
    condition: start.propertyCondition,
    purchasePrice: value,
    currentValue: value,
    services: [],
    units,
  };

  const principal = roundMoney(value * (1 - start.mortgage.downPaymentFraction));
  const rate = data.balance.economy.mortgageInterestRateAnnual;
  const mortgage: Loan = {
    id: 'loan1',
    kind: 'mortgage',
    propertyId,
    principal,
    balance: principal,
    annualRate: rate,
    termMonths: start.mortgage.termMonths,
    monthlyPayment: mortgagePayment(principal, rate, start.mortgage.termMonths),
    milestoneReached: 0,
  };

  return {
    version: SAVE_VERSION,
    seed: options.seed,
    rngState: rng.getState(),
    month: 0,
    date: { year: start.year, month: start.month },
    player: {
      name: options.playerName?.trim() || start.playerName,
      cash: start.cash,
      creditScore: start.creditScore,
      reputation: start.reputation,
      loans: [mortgage],
      unlockedTiers: [type.tier],
    },
    properties: [property],
    tenants,
    applicants: [],
    inbox: [],
    activeEvents: [],
    evictions: [],
    history: [],
    stats: { totalEarned: 0, evictions: 0, renewals: 0 },
  };
}

/** Fills a property type's unitLabelTemplate: {letter} → A, B, …; {n} → 1, 2, … */
export function unitLabel(type: PropertyTypeData, index: number): string {
  return type.unitLabelTemplate
    .replaceAll('{letter}', String.fromCharCode('A'.charCodeAt(0) + index))
    .replaceAll('{n}', String(index + 1));
}

function propertyName(type: PropertyTypeData, rng: Rng, data: GameData): string {
  const { streetNumber } = data.balance.property;
  return type.nameTemplate
    .replaceAll('{number}', String(rng.int(streetNumber.min, streetNumber.max)))
    .replaceAll('{street}', rng.pick(data.names.streets));
}
