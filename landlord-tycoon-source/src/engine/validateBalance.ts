// Checks for balance.json (shape first, then references to other files) and reports.json.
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
  c.str(start.propertyTypeId, 'start.propertyTypeId');
  c.str(start.neighborhoodId, 'start.neighborhoodId');

  const beds = c.arr(start.unitBedrooms, 'start.unitBedrooms', 1);
  beds?.forEach((v, i) => c.num(v, `start.unitBedrooms[${i}]`, { integer: true, min: 0 }));
  const archetypes = c.arr(start.tenantArchetypeIds, 'start.tenantArchetypeIds', 1);
  archetypes?.forEach((v, i) => c.str(v, `start.tenantArchetypeIds[${i}]`));
  const leases = c.arr(start.leaseTurns, 'start.leaseTurns', 1);
  leases?.forEach((v, i) => c.num(v, `start.leaseTurns[${i}]`, { integer: true, min: 1 }));
  if (beds && archetypes && leases && (archetypes.length !== beds.length || leases.length !== beds.length)) {
    c.fail('start', 'unitBedrooms, tenantArchetypeIds and leaseTurns need one entry per unit');
  }

  const mortgage = c.obj(start.mortgage, 'start.mortgage');
  if (mortgage) {
    c.num(mortgage.downPaymentFraction, 'start.mortgage.downPaymentFraction', { min: 0, max: 1 });
    c.num(mortgage.termYears, 'start.mortgage.termYears', { integer: true, min: 1 });
  }
}

export interface PropertyTypeInfo {
  tier: number;
  units?: { min: number; max: number };
  bedrooms?: { min: number; max: number };
}

/** Reference checks for balance.json that need the other files' ids. Run after those files. */
export function checkBalanceRefs(c: Checker, raw: unknown, refs: Refs, types: Map<string, PropertyTypeInfo>): void {
  const start = (raw as { start?: Obj } | null)?.start;
  if (!start) return;
  if (typeof start.neighborhoodId === 'string' && !refs.neighborhoodIds.includes(start.neighborhoodId)) {
    c.fail('start.neighborhoodId', `"${start.neighborhoodId}" is not in neighborhoods.json`);
  }
  if (Array.isArray(start.tenantArchetypeIds)) {
    start.tenantArchetypeIds.forEach((id, i) => {
      if (typeof id === 'string' && !refs.archetypeIds.includes(id)) {
        c.fail(`start.tenantArchetypeIds[${i}]`, `"${id}" is not in tenantArchetypes.json`);
      }
    });
  }
  if (typeof start.propertyTypeId !== 'string') return;
  const type = types.get(start.propertyTypeId);
  if (!type) return void c.fail('start.propertyTypeId', `"${start.propertyTypeId}" is not in properties.json`);
  if (type.tier !== 1) c.fail('start.propertyTypeId', `"${start.propertyTypeId}" is tier ${type.tier}; the start property must be tier 1`);

  const beds = Array.isArray(start.unitBedrooms) ? start.unitBedrooms : null;
  if (beds && type.units && (beds.length < type.units.min || beds.length > type.units.max)) {
    c.fail('start.unitBedrooms', `${beds.length} units, but a ${start.propertyTypeId} has ${type.units.min}–${type.units.max}`);
  }
  beds?.forEach((b, i) => {
    if (typeof b === 'number' && type.bedrooms && (b < type.bedrooms.min || b > type.bedrooms.max)) {
      c.fail(`start.unitBedrooms[${i}]`, `${b} bedrooms is outside the ${start.propertyTypeId}'s ${type.bedrooms.min}–${type.bedrooms.max}`);
    }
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
  variants(c.obj(r.headlines, 'headlines'), 'headlines', ['quiet', 'loss', 'taxDay', 'lateTax']);
  variants(c.obj(r.notes, 'notes'), 'notes', [
    'leaseRenewed',
    'mortgageMilestone',
    'mortgagePaidOff',
    'appreciation',
    'lateFee',
    'newListing',
  ]);
  const lines = c.obj(r.lines, 'lines');
  if (lines) {
    c.onlyKeys(lines, 'lines', REPORT_LINE_KINDS, 'line kind');
    strings(lines, 'lines', [...REPORT_LINE_KINDS]);
  }
  strings(c.obj(r.story, 'story'), 'story', ['newGameIntro', 'purchased']);
  strings(c.obj(r.teaser, 'teaser'), 'teaser', ['payment', 'rent', 'leaseEndingThisSeason', 'leaseEndingSoon', 'propertyTax']);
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
