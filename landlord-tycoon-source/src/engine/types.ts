// GameState types. The whole game is one serializable GameState plus
// read-only GameData; state stores ids that point into data, never copies.
import type { ReportLineKind, TraitId } from './dataTypes';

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
  history: MonthlyReport[]; // last balance.limits.historyMonths months, oldest first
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
  leaseEndsMonth: number | null; // turn number the lease runs out at
}

export interface Tenant {
  id: string;
  name: string;
  archetypeId: string; // -> tenantArchetypes.json
  traits: Record<TraitId, number>; // 0-100
  revealedTraits: TraitId[];
  mood: number;
  income: number; // monthly
  monthsLate: number;
  memory: TenantMemory[]; // last balance.limits.tenantMemorySize interactions
  moveInMonth: number;
}

/** A mortgage or other loan. */
export interface Loan {
  id: string;
  kind: 'mortgage';
  propertyId: string | null;
  principal: number; // original amount
  balance: number; // still owed
  annualRate: number;
  termMonths: number;
  monthlyPayment: number;
  milestoneReached: number; // highest balance.mortgage.progressMilestones percent already announced
}

/** One line of a monthly report. Positive amounts are money in, negative are money out. */
export interface ReportLine {
  kind: ReportLineKind;
  label: string;
  amount: number;
}

/** One month's results, cash-flow based: net is exactly the change in cash from the resolution. */
export interface MonthlyReport {
  month: number; // the turn number that was resolved
  date: GameDate; // the calendar month that was resolved
  lines: ReportLine[];
  income: number;
  expenses: number; // positive number
  net: number;
  cashAfter: number;
  headline: string;
  notes: string[];
  teaser: string[]; // what's coming next month
}

// --- Types the plan names but does not use yet. Minimal shapes now;
// --- each is filled out in the milestone that uses it.

/** A remembered landlord action. Extended in Milestone 4. */
export interface TenantMemory {
  month: number;
  kind: string;
  text: string;
  moodDelta: number;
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
