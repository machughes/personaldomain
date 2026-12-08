// GameState types + createNewGame(). The whole game is one serializable
// GameState plus read-only GameData; state stores ids that point into data.
import type { GameData, PropertyTypeData, TraitId } from './dataTypes';
import { Rng, seedToState } from './rng';

/** Save format version. Bump it and add a step to save/migrate.ts on any shape change. */
export const SAVE_VERSION = 1;

export interface GameDate {
  year: number;
  month: number; // 1-12
}

export interface GameState {
  version: number; // save format version
  seed: number; // RNG seed
  rngState: number; // current RNG position
  month: number; // turns elapsed
  date: GameDate;
  player: {
    name: string;
    cash: number;
    creditScore: number;
    reputation: number;
    loans: Loan[];
    unlockedTiers: number[];
  };
  properties: Property[];
  tenants: Record<string, Tenant>; // keyed by tenant id
  applicants: Applicant[];
  inbox: InboxItem[]; // pending decisions
  activeEvents: ActiveEvent[];
  evictions: EvictionCase[];
  history: MonthlyReport[]; // last balance.limits.historyMonths months
  stats: { totalEarned: number; evictions: number; renewals: number };
}

export interface Property {
  id: string;
  typeId: string; // -> properties.json
  name: string;
  location: string; // -> neighborhoods.json id
  condition: number; // 0-100
  purchasePrice: number;
  currentValue: number;
  services: string[]; // -> services.json ids
  units: Unit[];
}

export interface Unit {
  id: string;
  label: string; // "Unit A"
  bedrooms: number;
  condition: number;
  rent: number;
  tenantId: string | null;
  listed: boolean;
  leaseEndsMonth: number | null;
}

export interface Tenant {
  id: string;
  name: string;
  archetypeId: string; // -> tenantArchetypes.json
  traits: Record<TraitId, number>; // 0-100
  revealedTraits: TraitId[];
  mood: number;
  income: number;
  monthsLate: number;
  memory: TenantMemory[]; // last balance.limits.tenantMemorySize interactions
  moveInMonth: number;
}

// --- Types the plan names but does not define yet. Minimal shapes now;
// --- each is filled out in the milestone that uses it.

/** A remembered landlord action. Extended in Milestone 4. */
export interface TenantMemory {
  month: number;
  kind: string;
  text: string;
  moodDelta: number;
}

/** A mortgage or other loan. Extended in Milestone 7. */
export interface Loan {
  id: string;
  principal: number;
  balance: number;
  annualRate: number;
  monthlyPayment: number;
  propertyId: string | null;
}

/** Someone applying for a vacant unit. Extended in Milestone 4. */
export interface Applicant {
  id: string;
  unitId: string;
  tenant: Tenant;
  arrivedMonth: number;
}

/** Something in the inbox. Extended in Milestones 4–5. */
export interface InboxItem {
  id: string;
  kind: string;
  title: string;
  text: string;
  required: boolean;
  createdMonth: number;
  eventInstanceId: string | null;
}

/** An event card waiting for the player's choice. Extended in Milestone 5. */
export interface ActiveEvent {
  id: string;
  eventId: string; // -> events.json
  propertyId: string | null;
  unitId: string | null;
  tenantId: string | null;
  textIndex: number; // which text variant was rolled
  createdMonth: number;
}

/** A multi-month eviction. Extended in Milestone 6. */
export interface EvictionCase {
  id: string;
  tenantId: string;
  unitId: string;
  step: string;
  startedMonth: number;
  stepStartedMonth: number;
}

/** One month's results. Extended in Milestone 2. */
export interface MonthlyReport {
  month: number;
  date: GameDate;
  income: number;
  expenses: number;
  net: number;
  cashAfter: number;
  notes: string[];
}

export interface NewGameOptions {
  seed: number;
  playerName?: string;
}

/**
 * Builds the starting state from balance.json: the player's money and scores,
 * and one tier-1 property in the starting neighborhood. Units start vacant;
 * starting tenants are generated in Milestone 2. Pure and deterministic:
 * the same seed and data always give the same state.
 */
export function createNewGame(data: GameData, options: NewGameOptions): GameState {
  const { start } = data.balance;
  const rng = new Rng(seedToState(options.seed));

  const type = data.properties.find((p) => p.id === start.propertyTypeId);
  const hood = data.neighborhoods.neighborhoods.find((n) => n.id === start.neighborhoodId);
  if (!type || !hood) throw new Error('createNewGame: balance.start refers to unknown data (run validate-data)');

  const propertyId = 'p1';
  const unitCount = rng.int(type.units.min, type.units.max);
  const units: Unit[] = [];
  for (let i = 0; i < unitCount; i++) {
    const bedrooms = rng.int(type.bedrooms.min, type.bedrooms.max);
    units.push({
      id: `${propertyId}-u${i + 1}`,
      label: unitLabel(type, i),
      bedrooms,
      condition: start.propertyCondition,
      rent: Math.round(bedrooms * type.rentPerBedroom * hood.rentMultiplier),
      tenantId: null,
      listed: false,
      leaseEndsMonth: null,
    });
  }

  const property: Property = {
    id: propertyId,
    typeId: type.id,
    name: propertyName(type, rng, data),
    location: hood.id,
    condition: start.propertyCondition,
    purchasePrice: type.basePrice,
    currentValue: Math.round(type.basePrice * hood.valueMultiplier),
    services: [],
    units,
  };

  return {
    version: SAVE_VERSION,
    seed: options.seed,
    rngState: rng.getState(),
    month: 0,
    date: { year: start.year, month: start.month },
    player: {
      name: options.playerName ?? start.playerName,
      cash: start.cash,
      creditScore: start.creditScore,
      reputation: start.reputation,
      loans: [],
      unlockedTiers: [type.tier],
    },
    properties: [property],
    tenants: {},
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
