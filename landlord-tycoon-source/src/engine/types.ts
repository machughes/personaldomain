// GameState types. The whole game is one serializable GameState plus
// read-only GameData; state stores ids that point into data, never copies.
import type { ReportLineKind, TraitId } from './dataTypes';

export interface GameDate {
  year: number;
  season: number; // 1-based index into seasons.json (1 = Spring)
}

export interface GameState {
  version: number; // save format version
  seed: number; // RNG seed
  rngState: number; // current RNG position
  turn: number; // turns (seasons) elapsed
  date: GameDate;
  phase: 'setup' | 'playing'; // setup = move-in day: pick tenants before the first season
  player: {
    name: string;
    cash: number;
    creditScore: number;
    reputation: number;
    loans: Loan[];
    unlockedTiers: number[];
  };
  properties: Property[];
  market: Listing[]; // properties for sale
  tenants: Record<string, Tenant>; // keyed by tenant id
  applicants: Applicant[];
  inbox: InboxItem[]; // pending decisions
  activeEvents: ActiveEvent[];
  evictions: EvictionCase[];
  history: TurnReport[]; // last balance.limits.historyTurns reports, oldest first
  stats: { totalEarned: number; evictions: number; renewals: number };
  counters: { property: number; tenant: number; loan: number; listing: number; applicant: number }; // for deterministic ids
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
  rent: number; // per season, set from the market rent and rentLevel
  rentLevel: string; // -> balance.rentLevels id; changeable only while the unit is empty
  tenantId: string | null;
  listed: boolean;
  leaseEndsTurn: number | null; // turn number the lease runs out at
}

export type Gender = 'woman' | 'man' | 'nonbinary';

export interface Tenant {
  id: string;
  name: string;
  gender: Gender; // shown to the player; never used by any game rule
  age: number; // shown to the player; never used by any game rule
  job: string;
  quirk: string;
  archetypeId: string; // -> tenantArchetypes.json
  traits: Record<TraitId, number>; // 0-100
  revealedTraits: TraitId[];
  mood: number;
  income: number; // per turn (season)
  turnsLate: number; // seasons in a row with rent missed
  owed: number; // unpaid rent
  memory: TenantMemory[]; // last balance.limits.tenantMemorySize interactions
  moveInTurn: number; // pays rent from this turn on
}

/** A mortgage or other loan. Payments are made once per turn (season). */
export interface Loan {
  id: string;
  kind: 'mortgage';
  propertyId: string | null;
  principal: number; // original amount
  balance: number; // still owed
  ratePerTurn: number; // annual rate divided by turns per year
  termTurns: number;
  paymentPerTurn: number;
  milestoneReached: number; // highest balance.mortgage.progressMilestones percent already announced
}

/** A property for sale. Tenants are generated when it is bought. */
export interface Listing {
  id: string;
  typeId: string; // -> properties.json
  name: string;
  location: string; // -> neighborhoods.json id
  price: number;
  units: { label: string; bedrooms: number; rent: number }[];
  listedTurn: number;
}

/** One line of a turn report. Positive amounts are money in, negative are money out. */
export interface ReportLine {
  kind: ReportLineKind;
  label: string;
  amount: number;
}

/** One turn's results, cash-flow based: net is exactly the change in cash from the resolution. */
export interface TurnReport {
  turn: number; // the turn number that was resolved
  date: GameDate; // the season that was resolved
  yearEnd: boolean; // true when this was the last season of the year (tax and appreciation)
  lines: ReportLine[];
  income: number;
  expenses: number; // positive number
  net: number;
  cashAfter: number;
  missedRent: number; // tenants who didn't pay this season
  headline: string;
  notes: string[];
  banner: string | null; // a big moment, such as a tier unlocking
  teaser: string[]; // what's coming next turn
}

// --- Types the plan names but does not use yet. Minimal shapes now;
// --- each is filled out in the milestone that uses it.

/** A remembered landlord action. Extended in Milestone 4. */
export interface TenantMemory {
  turn: number;
  kind: string;
  text: string;
  moodDelta: number;
}

/** Someone applying for an empty unit. Screening options arrive in Milestone 4. */
export interface Applicant {
  id: string;
  unitId: string;
  tenant: Tenant;
  history: string; // one line about their past; usually honest
  arrivedTurn: number;
}

/** Something in the inbox. Extended in Milestones 4–5. */
export interface InboxItem {
  id: string;
  kind: string;
  title: string;
  text: string;
  required: boolean;
  createdTurn: number;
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
  createdTurn: number;
}

/** A multi-season eviction. Extended in Milestone 6. */
export interface EvictionCase {
  id: string;
  tenantId: string;
  unitId: string;
  step: string;
  startedTurn: number;
  stepStartedTurn: number;
}
