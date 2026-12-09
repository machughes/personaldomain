// Typed shapes of the read-only config files in src/data/.
// These are only trusted after validateGameData() has checked the raw JSON.

export type TraitId = string;

export interface Range {
  min: number;
  max: number;
}

export interface BalanceData {
  start: {
    playerName: string;
    cash: number;
    creditScore: number;
    reputation: number;
    year: number;
    season: number; // 1-based index into seasons.json
    propertyTypeId: string;
    neighborhoodId: string;
    propertyCondition: number;
    unitBedrooms: number[]; // one entry per unit of the start property
    tenantArchetypeIds: string[]; // one starting tenant per unit
    leaseTurns: number[]; // turns (seasons) left on each starting lease
    mortgage: { downPaymentFraction: number; termYears: number };
  };
  limits: {
    statMin: number; // floor for traits, mood, condition, reputation
    statMax: number; // ceiling for the same
    creditScoreMin: number;
    creditScoreMax: number;
    historyTurns: number;
    tenantMemorySize: number;
  };
  economy: {
    mortgageInterestRateAnnual: number;
    propertyTaxRateAnnual: number; // charged once, at the end of the last season of the year
    appreciationRateAnnual: number; // applied once, at the end of the year
  };
  tax: {
    lateFeeFraction: number; // of the year's tax bill, charged if paying it leaves cash below 0
    warnTurnsAhead: number; // how many turns before it's due the preview mentions the bill
  };
  purchase: {
    downPaymentFraction: number;
    termYears: number;
  };
  property: {
    streetNumber: Range;
  };
  tenants: {
    startingMood: number;
  };
  lease: {
    defaultTurns: number;
    teaserTurns: number; // how early the preview mentions a lease ending
  };
  mortgage: {
    progressMilestones: number[]; // percent paid off that earns a report note
  };
}

export interface PropertyTypeData {
  id: string;
  name: string;
  tier: number;
  description: string;
  units: Range;
  bedrooms: Range;
  basePrice: number;
  rentPerBedroom: number; // per turn (season)
  maintenancePerUnit: number; // per turn (season); doubles as HOA fees for condos
  unitLabelTemplate: string; // placeholders: {letter}, {n}
  nameTemplate: string; // placeholders: {number}, {street}
  unlock: { netWorth: number; reputation: number };
  unlockText: string; // banner shown when this tier unlocks
}

export interface SeasonData {
  id: string;
  name: string;
  headlines: string[];
}

export interface NeighborhoodData {
  id: string;
  name: string;
  description: string;
  rentMultiplier: number;
  valueMultiplier: number;
  applicantQuality: number; // 0-100
}

export interface CityData {
  city: { name: string; description: string };
  neighborhoods: NeighborhoodData[];
}

export const TRAIT_SYSTEMS = [
  'rent',
  'wear',
  'complaints',
  'repairs',
  'renewal',
  'conflict',
  'income',
] as const;
export type TraitSystem = (typeof TRAIT_SYSTEMS)[number];

export interface TraitData {
  id: TraitId;
  name: string;
  description: string;
  affects: TraitSystem[];
}

export interface ArchetypeData {
  id: string;
  name: string;
  description: string;
  spawnWeight: number;
  tiers: number[];
  income: Range; // monthly
  traits: Record<TraitId, Range>;
  neighborhoodWeights?: Record<string, number>; // multiplier on spawnWeight per neighborhood
}

export const EVENT_CONDITION_KEYS = [
  'minPropertyAge',
  'minCondition',
  'maxCondition',
  'minTier',
  'maxTier',
  'minReputation',
  'maxReputation',
] as const;
export type EventConditionKey = (typeof EVENT_CONDITION_KEYS)[number];

/** The fixed effect vocabulary from the plan. Numbers are deltas. */
export interface EventEffects {
  cash?: number;
  mood?: number;
  reputation?: number;
  condition?: number;
  revealTrait?: TraitId;
  startEviction?: boolean;
  tenantLeaves?: boolean;
}
export const EVENT_NUMBER_EFFECTS = ['cash', 'mood', 'reputation', 'condition'] as const;
export const EVENT_TRAIT_EFFECTS = ['revealTrait'] as const;
export const EVENT_FLAG_EFFECTS = ['startEviction', 'tenantLeaves'] as const;

export interface EventChoiceData {
  label: string;
  effects: EventEffects;
}

export interface EventData {
  id: string;
  title: string;
  weight: number;
  conditions: Partial<Record<EventConditionKey, number>>;
  text: string | string[]; // one string, or variants picked at random
  choices: EventChoiceData[];
}

export const SERVICE_EFFECT_KEYS = [
  'moodPerMonth',
  'repairMoodLossMultiplier',
  'wearMultiplier',
  'complaintMultiplier',
] as const;
export type ServiceEffectKey = (typeof SERVICE_EFFECT_KEYS)[number];

export interface ServiceData {
  id: string;
  name: string;
  description: string;
  requiredTier: number;
  monthlyCostPerUnit: number;
  rentCeilingBonus: number; // fraction, 0.03 = +3%
  effects: Partial<Record<ServiceEffectKey, number>>;
}

export interface NamesData {
  first: string[];
  last: string[];
  streets: string[];
}

/** Writing for the seasonal report. Templates use {placeholders}. */
export interface ReportsData {
  headlines: { quiet: string[]; loss: string[]; taxDay: string[]; lateTax: string[] };
  lines: Record<ReportLineKind, string>;
  notes: {
    leaseRenewed: string[];
    mortgageMilestone: string[];
    mortgagePaidOff: string[];
    appreciation: string[];
    lateFee: string[];
    newListing: string[];
  };
  story: { newGameIntro: string; purchased: string };
  teaser: {
    payment: string;
    rent: string;
    leaseEndingThisSeason: string;
    leaseEndingSoon: string;
    propertyTax: string;
  };
}
export const REPORT_LINE_KINDS = [
  'rent',
  'mortgageInterest',
  'mortgagePrincipal',
  'maintenance',
  'propertyTax',
  'lateFee',
] as const;
export type ReportLineKind = (typeof REPORT_LINE_KINDS)[number];

export interface GameData {
  balance: BalanceData;
  properties: PropertyTypeData[];
  neighborhoods: CityData;
  traits: TraitData[];
  archetypes: ArchetypeData[];
  events: EventData[];
  services: ServiceData[];
  names: NamesData;
  reports: ReportsData;
  seasons: SeasonData[];
}

/** Raw, unchecked file contents keyed the same way as GameData. */
export type RawGameData = Record<keyof GameData, unknown>;

/** File name for each key, used in validation messages and the boot screen. */
export const DATA_FILES: Record<keyof GameData, string> = {
  balance: 'balance.json',
  properties: 'properties.json',
  neighborhoods: 'neighborhoods.json',
  traits: 'traits.json',
  archetypes: 'tenantArchetypes.json',
  events: 'events.json',
  services: 'services.json',
  names: 'names.json',
  reports: 'reports.json',
  seasons: 'seasons.json',
};
