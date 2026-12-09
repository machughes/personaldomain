// Checks for balance.json (shape first, then references to other files), reports.json and seasons.json.
import { REPORT_LINE_KINDS } from './dataTypes';
import type { Refs } from './validateFiles';
import { type Checker, type Obj, itemLabel, join } from './validateSchema';

export function checkBalance(c: Checker, raw: unknown, refs: Refs): void {
  const b = c.obj(raw, '');
  if (!b) return;
  const limits = c.obj(b.limits, 'limits');
  let credit = {};
  if (limits) {
    const statMin = c.num(limits.statMin, 'limits.statMin', { integer: true });
    const statMax = c.num(limits.statMax, 'limits.statMax', { integer: true });
    if (statMin !== null && statMax !== null) {
      if (statMin >= statMax) c.fail('limits', 'statMin must be below statMax');
      else refs.stat = { min: statMin, max: statMax };
    }
    const credMin = c.num(limits.creditScoreMin, 'limits.creditScoreMin', { integer: true, min: 0 });
    const credMax = c.num(limits.creditScoreMax, 'limits.creditScoreMax', { integer: true, min: 0 });
    if (credMin !== null && credMax !== null) {
      if (credMin >= credMax) c.fail('limits', 'creditScoreMin must be below creditScoreMax');
      else credit = { min: credMin, max: credMax };
    }
    c.num(limits.historyTurns, 'limits.historyTurns', { integer: true, min: 1 });
    c.num(limits.tenantMemorySize, 'limits.tenantMemorySize', { integer: true, min: 1 });
  }

  const start = c.obj(b.start, 'start');
  if (start) checkStart(c, start, refs, credit);
  checkTenancy(c, b);

  const economy = c.obj(b.economy, 'economy');
  if (economy) {
    for (const key of ['mortgageInterestRateAnnual', 'propertyTaxRateAnnual', 'appreciationRateAnnual']) {
      c.num(economy[key], join('economy', key), { min: 0, max: 1 });
    }
  }

  const property = c.obj(b.property, 'property');
  if (property) c.range(property.streetNumber, 'property.streetNumber', { integer: true, min: 1 });

  const tenants = c.obj(b.tenants, 'tenants');
  if (tenants) c.num(tenants.startingMood, 'tenants.startingMood', refs.stat);

  const lease = c.obj(b.lease, 'lease');
  if (lease) {
    c.num(lease.defaultTurns, 'lease.defaultTurns', { integer: true, min: 1 });
    c.num(lease.teaserTurns, 'lease.teaserTurns', { integer: true, min: 0 });
  }

  const tax = c.obj(b.tax, 'tax');
  if (tax) {
    c.num(tax.lateFeeFraction, 'tax.lateFeeFraction', { min: 0, max: 1 });
    c.num(tax.warnTurnsAhead, 'tax.warnTurnsAhead', { integer: true, min: 0 });
  }

  const purchase = c.obj(b.purchase, 'purchase');
  if (purchase) {
    c.num(purchase.downPaymentFraction, 'purchase.downPaymentFraction', { min: 0, max: 1 });
    c.num(purchase.termYears, 'purchase.termYears', { integer: true, min: 1 });
  }

  const mortgage = c.obj(b.mortgage, 'mortgage');
  if (mortgage) {
    const ms = c.arr(mortgage.progressMilestones, 'mortgage.progressMilestones', 1);
    const nums = ms?.map((m, i) => c.num(m, `mortgage.progressMilestones[${i}]`, { min: 0.01, max: 100 }));
    if (nums && nums.every((n) => n !== null) && nums.some((n, i) => i > 0 && n! <= nums[i - 1]!)) {
      c.fail('mortgage.progressMilestones', 'must be in increasing order');
    }
  }
}

function checkStart(c: Checker, start: Obj, refs: Refs, credit: { min?: number; max?: number }): void {
  c.str(start.playerName, 'start.playerName');
  c.num(start.cash, 'start.cash');
  c.num(start.creditScore, 'start.creditScore', { integer: true, ...credit });
  c.num(start.reputation, 'start.reputation', refs.stat);
  c.num(start.propertyCondition, 'start.propertyCondition', refs.stat);
  c.num(start.year, 'start.year', { integer: true, min: 1 });
  c.num(start.season, 'start.season', { integer: true, min: 1, ...(refs.seasonCount > 0 ? { max: refs.seasonCount } : {}) });
  c.num(start.mortgageTermYears, 'start.mortgageTermYears', { integer: true, min: 1 });
}

/** Start options, rent levels and the rules for rent, applicants and eviction. */
function checkTenancy(c: Checker, b: Obj): void {
  const options = c.arr(b.startOptions, 'startOptions', 1, 4);
  if (options) c.ids(options, 'startOptions');
  options?.forEach((item, i) => {
    const at = itemLabel(item, i, 'startOptions');
    const o = c.obj(item, at);
    if (!o) return;
    for (const key of ['name', 'propertyTypeId', 'neighborhoodId', 'tenantHint']) c.str(o[key], join(at, key));
    c.arr(o.unitBedrooms, join(at, 'unitBedrooms'), 1)?.forEach((v, j) => c.num(v, join(at, `unitBedrooms[${j}]`), { integer: true, min: 0 }));
    c.num(o.downPaymentFraction, join(at, 'downPaymentFraction'), { min: 0, max: 1 });
  });

  const levels = c.arr(b.rentLevels, 'rentLevels', 1);
  const levelIds = levels ? c.ids(levels, 'rentLevels') : [];
  levels?.forEach((item, i) => {
    const at = itemLabel(item, i, 'rentLevels');
    const l = c.obj(item, at);
    if (!l) return;
    c.str(l.name, join(at, 'name'));
    c.num(l.multiplier, join(at, 'multiplier'), { min: 0.1, max: 3 });
  });
  const def = c.str(b.defaultRentLevel, 'defaultRentLevel');
  if (def !== null && levels && !levelIds.includes(def)) c.fail('defaultRentLevel', `"${def}" is not one of rentLevels`);

  const rent = c.obj(b.rent, 'rent');
  if (rent) {
    for (const key of ['minPayChance', 'maxPayChance', 'comfortableShare', 'roughSeasonChance', 'roughSeasonIncome', 'catchUpChance', 'maxAffordableShare']) {
      c.num(rent[key], join('rent', key), { min: 0, max: 1 });
    }
    c.num(rent.sharePenalty, 'rent.sharePenalty', { min: 0 });
    if (typeof rent.minPayChance === 'number' && typeof rent.maxPayChance === 'number' && rent.minPayChance > rent.maxPayChance) {
      c.fail('rent', 'minPayChance must not be above maxPayChance');
    }
  }
  const applicants = c.obj(b.applicants, 'applicants');
  if (applicants) {
    c.num(applicants.perUnit, 'applicants.perUnit', { integer: true, min: 1, max: 6 });
    c.num(applicants.misleadingHistoryChance, 'applicants.misleadingHistoryChance', { min: 0, max: 1 });
  }
  const eviction = c.obj(b.eviction, 'eviction');
  if (eviction) {
    c.num(eviction.legalFee, 'eviction.legalFee', { min: 0 });
    c.num(eviction.reputationLoss, 'eviction.reputationLoss', { min: 0 });
  }
}

export interface PropertyTypeInfo {
  tier: number;
  units?: { min: number; max: number };
  bedrooms?: { min: number; max: number };
}

/** Reference checks for balance.json's start options. Run after properties and neighborhoods. */
export function checkBalanceRefs(c: Checker, raw: unknown, refs: Refs, types: Map<string, PropertyTypeInfo>): void {
  const options = (raw as { startOptions?: unknown } | null)?.startOptions;
  if (!Array.isArray(options)) return;
  options.forEach((item, i) => {
    if (typeof item !== 'object' || item === null) return;
    const o = item as Obj;
    const at = itemLabel(item, i, 'startOptions');
    if (typeof o.neighborhoodId === 'string' && !refs.neighborhoodIds.includes(o.neighborhoodId)) {
      c.fail(join(at, 'neighborhoodId'), `"${o.neighborhoodId}" is not in neighborhoods.json`);
    }
    if (typeof o.propertyTypeId !== 'string') return;
    const type = types.get(o.propertyTypeId);
    if (!type) return void c.fail(join(at, 'propertyTypeId'), `"${o.propertyTypeId}" is not in properties.json`);
    if (type.tier !== 1) c.fail(join(at, 'propertyTypeId'), `"${o.propertyTypeId}" is tier ${type.tier}; a start property must be tier 1`);
    const beds = Array.isArray(o.unitBedrooms) ? o.unitBedrooms : null;
    if (beds && type.units && (beds.length < type.units.min || beds.length > type.units.max)) {
      c.fail(join(at, 'unitBedrooms'), `${beds.length} units, but a ${o.propertyTypeId} has ${type.units.min}–${type.units.max}`);
    }
    beds?.forEach((bd, j) => {
      if (typeof bd === 'number' && type.bedrooms && (bd < type.bedrooms.min || bd > type.bedrooms.max)) {
        c.fail(join(at, `unitBedrooms[${j}]`), `${bd} bedrooms is outside the ${o.propertyTypeId}'s ${type.bedrooms.min}–${type.bedrooms.max}`);
      }
    });
  });
}

export function checkReports(c: Checker, raw: unknown): void {
  const r = c.obj(raw, '');
  if (!r) return;
  const variants = (o: Obj | null, path: string, keys: string[]) => {
    if (!o) return;
    for (const key of keys) {
      c.arr(o[key], join(path, key), 1)?.forEach((s, i) => c.str(s, join(path, `${key}[${i}]`)));
    }
  };
  const strings = (o: Obj | null, path: string, keys: string[]) => {
    if (o) for (const key of keys) c.str(o[key], join(path, key));
  };
  variants(c.obj(r.headlines, 'headlines'), 'headlines', ['quiet', 'loss', 'taxDay', 'lateTax', 'missedRent']);
  variants(c.obj(r.notes, 'notes'), 'notes', [
    'leaseRenewed',
    'mortgageMilestone',
    'mortgagePaidOff',
    'appreciation',
    'lateFee',
    'newListing',
    'missedRent',
    'caughtUp',
  ]);
  const lines = c.obj(r.lines, 'lines');
  if (lines) {
    c.onlyKeys(lines, 'lines', REPORT_LINE_KINDS, 'line kind');
    strings(lines, 'lines', [...REPORT_LINE_KINDS]);
  }
  strings(c.obj(r.story, 'story'), 'story', ['newGameIntro', 'chooseProperty', 'moveInDay', 'purchased', 'evicted']);
  strings(c.obj(r.teaser, 'teaser'), 'teaser', ['payment', 'rent', 'leaseEndingThisSeason', 'leaseEndingSoon', 'propertyTax', 'owes', 'vacant']);
}

export function checkSeasons(c: Checker, raw: unknown, refs: Refs): void {
  const items = c.arr(raw, '', 1);
  if (!items) return;
  c.ids(items);
  refs.seasonCount = items.length;
  items.forEach((item, i) => {
    const at = itemLabel(item, i);
    const s = c.obj(item, at);
    if (!s) return;
    c.str(s.name, join(at, 'name'));
    c.arr(s.headlines, join(at, 'headlines'), 1)?.forEach((h, j) => c.str(h, join(at, `headlines[${j}]`)));
  });
}
